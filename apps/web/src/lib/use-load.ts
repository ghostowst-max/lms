'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from './api';

/** Charge une ressource GET et expose un rechargement manuel. */
export function useLoad<T>(path: string | null): {
  data: T | null;
  error: boolean;
  /** Statut HTTP de la dernière erreur (403 = accès refusé, par exemple cours verrouillé). */
  status: number | null;
  reload: () => void;
} {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);
  const [status, setStatus] = useState<number | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (path === null) return;
    let cancelled = false;
    api<T>(path)
      .then((d) => {
        if (!cancelled) {
          setData(d);
          setError(false);
          setStatus(null);
        }
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(true);
        setStatus(e instanceof ApiError ? e.status : null);
      });
    return () => {
      cancelled = true;
    };
  }, [path, tick]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { data, error, status, reload };
}
