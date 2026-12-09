import { lireModele, parametresModeles } from '../../modeles';

export const dynamic = 'force-static';
export const generateStaticParams = parametresModeles;

export async function GET(_: Request, { params }: { params: Promise<{ modele: string }> }) {
  const { modele } = await params;
  return lireModele(modele, false);
}
