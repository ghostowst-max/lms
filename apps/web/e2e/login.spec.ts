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
  await expect(page.getByRole('heading', { name: 'Mes cours', level: 2 })).toBeVisible();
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
