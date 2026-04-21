import React, { useState } from 'react';
import { useSettings } from '../context/SettingsContext';
import { createApiClient } from '../services/api';
import { Activity, CheckCircle, Info } from 'lucide-react';

const Replies = () => {
  const { apiBase } = useSettings();
  const api = createApiClient(apiBase);

  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleReply = async () => {
    if (!email || !message) {
      setError('Email and message are required');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.reply.handle(email, message);
      setResult(res.result);
    } catch (err) {
      setError(err.message || 'Failed to process reply');
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    { title: 'Receive reply', desc: 'The reply comes in via webhook or this form', color: '#22D3EE' },
    { title: 'Cancel queue', desc: 'All pending follow-ups for this lead are stopped', color: '#FBBF24' },
    { title: 'AI classifies', desc: 'Claude reads the message and determines intent', color: '#8B5CF6' },
    { title: 'Lead updated', desc: 'Status changes to "replied", hasReplied = true', color: '#34D399' },
    { title: 'Auto-reply', desc: 'A personalized response is generated instantly', color: '#E8593C' },
  ];

  const classColor = {
    interested: 'var(--green)',
    not_interested: 'var(--hot)',
    asking_question: 'var(--cyan)'
  };

  return (
    <div className="section">
      <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: '14px' }}>
        <div className="card reply-card">
          <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '4px', color: 'var(--t1)' }}>Inbound Reply Handler</h3>
          <p style={{ fontSize: '13px', color: 'var(--t4)', marginBottom: '22px' }}>
            Simulate or process an inbound email reply from a lead. The AI will classify intent, cancel follow-up queues, and auto-generate a response.
          </p>
          
          <div className="form-group">
            <label className="form-label">Lead Email *</label>
            <input 
              className="form-input" 
              type="email" 
              placeholder="sarah@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          
          <div className="form-group">
            <label className="form-label">Their Reply *</label>
            <textarea 
              className="form-input" 
              rows="5" 
              placeholder="Thanks for reaching out! This looks interesting, what does pricing look like for a team of 10?"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            ></textarea>
            <p className="form-hint">The AI will analyze this message and classify it as: interested / not_interested / asking_question</p>
          </div>
          
          <button 
            className="btn btn-primary" 
            onClick={handleReply} 
            disabled={loading}
            style={{ width: '100%', justifyContent: 'center', padding: '11px' }}
          >
            {loading ? <span className="loading-ring"></span> : 'Process Reply via AI'}
          </button>

          {error && <div style={{ marginTop: '16px', color: 'var(--hot)', fontSize: '13px' }}>{error}</div>}

          {result && (
            <div className="reply-result" style={{ marginTop: '20px' }}>
              <div className="reply-result-title"><CheckCircle size={14} /> Reply processed successfully</div>
              <div className="reply-meta-grid">
                <div className="reply-meta-item">
                  <dt>Classification</dt>
                  <dd style={{ color: classColor[result.replyClassification] || 'var(--t2)' }}>
                    {result.replyClassification || '—'}
                  </dd>
                </div>
                <div className="reply-meta-item">
                  <dt>Lead Status</dt>
                  <dd><span className={`pill ${result.leadStatus}`} style={{ fontSize: '11px' }}>{result.leadStatus}</span></dd>
                </div>
                <div className="reply-meta-item">
                  <dt>Suggested Action</dt>
                  <dd>{result.suggestedAction || '—'}</dd>
                </div>
                <div className="reply-meta-item">
                  <dt>Key Signals</dt>
                  <dd style={{ fontSize: '11px' }}>{(result.keySignals || []).join(', ') || '—'}</dd>
                </div>
              </div>
              
              {result.generatedReply && (
                <>
                  <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--t3)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '.5px' }}>
                    Generated Response
                  </div>
                  <div className="generated-email">
                    <div className="gen-subject">Subject: {result.generatedReply.subject}</div>
                    <div className="gen-body">{result.generatedReply.body}</div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="card" style={{ padding: '22px' }}>
          <div className="section-title" style={{ marginBottom: '14px' }}>
            <span><Info size={14} style={{ display: 'inline' }} /> How it works</span>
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
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--cyan)', marginBottom: '4px' }}>📡 AI Intelligence</div>
            <div style={{ fontSize: '12px', color: 'var(--t3)' }}>
              Powered by Claude 3.5. It understands context, nuances, and human intent.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Replies;
