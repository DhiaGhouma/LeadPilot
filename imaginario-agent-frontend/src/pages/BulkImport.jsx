import React, { useState } from 'react';
import { useSettings } from '../context/SettingsContext';
import { createApiClient } from '../services/api';
import { Activity, CheckCircle, Info, Database } from 'lucide-react';

const BulkImport = () => {
  const { apiBase } = useSettings();
  const api = createApiClient(apiBase);

  const [jsonContent, setJsonContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const fillSample = () => {
    const sample = [
      { email: 'sarah@acme.com', name: 'Sarah Chen', company: 'Acme Corp', message: 'Saw your platform at the summit, very interested', tags: ['enterprise', 'inbound'] },
      { email: 'bob@startupxyz.io', name: 'Bob Reyes', company: 'StartupXYZ', tags: ['startup'] },
      { email: 'diana@creative.agency', name: 'Diana Park', company: 'Creative Agency' },
    ];
    setJsonContent(JSON.stringify(sample, null, 2));
  };

  const handleImport = async () => {
    let leads;
    try {
      leads = JSON.parse(jsonContent);
    } catch (err) {
      setError('Invalid JSON — please check your format');
      return;
    }

    if (!Array.isArray(leads) || leads.length === 0) {
      setError('JSON must be a non-empty array');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await api.leads.bulk(leads);
      setResult(res.summary);
    } catch (err) {
      setError(err.message || 'Import failed');
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    { title: 'Validate JSON', desc: 'Each entry must include a valid email address', color: '#60A5FA' },
    { title: 'Deduplicate', desc: 'Existing emails are skipped automatically', color: '#FBBF24' },
    { title: 'Stagger AI pipeline', desc: 'Leads are processed 500ms apart to avoid rate limits', color: '#8B5CF6' },
    { title: 'Analyze each lead', desc: 'Claude scores, classifies, and determines strategy', color: '#22D3EE' },
    { title: 'Queue follow-ups', desc: 'Automated sequences start based on classification', color: '#34D399' },
  ];

  return (
    <div className="section">
      <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: '14px' }}>
        <div className="card" style={{ padding: '24px' }}>
          <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '4px', color: 'var(--t1)' }}>Bulk Lead Import</h3>
          <p style={{ fontSize: '13px', color: 'var(--t4)', marginBottom: '22px' }}>
            Import up to 100 leads at once. Each lead will be automatically analyzed and queued for engagement.
          </p>
          
          <div className="form-group">
            <label className="form-label">JSON Lead Array *</label>
            <textarea 
              className="form-input" 
              rows="12" 
              placeholder='[{"email": "alice@company.com", ...}]'
              value={jsonContent}
              onChange={(e) => setJsonContent(e.target.value)}
            ></textarea>
            <p className="form-hint">Max 100 leads. Only email is required per lead.</p>
          </div>
          
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn btn-ghost" onClick={fillSample}>Fill Sample</button>
            <button 
              className="btn btn-primary" 
              disabled={loading} 
              onClick={handleImport}
              style={{ flex: 1 }}
            >
              {loading ? <span className="loading-ring"></span> : 'Import Leads via AI'}
            </button>
          </div>

          {error && <div style={{ marginTop: '16px', color: 'var(--hot)', fontSize: '13px' }}>{error}</div>}

          {result && (
            <div className="reply-result" style={{ marginTop: '16px' }}>
              <div className="reply-result-title"><CheckCircle size={14} /> Import complete</div>
              <div className="reply-meta-grid">
                <div className="reply-meta-item"><dt>Created</dt><dd style={{ color: 'var(--green)' }}>{result.created}</dd></div>
                <div className="reply-meta-item"><dt>Skipped (dup)</dt><dd style={{ color: 'var(--warm)' }}>{result.skipped}</dd></div>
                <div className="reply-meta-item"><dt>Total</dt><dd>{result.total}</dd></div>
                <div className="reply-meta-item"><dt>Failed</dt><dd style={{ color: 'var(--hot)' }}>{result.failed}</dd></div>
              </div>
            </div>
          )}
        </div>

        <div className="card" style={{ padding: '22px' }}>
          <div className="section-title">
            <span><Activity size={14} style={{ display: 'inline' }} /> Import Process</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {steps.map((step, i) => (
              <div key={i} style={{ display: 'flex', gap: '12px', padding: '12px 0', borderBottom: '1px solid var(--border)', position: 'relative' }}>
                {i < steps.length - 1 && (
                  <div style={{ position: 'absolute', left: '13px', top: '38px', bottom: 0, width: '1px', background: 'var(--border)' }}></div>
                )}
                <div style={{ 
                  width: '26px', 
                  height: '26px', 
                  borderRadius: '50%', 
                  background: `${step.color}22`, 
                  border: `1px solid ${step.color}44`, 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center', 
                  fontSize: '11px', 
                  fontWeight: 700, 
                  color: step.color, 
                  flexShrink: 0 
                }}>{i + 1}</div>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--t1)', marginBottom: '3px' }}>{step.title}</div>
                  <div style={{ fontSize: '12px', color: 'var(--t4)', lineHeight: 1.4 }}>{step.desc}</div>
                </div>
              </div>
            ))}
          </div>
          
          <div style={{ marginTop: '14px', padding: '12px', background: 'var(--cyan-lo)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(34,211,238,0.15)' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--cyan)', marginBottom: '4px' }}>📡 Webhook Integration</div>
            <div style={{ fontSize: '12px', color: 'var(--t3)' }}>
              Point your CRM, Apollo, or Clay export to <code style={{ fontFamily: 'JetBrains Mono, monospace' }}>POST /api/leads/bulk</code>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BulkImport;
