import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  transpilePackages: ['@lms/shared'],
  async headers() {
    const api = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'" +
        (process.env.NODE_ENV === 'production' ? '' : " 'unsafe-eval'"),
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data:",
      // Images, sons et vidéos des cours : adresses signées servies par l'API (/fichiers/…).
      `img-src 'self' data: ${api}`,
      `media-src 'self' ${api}`,
      `connect-src 'self' ${api}`,
      // Videos de lecon : lecteur YouTube en mode « confidentialite renforcee » uniquement.
      "frame-src 'self' https://www.youtube-nocookie.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; ');
    return [
      {
        // Images et illustrations de /public : mises en cache une semaine par le navigateur.
        source: '/:fichier(.*)\\.(webp|png|jpg|jpeg|svg|ico)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=()' },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
