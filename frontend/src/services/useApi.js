import { useEffect, useState } from 'react';
import { api } from './api';

export function useApi(url) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ url, data: null, error: null, loading: Boolean(url) });

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    setResult({ url, data: null, error: null, loading: true });
    api.get(url, { signal: controller.signal }).then(response => {
      if (!controller.signal.aborted) setResult({ url, data: response.data, error: null, loading: false });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ url, data: null, error, loading: false });
    });
    return () => controller.abort();
  }, [url, attempt]);

  const current = result.url === url ? result : { data: null, error: null, loading: Boolean(url) };
  return { ...current, reload: () => setAttempt(value => value + 1) };
}
