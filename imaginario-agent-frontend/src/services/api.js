/**
 * API Service for Imaginario Lead Intelligence CRM
 */
export const createApiClient = (baseUrl) => {
  const req = async (method, path, body) => {
    const opts = {
      method,
      headers: { 'Content-Type': 'application/json' },
    };
    if (body) opts.body = JSON.stringify(body);
    
    try {
      const res = await fetch(baseUrl + path, opts);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      return data;
    } catch (error) {
      console.error(`API Error [${method} ${path}]:`, error);
      throw error;
    }
  };

  return {
    get: (path) => req('GET', path),
    post: (path, body) => req('POST', path, body),
    delete: (path) => req('DELETE', path),

    leads: {
      list: (params = {}) => {
        const q = new URLSearchParams();
        Object.entries(params).forEach(([k, v]) => {
          if (v !== '' && v != null) q.set(k, v);
        });
        return req('GET', `/api/leads?${q.toString()}`);
      },
      get: (id) => req('GET', `/api/leads/${id}`),
      create: (data) => req('POST', '/api/leads', data),
      bulk: (leads) => req('POST', '/api/leads/bulk', { leads }),
      close: (id) => req('DELETE', `/api/leads/${id}`),
      stats: () => req('GET', '/api/leads/stats'),
    },
    reply: {
      handle: (email, message) => req('POST', '/api/reply', { email, message }),
    },
    n8n: {
      triggerFetch: (config = {}) => req('POST', '/api/n8n/trigger/fetch-leads', config),
      triggerContact: (leadIds) => req('POST', '/api/n8n/trigger/contact-leads', { leadIds }),
    },
    health: () => req('GET', '/health'),
  };
};
