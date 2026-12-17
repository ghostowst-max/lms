'use client';

import { FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  donneesActiviteSchema,
  LienActiviteResume,
  MODELES_JEUX,
  SceneActivite,
  SCENES_ACTIVITE,
} from '@lms/shared';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { BackLink } from '@/components/back-link';
import { Destination, PanneauLien } from '@/components/partage-activite';
import { Alert, Button, Input, Select, Textarea } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import {
  CHAMPS,
  expliquer,
  Manche,
  mancheVide,
  rangeeVide,
  TABLEAUX,
  versManche,
} from '@/lib/composer-activite';
import { useLoad } from '@/lib/use-load';

const MANCHES_MAX = 5;
type Mode = 'modele' | 'composer' | 'ia';

function Content() {
  const t = useTranslations('activites');
  const c = useTranslations('common');
  const classes = useLoad<Destination[]>('/liens-activites/destinations');
  const [classeId, setClasseId] = useState('');
  const [matiereId, setMatiereId] = useState('');
  const [titre, setTitre] = useState('');
  const [consigne, setConsigne] = useState('');
  const [scene, setScene] = useState<SceneActivite>('rainette');
  const [manches, setManches] = useState<Manche[]>([mancheVide('rainette')]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [lien, setLien] = useState<LienActiviteResume | null>(null);
  const [mode, setMode] = useState<Mode>('modele');
  const [modele, setModele] = useState<string>(MODELES_JEUX[0].fichier);
  const [sujet, setSujet] = useState('');
  const [notions, setNotions] = useState('');
  const [raison, setRaison] = useState<string | null>(null);

  const classe = classes.data?.find((x) => x.id === classeId) ?? classes.data?.[0];
  const matiere = classe?.matieres.find((m) => m.id === matiereId) ?? classe?.matieres[0];

  const modifier = (i: number, m: Manche) =>
    setManches((tous) => tous.map((x, j) => (j === i ? m : x)));

  function choisirScene(s: SceneActivite) {
    if (s !== scene) {
      setScene(s);
      setManches([mancheVide(s)]);
    }
    setErreur(null);
  }

  async function envoyer(chemin: string, corps: object) {
    setErreur(null);
    setEnvoi(true);
    try {
      const r = await api<LienActiviteResume & { raison?: string | null }>(chemin, {
        method: 'POST',
        body: corps,
      });
      setRaison(r.raison ?? null);
      setLien(r);
    } catch (err) {
      setErreur(
        err instanceof ApiError && err.status === 403
          ? t('errClass')
          : err instanceof ApiError && err.status === 503
            ? t('errAi')
            : c('genericError'),
      );
    } finally {
      setEnvoi(false);
    }
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!classe || !matiere) return setErreur(t('errClass'));
    const base = {
      classeId: classe.id,
      matiereId: matiere.id,
      consigne: consigne.trim() || undefined,
    };
    if (mode === 'modele') return envoyer('/liens-activites/modele', { ...base, modele });
    if (mode === 'ia') {
      if (sujet.trim().length < 3) return setErreur(t('errSubject'));
      return envoyer('/liens-activites/ia', {
        ...base,
        sujet: sujet.trim(),
        notions: notions
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean),
        gabarit: 'auto',
      });
    }
    const donnees = {
      scene,
      titre: titre.trim(),
      accueil: t(`scenes.${scene}.welcome`),
      // Sans consigne saisie, la manche reprend la phrase d'accueil du jeu.
      manches: manches.map((m) =>
        versManche(scene, m.consigne.trim() || t(`scenes.${scene}.welcome`), m),
      ),
    };
    const verif = donneesActiviteSchema.safeParse(donnees);
    if (!verif.success) {
      const p = verif.error.issues[0];
      if (p?.path[0] === 'titre') return setErreur(t('errTitle'));
      if (!p) return setErreur(c('genericError'));
      const x = expliquer(p);
      const ou = [t('round', { n: x.manche }), x.ligne && t('errors.line', { n: x.ligne })]
        .filter(Boolean)
        .join(', ');
      const quoi =
        x.raison === 'custom'
          ? x.message
          : t(`errors.${x.raison}`, { champ: t(`labels.${x.champ}`), n: x.valeur });
      return setErreur(`${ou} : ${quoi}`);
    }
    setErreur(null);
    setEnvoi(true);
    try {
      setLien(
        await api<LienActiviteResume>('/liens-activites/composer', {
          method: 'POST',
          body: {
            classeId: classe.id,
            matiereId: matiere.id,
            consigne: consigne.trim() || undefined,
            donnees: verif.data,
          },
        }),
      );
    } catch (err) {
      setErreur(err instanceof ApiError && err.status === 403 ? t('errClass') : c('genericError'));
    } finally {
      setEnvoi(false);
    }
  }

  const tableau = TABLEAUX[scene];

  if (lien)
    return (
      <AppShell>
        <BackLink href="/activites">{t('back')}</BackLink>
        <div className="card max-w-xl p-6 sm:p-8">
          <h1 className="mb-1 text-2xl">{t('ready')}</h1>
          <p className="mb-4 font-semibold text-text">{lien.titre}</p>
          {raison && <p className="mb-4 rounded-xl bg-primary-soft p-3 text-sm">{raison}</p>}
          <PanneauLien lien={lien} />
          <Link href={`/a/${lien.code}`} className="btn btn-secondary mt-4">
            {t('try')}
          </Link>
        </div>
      </AppShell>
    );

  return (
    <AppShell>
      <BackLink href="/activites">{t('back')}</BackLink>
      <h1 className="mb-6 text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">{t('new')}</h1>
      <form onSubmit={(e) => void onSubmit(e)} className="card max-w-3xl p-6 sm:p-8" noValidate>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Select
            label={c('class')}
            value={classe?.id ?? ''}
            onChange={(e) => setClasseId(e.target.value)}
          >
            {(classes.data ?? []).map((x) => (
              <option key={x.id} value={x.id}>
                {x.nom}
              </option>
            ))}
          </Select>
          <Select
            label={c('subject')}
            value={matiere?.id ?? ''}
            onChange={(e) => setMatiereId(e.target.value)}
          >
            {(classe?.matieres ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.nom}
              </option>
            ))}
          </Select>
        </div>
        <fieldset className="mb-5">
          <legend className="mb-2 text-sm font-semibold text-text">{t('howTitle')}</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {(['modele', 'composer', 'ia'] as const).map((m) => (
              <label key={m} htmlFor={`mode-${m}`} className="choice flex items-start gap-3">
                <input
                  id={`mode-${m}`}
                  type="radio"
                  name="mode"
                  checked={mode === m}
                  onChange={() => {
                    setMode(m);
                    setErreur(null);
                  }}
                />
                {` ${t(`how.${m}`)}`}
              </label>
            ))}
          </div>
        </fieldset>
        <Input
          label={t('instructions')}
          value={consigne}
          maxLength={300}
          onChange={(e) => setConsigne(e.target.value)}
        />

        {mode === 'modele' && (
          <fieldset className="mb-5">
            <legend className="mb-1 text-sm font-semibold text-text">{t('modelsTitle')}</legend>
            <p className="mb-2 text-sm text-muted">{t('modelsIntro')}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {MODELES_JEUX.map((m) => (
                <label
                  key={m.fichier}
                  htmlFor={`modele-${m.fichier}`}
                  className="choice flex items-start gap-3"
                >
                  <input
                    id={`modele-${m.fichier}`}
                    type="radio"
                    name="modele"
                    checked={modele === m.fichier}
                    onChange={() => setModele(m.fichier)}
                  />
                  {` ${m.titre} — ${t(`models.${m.fichier}`)}`}
                </label>
              ))}
              <Button
                variant="secondary"
                className="min-h-full whitespace-normal"
                onClick={() => {
                  choisirScene('poissons');
                  setTitre((actuel) => actuel || t('scenes.poissons.name'));
                  setMode('composer');
                }}
              >
                {t('scenes.poissons.name')} · {t('customizeModel')}
              </Button>
            </div>
          </fieldset>
        )}

        {mode === 'ia' && (
          <div className="mb-5">
            <p className="mb-3 rounded-xl bg-primary-soft p-3 text-sm">{t('aiHelp')}</p>
            <Input
              label={t('aiSubject')}
              value={sujet}
              maxLength={300}
              onChange={(e) => setSujet(e.target.value)}
            />
            <Textarea
              label={t('aiNotions')}
              className="min-h-24"
              value={notions}
              onChange={(e) => setNotions(e.target.value)}
            />
          </div>
        )}

        {mode === 'composer' && (
          <Input
            label={t('name')}
            value={titre}
            maxLength={80}
            required
            onChange={(e) => setTitre(e.target.value)}
          />
        )}

        {mode === 'composer' && (
          <>
            <fieldset className="mb-5">
              <legend className="mb-2 text-sm font-semibold text-text">{t('game')}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {SCENES_ACTIVITE.map((s) => (
                  <label key={s} htmlFor={`scene-${s}`} className="choice flex items-start gap-3">
                    <input
                      id={`scene-${s}`}
                      type="radio"
                      name="scene"
                      checked={scene === s}
                      onChange={() => choisirScene(s)}
                    />
                    {` ${t(`scenes.${s}.name`)} — ${t(`scenes.${s}.about`)}`}
                  </label>
                ))}
              </div>
            </fieldset>

            <p className="mb-4 rounded-xl bg-primary-soft p-3 text-sm">
              {t(`scenes.${scene}.help`)}
            </p>
            {manches.map((m, i) => (
              <fieldset key={`${scene}-${i}`} className="mb-4 rounded-2xl border border-border p-4">
                <legend className="px-2 font-bold text-text">{t('round', { n: i + 1 })}</legend>
                {scene !== 'rainette' && scene !== 'poissons' && (
                  <Input
                    label={t('question')}
                    value={m.consigne}
                    maxLength={120}
                    onChange={(e) => modifier(i, { ...m, consigne: e.target.value })}
                  />
                )}
                {tableau && (
                  <div className="mb-3">
                    {m.rangees.map((rangee, k) => (
                      <fieldset key={k} className="mb-3 rounded-xl bg-surface-2 p-3">
                        <legend className="sr-only">{t('errors.line', { n: k + 1 })}</legend>
                        <p aria-hidden="true" className="mb-2 text-sm font-bold text-text">
                          {t(`row.${scene}`, { n: k + 1 })}
                        </p>
                        <div className="grid gap-x-3 sm:grid-cols-2">
                          {tableau.colonnes.map((col, j) => (
                            <div
                              key={col.nom}
                              className={col.nom === 'q' ? 'sm:col-span-2' : undefined}
                            >
                              <Input
                                label={t(`labels.${col.nom}`)}
                                value={rangee[j] ?? ''}
                                maxLength={col.max}
                                inputMode={col.max ? undefined : 'numeric'}
                                onChange={(e) =>
                                  modifier(i, {
                                    ...m,
                                    rangees: m.rangees.map((x, n) =>
                                      n === k ? x.map((v, q) => (q === j ? e.target.value : v)) : x,
                                    ),
                                  })
                                }
                              />
                            </div>
                          ))}
                        </div>
                        {m.rangees.length > tableau.min && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              modifier(i, { ...m, rangees: m.rangees.filter((_, n) => n !== k) })
                            }
                          >
                            {t('removeRow')}
                          </Button>
                        )}
                      </fieldset>
                    ))}
                    {m.rangees.length < tableau.max && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          modifier(i, { ...m, rangees: [...m.rangees, rangeeVide(scene)] })
                        }
                      >
                        {t(`addRow.${scene}`)}
                      </Button>
                    )}
                  </div>
                )}
                <div className={scene === 'peche' ? 'grid gap-x-4 sm:grid-cols-3' : ''}>
                  {scene === 'peche'
                    ? [1, 2, 3].map((n) => (
                        <div key={n}>
                          <Input
                            label={t('fields.seau', { n })}
                            value={m.saisie[`seau${n}`] ?? ''}
                            maxLength={16}
                            onChange={(e) =>
                              modifier(i, {
                                ...m,
                                saisie: { ...m.saisie, [`seau${n}`]: e.target.value },
                              })
                            }
                          />
                          <Textarea
                            label={t('fields.liste', { n })}
                            className="min-h-28"
                            value={m.saisie[`liste${n}`] ?? ''}
                            onChange={(e) =>
                              modifier(i, {
                                ...m,
                                saisie: { ...m.saisie, [`liste${n}`]: e.target.value },
                              })
                            }
                          />
                        </div>
                      ))
                    : CHAMPS[scene].map(({ nom, lignes }) => {
                        const props = {
                          label: t(`fields.${nom}`),
                          value: m.saisie[nom] ?? '',
                          onChange: (e: { target: { value: string } }) =>
                            modifier(i, { ...m, saisie: { ...m.saisie, [nom]: e.target.value } }),
                        };
                        return lignes ? (
                          <Textarea key={nom} className="min-h-32" {...props} />
                        ) : (
                          <Input key={nom} {...props} />
                        );
                      })}
                </div>
                {manches.length > 1 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setManches((tous) => tous.filter((_, j) => j !== i))}
                  >
                    {t('removeRound')}
                  </Button>
                )}
              </fieldset>
            ))}
            {manches.length < MANCHES_MAX && (
              <Button
                variant="secondary"
                size="sm"
                className="mb-5"
                onClick={() => setManches((tous) => [...tous, mancheVide(scene)])}
              >
                {t('addRound')}
              </Button>
            )}
          </>
        )}
        {erreur && <Alert kind="error">{erreur}</Alert>}
        <div>
          <Button type="submit" disabled={envoi}>
            {t(mode === 'composer' ? 'create' : mode === 'ia' ? 'createAi' : 'createModel')}
          </Button>
        </div>
      </form>
    </AppShell>
  );
}

export default function Page() {
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR']}>
      <Content />
    </RequireAuth>
  );
}
