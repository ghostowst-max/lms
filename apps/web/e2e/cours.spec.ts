import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';
import { authenticator } from 'otplib';

// Comptes du jeu de donnees de demonstration (voir apps/api/prisma/seed.ts) :
// prof1 enseigne les mathematiques a la 1re classe (6emeA) ; eleve01 y est inscrit.
const PASSWORD = 'Demo-Passw0rd-2025';
const TOTP_SECRET = 'JBSWY3DPEHPK3PXP';
const API = 'http://localhost:4000';
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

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

/** Cree et publie un exercice vrai/faux directement par l'API (prerequis du scenario). */
async function exercicePublie(page: Page, titre: string): Promise<void> {
  const login = await page.request.post(`${API}/auth/login`, {
    data: {
      email: 'prof1@demo.lms.test',
      password: PASSWORD,
      totpCode: authenticator.generate(TOTP_SECRET),
    },
  });
  const { accessToken } = (await login.json()) as { accessToken: string };
  const h = { Authorization: `Bearer ${accessToken}` };
  const get = async <T>(path: string) =>
    (await (await page.request.get(`${API}${path}`, { headers: h })).json()) as T;
  const matieres = await get<{ id: string; nom: string }[]>('/matieres');
  const niveaux = await get<{ id: string; nom: string }[]>('/niveaux');
  const creation = await page.request.post(`${API}/exercices`, {
    headers: h,
    data: {
      titre,
      matiereId: matieres.find((m) => m.nom === 'Mathematiques')?.id,
      niveauId: niveaux.find((n) => n.nom === '6eme')?.id,
      enonce: 'Un tiers est plus grand qu’un quart.',
      contenu: { type: 'VRAI_FAUX', reponse: true },
      explication: '1/3 > 1/4.',
    },
  });
  expect(creation.status()).toBe(201);
  const { id } = (await creation.json()) as { id: string };
  const pub = await page.request.post(`${API}/exercices/${id}/publier`, { headers: h, data: {} });
  expect(pub.status()).toBe(200);
  await page.context().clearCookies(); // ne pas melanger la session API et la session navigateur
}

/** Remplit le formulaire d'ajout repere par son libelle puis le valide (plusieurs formulaires « Creer » coexistent). */
async function ajouter(page: Page, libelle: string, valeur: string): Promise<void> {
  const form = page.locator('form', { has: page.getByLabel(libelle) });
  await form.getByLabel(libelle).fill(valeur);
  await form.getByRole('button', { name: 'Créer' }).click();
}

test("l'enseignant ecrit et publie un cours, l'eleve le lit, fait l'exercice incruste et reprend sa lecture", async ({
  page,
  context,
}) => {
  test.setTimeout(240_000); // parcours long : compilation a la volee du serveur de developpement
  const stamp = Date.now();
  const cours = `Fractions ${stamp}`;
  const exercice = `Comparer ${stamp}`;
  await exercicePublie(page, exercice);

  // --- Enseignant : structure du cours ---
  await loginAs(page, 'prof1@demo.lms.test', true);
  await page.goto('/fr/cours/nouveau');
  await page.getByLabel('Titre', { exact: true }).fill(cours);
  await page.getByLabel('Matière').selectOption({ label: 'Mathematiques' });
  await page.getByLabel('Niveau', { exact: true }).selectOption({ label: '6eme' });
  await page.getByRole('button', { name: 'Créer' }).click();
  await expect(page.getByRole('heading', { name: cours, level: 1 })).toBeVisible();

  await ajouter(page, 'Nouvelle section', 'Premiers pas');
  await ajouter(page, 'Nouvelle sous-section dans « Premiers pas »', 'Comprendre');
  await ajouter(page, 'Nouvelle unité dans « Comprendre »', 'Partager un gâteau');
  await page.getByRole('link', { name: 'Partager un gâteau' }).click();
  await expect(page.getByRole('heading', { name: /Partager un gâteau/, level: 1 })).toBeVisible();

  // --- Enseignant : rédaction (texte, titre, formule, exercice incrusté) ---
  const editeur = page.getByRole('textbox', { name: 'Contenu de la leçon' });
  await editeur.click();
  await page.getByRole('button', { name: 'Titre 2' }).click();
  await page.keyboard.type('Introduction');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Une fraction partage un tout en parts égales.');

  await page.getByRole('button', { name: 'Formule', exact: true }).click();
  await page.getByLabel('Formule (LaTeX)').fill('\\frac12 + \\frac13');
  await page.getByRole('button', { name: 'Insérer' }).click();

  await page.getByRole('button', { name: 'Exercice', exact: true }).click();
  await page.getByLabel('Exercice publié à incruster').selectOption({ label: exercice });
  await page.getByRole('button', { name: 'Insérer' }).click();

  // Enregistrement automatique.
  await expect(page.getByTestId('save-status')).toHaveText('Enregistré');
  expect((await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze()).violations).toEqual([]);

  // Le contenu survit au rechargement (il vient bien du serveur).
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Contenu de la leçon' })).toContainText(
    'Une fraction partage un tout en parts égales.',
  );
  await expect(page.locator('.math-bloc .katex').first()).toBeVisible();
  await expect(page.locator('.exercice-bloc')).toContainText(exercice);
  await expect(page.getByText('Version 1')).toBeVisible(); // premier instantane automatique

  // --- Enseignant : publication pour 6emeA ---
  await page.getByRole('link', { name: /Retour au cours/ }).click();
  await expect(page.getByTestId('statut')).toHaveText('Brouillon');
  await page.getByRole('checkbox', { name: /6emeA/ }).check();
  await page.getByRole('button', { name: 'Publier', exact: true }).click();
  await expect(page.getByTestId('statut')).toHaveText('Publié');

  // --- Élève : lecture ---
  await context.clearCookies();
  await loginAs(page, 'eleve01@demo.lms.test', false);
  await page.goto('/fr/cours');
  await page.getByRole('link', { name: cours }).click();
  await expect(page.getByTestId('avancement')).toHaveText('0 unité(s) terminée(s) sur 1');
  await page.getByRole('link', { name: 'Commencer le cours' }).click();

  const lecon = page.getByTestId('rich-content');
  await expect(page.getByRole('heading', { name: 'Partager un gâteau', level: 1 })).toBeVisible();
  await expect(lecon.getByRole('heading', { name: 'Introduction', level: 2 })).toBeVisible();
  await expect(lecon.locator('.katex').first()).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze()).violations).toEqual([]);

  // Exercice incrusté : jouable depuis la lecon, avec correction immediate.
  await lecon.getByRole('link', { name: `Faire l'exercice : ${exercice}` }).click();
  const joueur = page.getByTestId('player');
  await joueur.getByRole('radio', { name: 'Vrai' }).check();
  await joueur.getByRole('button', { name: 'Valider ma réponse' }).click();
  await expect(joueur.getByTestId('resultat')).toHaveText('Bonne réponse !');
  await page.getByRole('button', { name: 'Retour' }).click();

  // Fin de lecture, puis le cours affiche l'avancement.
  await page.getByRole('button', { name: 'Marquer comme terminée' }).click();
  await expect(page.getByTestId('lecon-terminee')).toHaveText('Unité terminée.');
  await page.getByRole('link', { name: /Retour au cours/ }).click();
  await expect(page.getByTestId('avancement')).toHaveText('1 unité(s) terminée(s) sur 1');
});

test("un eleve d'une autre classe ne voit pas le cours et ne peut pas le modifier", async ({
  page,
}) => {
  await loginAs(page, 'eleve02@demo.lms.test', false);
  await page.goto('/fr/cours');
  await expect(page.getByRole('heading', { name: 'Mes cours', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Fractions \d+$/ })).toHaveCount(0);
  await page.goto('/fr/cours/nouveau');
  await expect(page.locator('main').getByRole('alert')).toContainText("n'avez pas accès");
});
