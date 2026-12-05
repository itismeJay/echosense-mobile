import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

const DASHBOARD_REFRESH_MS = 30_000;

/**
 * Load on focus, every 30 seconds while focused, and on pull-to-refresh.
 * A slower answer for older inputs never replaces a newer one.
 */
export function useLoader<T>(load: (() => Promise<T>) | null) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const requestId = useRef(0);

  const run = useCallback(
    async (showRefresh = false) => {
      if (!load) return;
      const current = ++requestId.current;
      if (showRefresh) setRefreshing(true);
      try {
        const next = await load();
        if (current !== requestId.current) return;
        setData(next);
        setError(false);
        setLastUpdated(new Date());
      } catch {
        if (current === requestId.current) setError(true);
      } finally {
        if (current === requestId.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [load]
  );

  useFocusEffect(
    useCallback(() => {
      void run();
      const interval = setInterval(() => void run(), DASHBOARD_REFRESH_MS);
      return () => clearInterval(interval);
    }, [run])
  );

  return { data, loading, refreshing, error, lastUpdated, refresh: () => run(true) };
}
