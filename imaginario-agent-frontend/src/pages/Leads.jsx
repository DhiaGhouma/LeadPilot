import React from 'react';
import { useLeads } from '../hooks/useLeads';
import { initials, avatarColor, scoreColor, relTime, statusOrder } from '../utils/formatters';
import { Eye, MessageSquare, X } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { createApiClient } from '../services/api';

const Leads = ({ searchTerm, onOpenLead, onOpenReply, onCloseLead }) => {
  const { leads, loading, error, filters, updateFilters, pagination, goToPage } = useLeads({ search: searchTerm });
  const [selectedLeads, setSelectedLeads] = React.useState([]);
  const [contacting, setContacting] = React.useState(false);
  const { apiBase } = useSettings();
  const { showToast } = useToast();
  const api = createApiClient(apiBase);

  if (error) return <div className="card" style={{ padding: '20px', color: 'var(--hot)' }}>Error: {error}</div>;

  const toggleSelectAll = () => {
    if (selectedLeads.length === leads.length) {
      setSelectedLeads([]);
    } else {
      setSelectedLeads(leads.map(l => l._id));
    }
  };

  const toggleSelectOne = (id) => {
    if (selectedLeads.includes(id)) {
      setSelectedLeads(selectedLeads.filter(sid => sid !== id));
    } else {
      setSelectedLeads([...selectedLeads, id]);
    }
  };

  const handleContactSelected = async () => {
    if (selectedLeads.length === 0 || contacting) return;
    setContacting(true);
    try {
      showToast(`Personalizing outreach for ${selectedLeads.length} leads...`, 'loading');
      const res = await api.n8n.triggerContact(selectedLeads);
      
      const n8n = res.n8nResult || {};
      const msg = n8n.message?.replace('n8n', 'System').replace('pipeline', 'process') || `Outreach campaign started for ${res.count || selectedLeads.length} leads`;
      
      showToast(msg, 'success');
      setSelectedLeads([]);
      
      // Refresh list to show potential status changes (to 'contacted')
      setTimeout(() => window.location.reload(), 2000);
    } catch (err) {
      showToast(`Outreach failed: ${err.message}`, 'error');
    } finally {
      setContacting(false);
    }
  };

  return (
    <div className="section">
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 16px 0' }}>
          <div className="filter-bar">
            {selectedLeads.length > 0 ? (
              <div className="selection-actions" style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'var(--bg2)', padding: '4px 12px', borderRadius: '6px', border: '1px solid var(--border)' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--t2)' }}>{selectedLeads.length} selected</span>
                <button 
                  className="btn btn-primary" 
                  style={{ padding: '4px 10px', fontSize: '11px', height: '24px' }}
                  onClick={handleContactSelected}
                  disabled={contacting}
                >
                  {contacting ? 'Contacting...' : 'Contact Selected'}
                </button>
                <button 
                  className="btn btn-ghost" 
                  style={{ padding: '4px 10px', fontSize: '11px', height: '24px' }}
                  onClick={() => setSelectedLeads([])}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <>
                <select 
                  className="filter-select" 
                  value={filters.status || ''} 
                  onChange={(e) => updateFilters({ status: e.target.value })}
                >
                  <option value="">All Statuses</option>
                  {statusOrder.map(s => (
                    <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                  ))}
                </select>
                <select 
                  className="filter-select" 
                  value={filters.classification || ''} 
                  onChange={(e) => updateFilters({ classification: e.target.value })}
                >
                  <option value="">All Classifications</option>
                  <option value="hot">Hot</option>
                  <option value="warm">Warm</option>
                  <option value="cold">Cold</option>
                </select>
              </>
            )}
            <div className="filter-spacer"></div>
            <span style={{ fontSize: '12px', color: 'var(--t4)' }}>{pagination.total} leads</span>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th style={{ width: '40px' }}>
                  <input 
                    type="checkbox" 
                    checked={leads.length > 0 && selectedLeads.length === leads.length}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th>Email</th>
                <th>Name / Company</th>
                <th>Score</th>
                <th>Classification</th>
                <th>Status</th>
                <th>Last Contact</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(8)].map((_, i) => (
                  <tr key={i}>
                    <td style={{ width: '40px' }}><div className="skeleton" style={{ height: '14px', width: '14px' }}></div></td>
                    {[...Array(7)].map((_, j) => (
                      <td key={j}><div className="skeleton" style={{ height: '14px' }}></div></td>
                    ))}
                  </tr>
                ))
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '40px', color: 'var(--t4)' }}>
                    <div style={{ fontSize: '30px', marginBottom: '10px', opacity: 0.3 }}>◎</div>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--t3)', marginBottom: '4px' }}>No leads found</div>
                    <div style={{ fontSize: '12px' }}>Try adjusting your filters or search term</div>
                  </td>
                </tr>
              ) : (
                leads.map(l => {
                  const [bg, fg] = avatarColor(l.email);
                  const score = l.analysis?.score ?? null;
                  const cls = l.analysis?.classification || null;
                  const sc = score !== null ? scoreColor(score) : 'var(--t5)';
                  const isSelected = selectedLeads.includes(l._id);
                  
                  return (
                    <tr key={l._id} onClick={() => onOpenLead(l._id)} className={isSelected ? 'selected-row' : ''}>
                      <td onClick={(e) => { e.stopPropagation(); toggleSelectOne(l._id); }}>
                        <input 
                          type="checkbox" 
                          checked={isSelected}
                          onChange={() => {}} // Controlled by cell click
                        />
                      </td>
                      <td><span className="td-email">{l.email}</span></td>
                      <td>
                        <div className="name-cell">
                          <div className="avatar" style={{ background: bg, color: fg }}>{initials(l.name, l.email)}</div>
                          <div className="col" style={{ minWidth: 0 }}>
                            <span>{l.name || '—'}</span>
                            <span className="name-sub">{l.company || '—'}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        {score !== null ? (
                          <div className="score-wrap">
                            <span className="score-num" style={{ color: sc }}>{score}</span>
                            <div className="score-track">
                              <div className="score-fill" style={{ width: `${score}%`, background: sc }}></div>
                            </div>
                          </div>
                        ) : <span style={{ color: 'var(--t5)' }}>—</span>}
                      </td>
                      <td>{cls ? <span className={`pill ${cls}`}><span className="pill-dot"></span>{cls}</span> : <span style={{ color:'var(--t5)' }}>—</span>}</td>
                      <td><span className={`pill ${l.status}`}><span className="pill-dot"></span>{l.status}</span></td>
                      <td style={{ fontSize: '11px', color: 'var(--t4)', fontFamily: 'JetBrains Mono, monospace' }}>
                        {relTime(l.lastInteractionAt || l.createdAt)}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="actions-cell">
                          <button className="act-btn" title="View detail" onClick={() => onOpenLead(l._id)}><Eye size={13} /></button>
                          <button className="act-btn" title="Send reply" onClick={() => onOpenReply(l.email)}><MessageSquare size={13} /></button>
                          <button className="act-btn danger" title="Close lead" onClick={() => onCloseLead(l._id, l.email)}><X size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {!loading && pagination.pages > 1 && (
          <div style={{ padding: '0 16px 16px' }}>
            <div className="pagination">
              <span className="page-info">Page {pagination.page} of {pagination.pages} · {pagination.total} total</span>
              <div className="page-btns">
                <button 
                  className="page-btn" 
                  disabled={pagination.page <= 1} 
                  onClick={() => goToPage(pagination.page - 1)}
                >‹</button>
                {[...Array(Math.min(pagination.pages, 5))].map((_, i) => {
                  const p = i + 1;
                  return (
                    <button 
                      key={p} 
                      className={`page-btn ${pagination.page === p ? 'active' : ''}`}
                      onClick={() => goToPage(p)}
                    >{p}</button>
                  );
                })}
                <button 
                  className="page-btn" 
                  disabled={pagination.page >= pagination.pages} 
                  onClick={() => goToPage(pagination.page + 1)}
                >›</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Leads;
