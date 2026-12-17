'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from './api';

/** Charge une ressource GET et expose un rechargement manuel. */
export function useLoad<T>(path: string | null): {
  data: T | null;
  loading: boolean;
  error: boolean;
  /** Statut HTTP de la dernière erreur (403 = accès refusé, par exemple cours verrouillé). */
  status: number | null;
  reload: () => void;
} {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);
  const [status, setStatus] = useState<number | null>(null);
  const [tick, setTick] = useState(0);
  const [settled, setSettled] = useState<{ path: string; tick: number }>();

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
      })
      .finally(() => {
        if (!cancelled) setSettled({ path, tick });
      });
    return () => {
      cancelled = true;
    };
  }, [path, tick]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  const loading = path !== null && (settled?.path !== path || settled.tick !== tick);
  return { data, loading, error, status, reload };
}
