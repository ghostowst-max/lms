import { setRequestLocale } from 'next-intl/server';
import { Accueil } from '@/components/accueil';

/** Page d'entrée publique (vitrine). La connexion se fait depuis « Se connecter ». */
export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <Accueil />;
}
