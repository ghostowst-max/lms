'use client';

import { FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert, Button, Input, Modal, Select, useToast } from './ui';
import { api, ApiError } from '@/lib/api';

interface ClasseOption {
  id: string;
  nom: string;
}

/**
 * Création d'un élève ou d'un enseignant par l'administrateur de l'école.
 * `fixedRole` / `classeId` figent le rôle et la classe quand on vient d'une page de classe.
 */
export function CreateUserModal({
  open,
  onClose,
  onCreated,
  fixedRole,
  classeId,
  classes,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  fixedRole?: 'ELEVE' | 'ENSEIGNANT';
  classeId?: string;
  classes?: ClasseOption[];
}) {
  const t = useTranslations('admin.school');
  const c = useTranslations('common');
  const roles = useTranslations('roles');
  const toast = useToast();
  const [role, setRole] = useState<'ELEVE' | 'ENSEIGNANT'>(fixedRole ?? 'ELEVE');
  const [error, setError] = useState<string | null>(null);
  const effectiveRole = fixedRole ?? role;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = new FormData(form);
    setError(null);
    const classe = classeId ?? (String(d.get('classeId') ?? '') || undefined);
    try {
      await api('/ecole/utilisateurs', {
        method: 'POST',
        body: {
          role: effectiveRole,
          prenom: String(d.get('prenom')),
          nom: String(d.get('nom')),
          email: String(d.get('email')),
          ...(effectiveRole === 'ELEVE' && classe ? { classeId: classe } : {}),
          ...(effectiveRole === 'ELEVE' ? { mineur: d.get('mineur') === 'on' } : {}),
          ...(d.get('genre') === 'F' || d.get('genre') === 'M' ? { genre: d.get('genre') } : {}),
        },
      });
      toast('success', t('created'));
      form.reset();
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? t('conflict') : c('genericError'));
    }
  }

  const title =
    fixedRole === 'ELEVE'
      ? t('addStudent')
      : fixedRole === 'ENSEIGNANT'
        ? t('addTeacher')
        : t('addUser');

  return (
    <Modal open={open} title={title} onClose={onClose}>
      {error && <Alert kind="error">{error}</Alert>}
      <form onSubmit={onSubmit}>
        {!fixedRole && (
          <Select
            label={t('role')}
            value={role}
            onChange={(e) => setRole(e.target.value as 'ELEVE' | 'ENSEIGNANT')}
          >
            <option value="ELEVE">{roles('ELEVE')}</option>
            <option value="ENSEIGNANT">{roles('ENSEIGNANT')}</option>
          </Select>
        )}
        <Input name="prenom" label={t('firstName')} required maxLength={80} />
        <Input name="nom" label={c('name')} required maxLength={80} />
        <Input name="email" type="email" label={t('email')} required hint={t('inviteHint')} />
        <Select name="genre" label={t('genre')} hint={t('genreHint')} defaultValue="">
          <option value="">{t('genreNone')}</option>
          <option value="F">{t('genreF')}</option>
          <option value="M">{t('genreM')}</option>
        </Select>
        {effectiveRole === 'ELEVE' && !classeId && classes && (
          <Select name="classeId" label={t('classOptional')} defaultValue="">
            <option value="">{t('noClass')}</option>
            {classes.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nom}
              </option>
            ))}
          </Select>
        )}
        {effectiveRole === 'ELEVE' && (
          <label className="mb-4 flex min-h-11 items-center gap-3">
            <input type="checkbox" name="mineur" defaultChecked className="h-5 w-5" />
            {t('minor')}
          </label>
        )}
        <Button type="submit">{t('createUser')}</Button>
      </form>
    </Modal>
  );
}
