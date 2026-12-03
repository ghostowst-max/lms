'use client';

import { ConsoIa } from '@/components/conso-ia';

/** Consommation IA de toute la plateforme, par établissement (super-administrateur). */
export default function ConsommationIaPlateformePage() {
  return <ConsoIa portee="plateforme" />;
}
