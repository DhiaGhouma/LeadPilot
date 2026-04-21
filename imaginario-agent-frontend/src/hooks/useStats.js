import { useState, useEffect, useCallback } from 'react';
import { createApiClient } from '../services/api';
import { useSettings } from '../context/SettingsContext';

export const useStats = () => {
  const { apiBase } = useSettings();
  const api = createApiClient(apiBase);
  
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.leads.stats();
      setStats(res.stats);
      setError(null);
    } catch (err) {
      setError(err.message);
      console.error('Failed to fetch stats:', err);
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  return { stats, loading, error, refetch: fetchStats };
};
