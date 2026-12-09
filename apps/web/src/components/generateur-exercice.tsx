'use client';

import { type FormEvent, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  DIFFICULTES,
  DEFINITIONS_PALETTE,
  GROUPES_NIVEAU,
  groupeNiveau,
  MODELES_EXERCICE,
  MODELES_JEU,
  modelesExercicePourGroupe,
  modelesJeuPourGroupe,
  PALETTES,
  type BrouillonExerciceIa,
  type GroupeNiveau,
  type ModeleExercice,
  type ModeleJeu,
  type PaletteId,
} from '@lms/shared';
import { Alert, Button, Icon, ICON_PATHS, Modal, Select, Textarea } from './ui';
import { api, ApiError } from '@/lib/api';
import { useLoad } from '@/lib/use-load';
import type { Ref } from '@/lib/exercices';
import { ChoixUniteExercice, type UniteChoisie } from './choix-unite-exercice';
import { CadreModele, MiniatureModele } from './cadre-exercice-modele';

export interface PropositionExercice {
  modele: ModeleExercice;
  brouillon: BrouillonExerciceIa;
  emplacement: UniteChoisie;
  difficulte: string;
  palette: PaletteId;
}

/** Une activité (jeu) à partir d'un modèle : les données sont proposées par l'IA, relues puis créées. */
export interface PropositionActivite {
  modele: ModeleJeu;
  titre: string;
  donnees: Record<string, unknown>;
  emplacement: UniteChoisie;
  palette: PaletteId;
}

const estJeu = (m: string): m is ModeleJeu => (MODELES_JEU as readonly string[]).includes(m);

interface Parametres {
  modele: ModeleExercice | ModeleJeu;
  sujet: string;
  difficulte: string;
  consignes: string;
}

export function GenerateurExercice({
  onProposition,
  visible,
}: {
  onProposition: (p: PropositionExercice | PropositionActivite) => void;
  visible: boolean;
}) {
  const t = useTranslations('exercices.generation');
  const e = useTranslations('exercices');
  const ia = useTranslations('coursIa');
  const locale = useLocale();
  const [emplacement, setEmplacement] = useState<UniteChoisie | null>(null);
  const [f, setF] = useState<Parametres>({
    modele: 'choix-unique',
    sujet: '',
    difficulte: 'MOYEN',
    consignes: '',
  });
  const [palette, setPalette] = useState<PaletteId>('original');
  const [apercu, setApercu] = useState<ModeleExercice | ModeleJeu | null>(null);
  const niveaux = useLoad<Ref[]>(visible ? '/niveaux' : null);
  const [groupeChoisi, setGroupeChoisi] = useState<GroupeNiveau | 'tous' | null>(null);
  const nomNiveau = niveaux.data?.find((n) => n.id === emplacement?.cours.niveauId)?.nom;
  const groupeCours = nomNiveau ? groupeNiveau(nomNiveau) : null;
  // Le niveau du cours choisit le groupe ; l'enseignant peut le changer à la main.
  const groupe: GroupeNiveau | null =
    groupeChoisi === 'tous' ? null : (groupeChoisi ?? groupeCours);
  const jeuxVisibles = modelesJeuPourGroupe(groupe);
  const modeles: (ModeleExercice | ModeleJeu)[] = [
    ...modelesExercicePourGroupe(MODELES_EXERCICE, groupe),
    ...jeuxVisibles,
  ];
  const premier = modeles[0];
  const visible_ = modeles.includes(f.modele);
  useEffect(() => {
    if (!visible_ && premier) setF((v) => ({ ...v, modele: premier }));
  }, [visible_, premier]);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const maj = <K extends keyof Parametres>(key: K, value: Parametres[K]) =>
    setF((v) => ({ ...v, [key]: value }));

  async function generer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (occupe || !emplacement) return;
    const { cours, sousSection, unite } = emplacement;
    setOccupe(true);
    setErreur(null);
    try {
      const corps = {
        ...f,
        sujet: f.sujet.trim() || `${sousSection.titre} · ${unite.titre}`.slice(0, 300),
        matiereId: cours.matiereId,
        niveauId: cours.niveauId,
        leconId: unite.id,
        langue: locale,
      };
      if (estJeu(f.modele)) {
        const r = await api<{ titre: string; donnees: Record<string, unknown> }>(
          '/ia/activites/generer',
          { method: 'POST', body: corps },
        );
        onProposition({
          modele: f.modele,
          titre: r.titre,
          donnees: r.donnees,
          emplacement,
          palette,
        });
        return;
      }
      const brouillon = await api<BrouillonExerciceIa>('/ia/exercices', {
        method: 'POST',
        body: corps,
      });
      onProposition({
        modele: f.modele,
        brouillon,
        emplacement,
        difficulte: f.difficulte,
        palette,
      });
    } catch (err) {
      const code = err instanceof ApiError ? err.code : undefined;
      setErreur(
        code === 'INDISPONIBLE' || code === 'IA_INACTIVE' || code === 'IA_BUDGET'
          ? ia(`err.${code}`)
          : err instanceof ApiError && err.status === 403
            ? ia('errForbidden')
            : code === 'REPONSE_INVALIDE'
              ? t('invalid')
              : ia('err.OTHER'),
      );
    } finally {
      setOccupe(false);
    }
  }

  return (
    <div hidden={!visible}>
      <form onSubmit={generer} className="card p-4 sm:p-6">
        <fieldset disabled={occupe} className="space-y-4">
          <ChoixUniteExercice onChange={setEmplacement} obligatoire visible={visible} />
          <fieldset>
            <legend className="mb-3 text-lg font-semibold text-text">{t('choose')}</legend>
            <div className="mb-4">
              <p id="palette-titre" className="mb-2 text-sm font-semibold text-text">
                {t('palette')}
              </p>
              <div
                role="radiogroup"
                aria-labelledby="palette-titre"
                className="flex flex-wrap gap-2"
              >
                {PALETTES.map((p) => (
                  <label
                    key={p}
                    className={`flex cursor-pointer items-center gap-2 rounded-full border-2 px-3 py-1.5 text-sm font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${palette === p ? 'border-primary bg-primary-soft' : 'border-border'}`}
                  >
                    <input
                      type="radio"
                      name="palette"
                      value={p}
                      checked={palette === p}
                      onChange={() => setPalette(p)}
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className="size-5 rounded-full border border-black/10"
                      style={{
                        background: `conic-gradient(${DEFINITIONS_PALETTE[p].apercu.join(', ')}, ${DEFINITIONS_PALETTE[p].apercu[0]})`,
                      }}
                    />
                    {t(`palettes.${p}`)}
                  </label>
                ))}
              </div>
            </div>
            <div role="group" aria-label={t('levelFilter')} className="mb-4 flex flex-wrap gap-2">
              {(['tous', ...GROUPES_NIVEAU] as const).map((g) => {
                const actif = (groupe ?? 'tous') === g;
                return (
                  <button
                    key={g}
                    type="button"
                    className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${actif ? 'border-primary bg-primary text-white' : 'border-border text-text hover:border-primary'}`}
                    aria-pressed={actif}
                    onClick={() => setGroupeChoisi(g)}
                  >
                    {g === 'tous' ? t('allLevels') : t(`levels.${g}`)}
                  </button>
                );
              })}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {modeles.map((modele) => (
                <div
                  key={modele}
                  className={`flex min-w-0 flex-col overflow-hidden rounded-xl border-2 bg-surface ${f.modele === modele ? 'border-primary' : 'border-border'}`}
                >
                  <label className="flex flex-1 cursor-pointer flex-col">
                    <MiniatureModele modele={modele} jeu={estJeu(modele)} palette={palette} />
                    <span className="flex items-start gap-2 px-3 pb-2 pt-3">
                      <input
                        type="radio"
                        name="modele"
                        value={modele}
                        checked={f.modele === modele}
                        onChange={() => maj('modele', modele)}
                        className="mt-1 size-4 shrink-0 accent-[var(--color-primary)]"
                      />
                      <span>
                        <strong className="block text-text">{t(`models.${modele}.name`)}</strong>
                        <span className="block text-sm text-muted">
                          {t(`models.${modele}.hint`)}
                        </span>
                      </span>
                    </span>
                  </label>
                  <button
                    type="button"
                    className="mx-3 mb-3 self-start text-sm font-semibold text-primary underline"
                    onClick={() => setApercu(modele)}
                    aria-label={t('previewFor', { name: t(`models.${modele}.name`) })}
                  >
                    {t('preview')}
                  </button>
                </div>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-x-4 sm:grid-cols-3">
            <Select
              label={e('fields.difficulty')}
              value={f.difficulte}
              onChange={(ev) => maj('difficulte', ev.target.value)}
            >
              {DIFFICULTES.map((d) => (
                <option key={d} value={d}>
                  {e(`difficulties.${d}`)}
                </option>
              ))}
            </Select>
          </div>
          <Textarea
            label={t('subject')}
            value={f.sujet}
            minLength={3}
            maxLength={300}
            rows={2}
            onChange={(ev) => maj('sujet', ev.target.value)}
          />
          <Textarea
            label={t('instructions')}
            value={f.consignes}
            maxLength={1000}
            rows={2}
            onChange={(ev) => maj('consignes', ev.target.value)}
          />
          {erreur && <Alert kind="error">{erreur}</Alert>}
          <Button type="submit" disabled={occupe || !emplacement}>
            <Icon d={ICON_PATHS.bulb} size={18} />
            {occupe ? t('working') : t('generate')}
          </Button>
          {occupe && (
            <p role="status" className="text-sm text-muted">
              {t('working')}
            </p>
          )}
        </fieldset>
      </form>
      <Modal
        open={apercu !== null}
        title={apercu ? t(`models.${apercu}.name`) : ''}
        onClose={() => setApercu(null)}
        large
      >
        {apercu && (
          <>
            <p className="mb-3 text-sm text-muted">{t('previewNote')}</p>
            <div className="mb-4 overflow-hidden rounded-xl">
              <CadreModele
                key={apercu}
                modele={apercu}
                jeu={estJeu(apercu)}
                palette={palette}
                titre={t(`models.${apercu}.name`)}
                exemple
              />
            </div>
            <Button
              onClick={() => {
                maj('modele', apercu);
                setApercu(null);
              }}
            >
              {t('useModel')}
            </Button>
          </>
        )}
      </Modal>
    </div>
  );
}
