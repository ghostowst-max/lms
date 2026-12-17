import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';
import { authenticator } from 'otplib';

// Comptes du jeu de donnees de demonstration (voir apps/api/prisma/seed.ts).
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

test('redirige un visiteur non connecte vers la page de connexion', async ({ page }) => {
  await page.goto('/fr/dashboard');
  await expect(page).toHaveURL(/\/fr\/login/);
  await expect(
    page.getByRole('heading', { name: 'Bon retour parmi nous', level: 1 }),
  ).toBeVisible();
});

test("un eleve se connecte et voit l'accueil de l'espace primaire", async ({ page }) => {
  await loginAs(page, 'eleve01@demo.lms.test', false);
  await expect(page.getByRole('heading', { name: /^Bonjour .+ !$/, level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Mon engagement', level: 2 })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-espace', 'enfant');
  await expect(page.getByRole('link', { name: /console d'administration/ })).toHaveCount(0);
});

test('un identifiant invalide affiche une erreur annoncee et reste sur la page', async ({
  page,
}) => {
  await page.goto('/fr/login');
  await page.getByLabel('Adresse e-mail', { exact: true }).fill('eleve40@demo.lms.test');
  await page.getByLabel('Mot de passe', { exact: true }).fill('Mauvais-Passw0rd-1');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.locator('main').getByRole('alert')).toHaveText('Identifiants invalides.');
  await expect(page).toHaveURL(/\/fr\/login/);
});

test('un enseignant doit saisir son code TOTP', async ({ page }) => {
  await loginAs(page, 'prof1@demo.lms.test', true);
  await expect(page.getByTestId('dashboard-empty')).toContainText('outils de suivi');
  await expect(page.getByRole('table', { name: 'Mes classes' })).toBeVisible();
});

test('un administrateur accede a la console, un eleve non', async ({ page, context }) => {
  await loginAs(page, 'admin@demo.lms.test', true);
  await page.getByRole('link', { name: /console d'administration/ }).click();
  await expect(page).toHaveURL(/\/fr\/admin$/);
  await page.getByRole('link', { name: 'Structure scolaire' }).click();
  await expect(page).toHaveURL(/\/fr\/admin\/structure/);
  await expect(page.getByRole('table', { name: 'Niveaux' })).toBeVisible();
  await expect(
    page.getByRole('table', { name: 'Niveaux' }).getByRole('cell', { name: '6eme', exact: true }),
  ).toBeVisible();

  await context.clearCookies();
  await loginAs(page, 'eleve02@demo.lms.test', false);
  await page.goto('/fr/admin/structure');
  await expect(page.locator('main').getByRole('alert')).toContainText("n'avez pas accès");
});

test('la langue arabe passe la page en ecriture de droite a gauche', async ({ page }) => {
  await page.goto('/fr/login');
  await page.getByRole('link', { name: 'عربية' }).click();
  await expect(page).toHaveURL(/\/ar\/login/);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('مرحبًا بعودتك معنا');
});

test('la fiche élève affiche le profil et le suivi côte à côte dans la console admin', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await loginAs(page, 'admin@demo.lms.test', true);
  await page.goto('/fr/admin/eleves');
  await page.getByLabel('Classe', { exact: true }).selectOption({ index: 2 });
  const details = page.getByRole('link', { name: /^Détails de / }).first();
  const nom = (await details.getAttribute('aria-label'))?.replace(/^Détails de /, '');
  expect(nom).toBeTruthy();
  await details.click();
  await expect(page).toHaveURL(/\/fr\/admin\/eleves\/[^/?]+$/);
  await expect(page.getByRole('navigation', { name: "Console d'administration" })).toBeVisible();
  const profil = page.getByRole('complementary', { name: 'Informations du compte' });
  await expect(profil.getByRole('heading', { name: nom, level: 1, exact: true })).toBeVisible();
  const suivi = page.getByRole('region', { name: 'Suivi scolaire', exact: true });
  await expect(suivi.getByRole('link', { name: /rapport/i })).toBeVisible();
  const carte = (await profil.boundingBox())!;
  const analyses = (await suivi.boundingBox())!;
  expect(analyses.x).toBeGreaterThanOrEqual(carte.x + carte.width);
  expect(analyses.width).toBeGreaterThan(carte.width);

  await page.route('**/auth/forgot-password', (route) => route.fulfill({ status: 204 }));
  const demande = page.waitForRequest((request) => request.url().endsWith('/auth/forgot-password'));
  const email = await profil.getByRole('link', { name: /@/ }).first().innerText();
  await profil.getByRole('button', { name: 'Envoyer un lien de réinitialisation' }).click();
  expect((await demande).postDataJSON()).toEqual({ email });
  await expect(page.getByText('Demande de réinitialisation enregistrée.')).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

  await page.setViewportSize({ width: 1440, height: 900 });
  await suivi.getByRole('radio', { name: '7 jours' }).click();
  const cheminFiche = new URL(page.url()).pathname;
  await suivi.getByRole('link', { name: /rapport/i }).click();
  await expect(page).toHaveURL(/\/admin\/eleves\/[^/]+\/rapport\?classe=[^&]+&jours=7$/);
  await expect(page.getByRole('navigation', { name: "Console d'administration" })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Rapport d’un élève', exact: true }),
  ).toBeVisible();
  await expect(page.getByText(nom!, { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('radio', { name: '7 jours' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await page.getByRole('radio', { name: /^Page HTML/ }).check();
  const fichier = page.waitForResponse((response) =>
    /\/rapports\/classes\/[^/]+\/eleves\/[^/]+\/html\?jours=7$/.test(response.url()),
  );
  await page.evaluate(() => {
    document.addEventListener('click', (event) => {
      if (event.target instanceof HTMLAnchorElement && event.target.download)
        event.preventDefault();
    });
  });
  await page.getByRole('button', { name: 'Télécharger (HTML)' }).click();
  const rapport = await fichier;
  expect(rapport.ok()).toBe(true);
  expect(rapport.headers()['content-type']).toContain('text/html');
  expect(await rapport.text()).toContain(nom);

  await page.getByRole('link', { name: 'Retour à la fiche élève' }).click();
  await page.waitForURL(
    (url) => url.pathname === cheminFiche && url.searchParams.get('jours') === '7',
  );
  await expect(suivi.getByRole('radio', { name: '7 jours' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
});

test('la fiche classe affiche ses statistiques par période dans la console admin', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await loginAs(page, 'admin@demo.lms.test', true);
  await page.goto('/fr/admin/classes');
  await page
    .getByRole('link', { name: /^Ouvrir / })
    .first()
    .click();
  await expect(page).toHaveURL(/\/fr\/admin\/classes\/[^/]+$/);
  const fiche = page.getByRole('complementary', { name: 'Composition de la classe' });
  const suivi = page.getByRole('region', { name: 'Suivi de la classe' });

  await expect(fiche.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(suivi.getByText('Activité jour par jour (30 jours)', { exact: true })).toBeVisible();
  await expect(suivi.locator('span', { hasText: /^Élèves actifs$/ })).toBeVisible();
  const carte = (await fiche.boundingBox())!;
  const tableau = (await suivi.boundingBox())!;
  expect(tableau.x).toBeGreaterThanOrEqual(carte.x + carte.width);

  await suivi.getByRole('radio', { name: '7 jours' }).click();
  await expect(suivi.getByText('Activité jour par jour (7 jours)', { exact: true })).toBeVisible();
  await fiche.getByRole('link', { name: /^Élèves/ }).click();
  await expect(page).toHaveURL(/#cl-students$/);
  await expect(page.getByRole('table', { name: 'Élèves', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: "Console d'administration" })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('la liste des classes propose deux vues et la création sur place', async ({ page }) => {
  await loginAs(page, 'admin@demo.lms.test', true);
  await page.goto('/fr/admin/classes');
  const liste = page.getByRole('region', { name: 'Liste des classes' });
  await expect(liste.getByRole('heading', { level: 3 }).first()).toBeVisible();
  await liste.getByRole('button', { name: 'Tableau', exact: true }).click();
  await expect(liste.getByRole('table', { name: 'Classes', exact: true })).toBeVisible();
  await expect(liste.getByRole('columnheader', { name: 'Cours attribués' })).toBeVisible();
  await page.getByLabel('Trier par').selectOption('students');
  const effectifs = await liste
    .getByRole('row')
    .evaluateAll((rows) =>
      rows.slice(1).map((row) => Number(row.querySelectorAll('td')[4]?.textContent?.trim())),
    );
  expect(effectifs).toEqual([...effectifs].sort((a, b) => b - a));
  await page.getByLabel('Statut', { exact: true }).selectOption('archived');
  await expect(page.getByRole('button', { name: 'Réinitialiser' })).toBeVisible();
  await page.getByRole('button', { name: 'Réinitialiser' }).click();
  await expect(page.getByLabel('Statut', { exact: true })).toHaveValue('active');

  await page.route(/\/classes$/, (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 201, json: { nom: 'Atelier test' } })
      : route.continue(),
  );
  await page.getByRole('button', { name: 'Ajouter une classe' }).click();
  const formulaire = page.getByRole('dialog', { name: 'Ajouter une classe' });
  await formulaire.getByLabel('Nom', { exact: true }).fill('Atelier test');
  await formulaire.getByLabel('Niveau', { exact: true }).selectOption({ index: 1 });
  const creation = page.waitForRequest(
    (request) => request.method() === 'POST' && new URL(request.url()).pathname === '/classes',
  );
  await formulaire.getByRole('button', { name: 'Créer', exact: true }).click();
  expect((await creation).postDataJSON()).toMatchObject({ nom: 'Atelier test' });
  await expect(formulaire).toBeHidden();
  await expect(page.getByRole('searchbox')).toHaveValue('Atelier test');
  await expect(page).toHaveURL(/\/fr\/admin\/classes$/);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('le catalogue des cours filtre et ouvre les actions dans la console admin', async ({
  page,
}) => {
  await loginAs(page, 'admin@demo.lms.test', true);
  await page.goto('/fr/admin/cours');
  const catalogue = page.getByRole('region', { name: 'Catalogue des cours' });
  await expect(catalogue.getByRole('heading', { level: 3 }).first()).toBeVisible();
  const publies = page.getByRole('button', { name: /^Publiés\b/ });
  await publies.click();
  await expect(publies).toHaveAttribute('aria-pressed', 'true');
  await catalogue.getByRole('button', { name: 'Choisir les classes', exact: true }).first().click();
  const modal = page.getByRole('dialog', { name: /^Choisir les classes/ });
  await expect(modal.getByRole('searchbox')).toBeVisible();
  await modal.getByRole('button', { name: 'Fermer' }).click();
  await expect(modal).toBeHidden();

  await catalogue.getByRole('button', { name: 'Tableau', exact: true }).click();
  const table = catalogue.getByRole('table', { name: 'Cours', exact: true });
  await expect(table).toBeVisible();
  await expect(table.getByRole('cell', { name: 'Publié', exact: true }).first()).toBeVisible();
  await expect(table.getByRole('cell', { name: 'Brouillon', exact: true })).toHaveCount(0);
  const lien = table.getByRole('link', { name: /./ }).first();
  const titre = await lien.innerText();
  await lien.click();
  await expect(page).toHaveURL(/\/fr\/admin\/cours\/[^/]+$/);
  await expect(page.getByRole('navigation', { name: "Console d'administration" })).toBeVisible();
  await expect(page.getByRole('heading', { name: titre, exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Retour aux cours' }).click();
  await page.getByRole('link', { name: 'Créer un cours', exact: true }).click();
  await expect(page).toHaveURL(/\/fr\/admin\/cours\/nouveau$/);
  await expect(page.getByRole('heading', { name: 'Nouveau cours' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Créer', exact: true })).toBeEnabled();
  await expect(page.getByRole('navigation', { name: "Console d'administration" })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('link', { name: 'Retour aux cours' }).click();
  await expect(catalogue.getByRole('heading', { level: 3 }).first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('les cinq pages de gestion restent lisibles et utilisables sur mobile', async ({ page }) => {
  await loginAs(page, 'admin@demo.lms.test', true);
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto('/fr/admin/users');
  await expect(page.getByRole('heading', { level: 1, name: 'Utilisateurs' })).toBeVisible();
  await page.getByRole('searchbox').fill('admin@demo.lms.test');
  await expect(page.getByRole('cell', { name: 'admin@demo.lms.test', exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

  await page.goto('/fr/admin/structure');
  await expect(page.getByRole('heading', { level: 1, name: 'Structure scolaire' })).toBeVisible();
  await expect(page.getByRole('table', { name: 'Niveaux' })).toBeVisible();
  await expect(page.getByRole('table', { name: 'Matières' })).toBeVisible();
  await expect(page.getByRole('table', { name: 'Classes' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

  await page.goto('/fr/admin/competences');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Référentiel de compétences' }),
  ).toBeVisible();
  await expect(page.getByRole('table', { name: 'Référentiel de compétences' })).toBeVisible();
  await page.getByRole('searchbox').fill('code-inexistant');
  await expect(page.getByText('Aucun résultat ne correspond à vos filtres.')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

  await page.goto('/fr/admin/year');
  await expect(page.getByRole('heading', { name: 'Récapitulatif' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Correspondances des classes' })).toBeVisible();
  const source = await page.getByLabel('Année source', { exact: true }).inputValue();
  await page.getByLabel('Année cible', { exact: true }).fill(source);
  await expect(page.getByRole('button', { name: "Lancer le passage d'année" })).toBeDisabled();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

  await page.goto('/fr/admin/audit');
  await expect(page.getByRole('heading', { level: 1, name: "Journal d'audit" })).toBeVisible();
  await page.getByLabel('Code de l’action').fill('login_success');
  await page.getByRole('button', { name: 'Filtrer', exact: true }).click();
  const audit = page.getByRole('table', { name: "Journal d'audit" });
  await expect(
    audit.getByRole('cell', { name: 'LOGIN_SUCCESS', exact: true }).first(),
  ).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('le formulaire de connexion est utilisable au clavier seul', async ({ page }) => {
  await page.goto('/fr/login');
  await page.keyboard.press('Tab'); // lien d'evitement
  await expect(page.getByRole('link', { name: 'Aller au contenu principal' })).toBeFocused();
  await page.getByLabel('Adresse e-mail', { exact: true }).focus();
  await page.keyboard.type('eleve03@demo.lms.test');
  await page.keyboard.press('Tab');
  await page.keyboard.type(PASSWORD);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/fr\/dashboard/);
});

for (const path of ['/fr/login', '/ar/login', '/fr/forgot-password']) {
  test(`aucune violation d'accessibilite WCAG A/AA sur ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.locator('h1').waitFor();
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(results.violations).toEqual([]);
  });
}

test("aucune violation d'accessibilite sur le tableau de bord et la console", async ({ page }) => {
  await loginAs(page, 'admin@demo.lms.test', true);
  await page.locator('h1').waitFor();
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.goto('/fr/admin/users');
  await page.getByRole('table', { name: 'Utilisateurs' }).waitFor();
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
    ).violations,
  ).toEqual([]);
});

test("l'administrateur importe un CSV d'eleves et lit le rapport ligne par ligne", async ({
  page,
}) => {
  await loginAs(page, 'admin@demo.lms.test', true);
  await page.goto('/fr/admin/users');
  await page.getByRole('table', { name: 'Utilisateurs' }).waitFor();
  const stamp = Date.now();
  const csv = [
    'email,prenom,nom,classe,mineur',
    `import${stamp}@demo.lms.test,Zoe,Import,6emeA,oui`,
    'pas-un-mail,Bob,Invalide,6emeA,non',
    `import${stamp}b@demo.lms.test,Max,Inconnu,Classe-Inexistante,non`,
  ].join('\n');
  await page
    .getByLabel('Fichier CSV')
    .setInputFiles({ name: 'eleves.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await page.getByRole('button', { name: 'Importer' }).click();
  await expect(page.getByText('1 créé(s) sur 3 ligne(s), 2 erreur(s).')).toBeVisible();
  const report = page.getByRole('table', { name: "Rapport d'import" });
  await expect(report.getByRole('row', { name: /^3 / })).toBeVisible();
  await expect(report.getByRole('row', { name: /Classe inconnue/ })).toBeVisible();
});
