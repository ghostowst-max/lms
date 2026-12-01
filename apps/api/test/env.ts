// Execute dans chaque worker Jest : cible la base de test, jamais la base de developpement.
const base = process.env['DATABASE_URL'];
if (base) {
  const url = new URL(base);
  url.pathname = '/lms_test';
  process.env['DATABASE_URL'] = url.toString();
}
process.env['NODE_ENV'] = 'test';
process.env['THROTTLE_OFF'] = '1';
process.env['SMTP_PORT'] = '1'; // aucun e-mail reel en test
process.env['REQUIRE_2FA'] = 'true'; // les tests verifient la double authentification meme si le .env local la coupe
