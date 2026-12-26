import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

export function useFocusedResource<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const revision = useRef(0);
  const refresh = useCallback(() => {
    const request = ++revision.current;
    setLoading(true);
    setError(false);
    load().then(value => {
      if (revision.current === request) setData(value);
    }).catch(() => {
      if (revision.current === request) { setData(null); setError(true); }
    }).finally(() => {
      if (revision.current === request) setLoading(false);
    });
  }, [load]);
  useFocusEffect(useCallback(() => {
    refresh();
    return () => { revision.current++; };
  }, [refresh]));
  return { data, error, loading, retry: refresh };
}
