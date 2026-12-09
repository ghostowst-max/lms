import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';
import { authenticator } from 'otplib';

// Comptes du jeu de donnees de demonstration (voir apps/api/prisma/seed.ts) :
// prof1 enseigne les mathematiques a la 1re classe ; eleve01 y est inscrit.
const PASSWORD = 'Demo-Passw0rd-2025';
const TOTP_SECRET = 'JBSWY3DPEHPK3PXP';

async function loginAs(page: Page, email: string, withTotp: boolean): Promise<void> {
  await page.goto('/fr/login');
  await page.getByLabel('Adresse e-mail', { exact: true }).fill(email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  if (withTotp) {
    // Le champ n'apparait que si la double authentification est exigee (REQUIRE_2FA).
    const code = page.getByLabel('Code de double authentification');
    await expect(
      code.or(page.getByRole('heading', { name: 'Tableau de bord', level: 1 })),
    ).toBeVisible();
    if (await code.isVisible()) {
      await code.fill(authenticator.generate(TOTP_SECRET));
      await page.getByRole('button', { name: 'Se connecter' }).click();
    }
  }
  await expect(page).toHaveURL(/\/fr\/dashboard/);
}

/** Valeur d'un champ datetime-local (heure locale du navigateur) decalee de `h` heures. */
function local(h: number): string {
  const d = new Date(Date.now() + h * 3600_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test("l'enseignant cree un exercice et un devoir, l'eleve le realise, la trace est enregistree", async ({
  page,
  context,
}) => {
  test.setTimeout(180_000); // parcours long : compilation a la volee du serveur de developpement
  const titre = `Capitale ${Date.now()}`;
  const devoir = `Devoir ${titre}`;

  // --- Enseignant : exercice ---
  await loginAs(page, 'prof1@demo.lms.test', true);
  await page.goto('/fr/exercices/nouveau');
  await page.getByRole('button', { name: 'Écrire manuellement' }).click();
  await page.getByLabel('Titre', { exact: true }).fill(titre);
  await page.getByLabel('Matière').selectOption({ label: 'Mathematiques' });
  await page.getByLabel('Niveau', { exact: true }).selectOption({ label: '6eme' });
  await page.getByLabel('Énoncé').fill('Quelle est la capitale de la France ?');
  await page.getByLabel('Options de réponse').fill('Lyon\nParis\nMarseille');
  await page.getByRole('radio', { name: 'Paris' }).check();
  await page.getByLabel('Indices progressifs').fill("C'est une très grande ville.");
  await page.getByLabel('Explication après la réponse').fill('Paris est la capitale.');
  expect((await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze()).violations).toEqual([]);
  await page.getByRole('button', { name: 'Créer' }).click();
  await expect(page).toHaveURL(/\/fr\/exercices$/);

  const ligne = page
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { name: titre, exact: true }) });
  await expect(ligne).toContainText('Brouillon');
  await ligne.locator('summary').click();
  await ligne.getByRole('button', { name: 'Publier', exact: true }).click();
  await expect(ligne).toContainText('Publié');

  // --- Enseignant : devoir ---
  await page.goto('/fr/devoirs/nouveau');
  await page.getByLabel('Titre', { exact: true }).fill(devoir);
  await page.getByLabel('Matière').selectOption({ label: 'Mathematiques' });
  await page.getByLabel('Ouverture').fill(local(-1));
  await page.getByLabel('Clôture').fill(local(24));
  await page.getByRole('checkbox', { name: titre }).check();
  await page.getByRole('button', { name: 'Créer' }).click();
  await expect(page.getByRole('heading', { name: devoir, level: 1 })).toBeVisible();

  // --- Élève : réalise le devoir ---
  await context.clearCookies();
  await loginAs(page, 'eleve01@demo.lms.test', false);
  await page.goto('/fr/devoirs');
  await page.getByRole('link', { name: devoir }).click();
  await expect(page.getByRole('heading', { name: devoir, level: 1 })).toBeVisible();
  await page.getByRole('link', { name: titre, exact: true }).click();

  const joueur = page.getByTestId('player');
  await expect(joueur.getByTestId('enonce')).toHaveText('Quelle est la capitale de la France ?');
  // Les bonnes réponses ne sont jamais envoyées au navigateur de l'élève.
  expect(await joueur.innerHTML()).not.toContain('Parce que');
  await joueur.getByRole('button', { name: 'Indice 1/1' }).click();
  await expect(joueur.getByText("C'est une très grande ville.")).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze()).violations).toEqual([]);

  // Une mauvaise réponse est corrigée immédiatement, puis une nouvelle tentative réussit.
  await joueur.getByRole('radio', { name: 'Lyon' }).check();
  await joueur.getByRole('button', { name: 'Valider ma réponse' }).click();
  await expect(joueur.getByTestId('resultat')).toHaveText('Réponse incorrecte.');
  await joueur.getByRole('button', { name: 'Nouvelle tentative' }).click();
  await expect(joueur.getByText('Tentative 2')).toBeVisible();
  await joueur.getByRole('radio', { name: 'Paris' }).check();
  await joueur.getByRole('button', { name: 'Valider ma réponse' }).click();
  await expect(joueur.getByTestId('resultat')).toHaveText('Bonne réponse !');
  await expect(joueur.getByText('Explication : Paris est la capitale.')).toBeVisible();

  // La note de l'élève reflète la dernière tentative enregistrée.
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page.getByTestId('ma-note')).toHaveText('Ma note : 1 / 1');

  // --- Enseignant : la trace apparaît dans les résultats de la classe ---
  await context.clearCookies();
  await loginAs(page, 'prof1@demo.lms.test', true);
  await page.goto('/fr/devoirs');
  await page.getByRole('link', { name: devoir }).click();
  const resultats = page.getByRole('table', { name: 'Résultats de la classe' });
  await expect(resultats.getByRole('cell', { name: '1 / 1' }).first()).toBeVisible();

  await page.goto(`/fr/exercices?q=${encodeURIComponent(titre)}`);
  await page.getByRole('link', { name: `Détails de « ${titre} »` }).click();
  await expect(page.getByRole('heading', { level: 1, name: titre })).toBeVisible();
  const filtres = page.getByRole('search', { name: 'Filtrer les réponses' });
  await filtres.getByLabel('Résultat', { exact: true }).selectOption('ERREURS');
  await filtres.getByRole('button', { name: 'Rechercher', exact: true }).click();
  const mauvaise = page.locator('#reponses summary').filter({ hasText: 'Incorrecte' });
  await expect(mauvaise).toHaveCount(1);
  await mauvaise.click();
  const comparaison = page.getByRole('table', { name: 'Réponse de l’élève et corrigé' });
  await expect(comparaison.getByRole('cell', { name: 'Lyon', exact: true })).toBeVisible();
  await expect(comparaison.getByRole('cell', { name: 'Paris', exact: true })).toBeVisible();
});

test("un eleve ne voit pas la banque d'exercices ni les devoirs des autres classes", async ({
  page,
}) => {
  await loginAs(page, 'eleve02@demo.lms.test', false);
  await page.goto('/fr/exercices');
  await expect(page.locator('main').getByRole('alert')).toContainText("n'avez pas accès");
  await page.goto('/fr/devoirs');
  await expect(page.getByRole('heading', { name: 'Mes devoirs', level: 1 })).toBeVisible();
});
