import { useState, useEffect, useCallback } from 'react';
import { createApiClient } from '../services/api';
import { useSettings } from '../context/SettingsContext';

export const useLeads = (initialFilters = {}) => {
  const { apiBase } = useSettings();
  const api = createApiClient(apiBase);
  
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState(initialFilters);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 0 });

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: pagination.page,
        limit: pagination.limit,
        ...filters
      };
      
      const res = await api.leads.list(params);
      setLeads(res.leads);
      setPagination(res.pagination);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [apiBase, filters, pagination.page, pagination.limit]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const updateFilters = (newFilters) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const goToPage = (page) => {
    setPagination(prev => ({ ...prev, page }));
  };

  return { leads, loading, error, filters, updateFilters, pagination, goToPage, refetch: fetchLeads };
};

export const useLead = (id) => {
  const { apiBase } = useSettings();
  const api = createApiClient(apiBase);
  
  const [lead, setLead] = useState(null);
  const [interactions, setInteractions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchLead = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await api.leads.get(id);
      setLead(res.lead);
      setInteractions(res.interactions || []);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [apiBase, id]);

  useEffect(() => {
    fetchLead();
  }, [fetchLead]);

  return { lead, interactions, loading, error, refetch: fetchLead };
};
