import React from 'react';
import { X, Mail, Globe, Briefcase, Zap, History, Send, Trash2 } from 'lucide-react';
import { useLead } from '../../hooks/useLeads';
import { initials, avatarColor, scoreColor, fmtDate } from '../../utils/formatters';

const LeadDetailsPanel = ({ id, isOpen, onClose, onReply, onCloseLead }) => {
  const { lead, interactions, loading, error } = useLead(id);

  if (!isOpen) return null;

  const score = lead?.analysis?.score ?? 0;
  const sc = scoreColor(score);
  const cls = lead?.analysis?.classification || 'cold';
  const [bg, fg] = lead ? avatarColor(lead.email) : ['#333', '#fff'];

  const r = 30, circ = 2 * Math.PI * r, dash = circ * (score / 100), gap = circ - dash;

  return (
    <>
      <div className="panel-overlay" onClick={onClose}></div>
      <div id="side-panel" className={isOpen ? 'open' : ''}>
        <div className="panel-header">
          {loading ? (
            <div className="panel-avatar" style={{ background: 'rgba(139,92,246,0.2)' }}><span className="loading-ring"></span></div>
          ) : (
            <div className="panel-avatar" style={{ background: bg, color: fg }}>{initials(lead?.name, lead?.email)}</div>
          )}
          <div className="panel-info">
            <div className="panel-name">{loading ? 'Loading...' : (lead?.name || lead?.email.split('@')[0])}</div>
            <div className="panel-email">{lead?.email}</div>
            <div className="panel-company">{lead?.company || 'No company'}</div>
          </div>
          {lead && <span className={`pill ${lead.status}`} style={{ marginRight: '8px' }}>{lead.status}</span>}
          <button className="panel-close" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="panel-body">
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}><span className="loading-ring" style={{ width: '28px', height: '28px' }}></span></div>
          ) : error ? (
            <div style={{ color: 'var(--hot)' }}>Error loading lead: {error}</div>
          ) : (
            <>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--t4)', textTransform: 'uppercase', letterSpacing: '.5px', marginBottom: '10px' }}>AI Analysis</div>
                <div className="score-ring-wrap">
                  <div className="score-ring">
                    <svg width="72" height="72" viewBox="0 0 72 72">
                      <circle cx="36" cy="36" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="6" />
                      <circle cx="36" cy="36" r={r} fill="none" stroke={sc} strokeWidth="6" strokeLinecap="round" strokeDasharray={`${dash} ${gap}`} />
                    </svg>
                    <div className="score-ring-num" style={{ color: sc }}>{score}</div>
                  </div>
                  <div className="score-details">
                    <div className="score-row-item"><span className="score-row-key">Classification</span><span className={`pill ${cls}`} style={{ fontSize: '11px' }}>{cls}</span></div>
                    <div className="score-row-item"><span className="score-row-key">Intent</span><span className="score-row-val">{lead?.analysis?.intent || '—'}</span></div>
                    <div className="score-row-item"><span className="score-row-key">Tone</span><span className="score-row-val">{lead?.analysis?.tone || '—'}</span></div>
                    <div className="score-row-item"><span className="score-row-key">Approach</span><span className="score-row-val" style={{ fontSize: '11px' }}>{(lead?.analysis?.approach || '—').replace('_', ' ')}</span></div>
                  </div>
                </div>
                {lead?.analysis?.reasoning && (
                  <div style={{ marginTop: '10px', fontSize: '12px', color: 'var(--t4)', background: 'rgba(255,255,255,0.025)', padding: '10px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', lineHeight: 1.5 }}>
                    {lead.analysis.reasoning}
                  </div>
                )}
              </div>

              <div>
                <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--t4)', textTransform: 'uppercase', letterSpacing: '.5px', marginBottom: '10px' }}>Strategy</div>
                <div style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '12px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  {[
                    ['Action', (lead?.strategy?.action || '—').replace('_', ' ')],
                    ['Follow-up', `${lead?.strategy?.currentFollowUp || 0} / ${lead?.strategy?.maxFollowUps || 0}`],
                    ['Next follow-up', lead?.strategy?.nextFollowUpAt ? fmtDate(lead.strategy.nextFollowUpAt) : 'None'],
                    ['Delay', `${lead?.strategy?.delayDays || 0} days`],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt style={{ fontSize: '10px', color: 'var(--t5)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.4px', marginBottom: '3px' }}>{k}</dt>
                      <dd style={{ fontSize: '12px', color: 'var(--t2)', fontWeight: 500 }}>{v}</dd>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--t4)', textTransform: 'uppercase', letterSpacing: '.5px', marginBottom: '12px' }}>
                  Interaction History <span style={{ color: 'var(--purple)' }}>({interactions.length})</span>
                </div>
                {interactions.length === 0 ? (
                  <div className="empty-state" style={{ padding: '24px 0' }}>
                    <strong>No interactions yet</strong>
                    <p>Messages will appear here</p>
                  </div>
                ) : (
                  <div className="timeline">
                    {interactions.map((ix, i) => {
                      const isOut = ix.type === 'outbound';
                      const dotColor = isOut ? 'var(--purple)' : 'var(--cyan)';
                      const dotBg = isOut ? 'rgba(139,92,246,0.15)' : 'rgba(34,211,238,0.15)';
                      return (
                        <div className="timeline-item" key={i}>
                          <div className="timeline-dot-wrap">
                            <div className="timeline-dot" style={{ background: dotBg, color: dotColor }}>
                              {isOut ? '→' : '←'}
                            </div>
                          </div>
                          <div className="timeline-content">
                            <div className="timeline-type" style={{ color: dotColor }}>{(ix.subtype || ix.type).replace('_', ' ')}</div>
                            {ix.subject && <div className="timeline-subject">{ix.subject}</div>}
                            <div className="timeline-msg">{ix.message.length > 200 ? ix.message.slice(0, 200) + '...' : ix.message}</div>
                            <div className="timeline-time">{fmtDate(ix.sentAt || ix.createdAt)}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div style={{ marginTop: 'auto', paddingTop: '10px' }}>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => onReply(lead.email)}><Send size={14} /> Send Reply</button>
                  {lead?.status !== 'closed' && lead?.status !== 'converted' && (
                    <button className="btn btn-danger" onClick={() => onCloseLead(lead._id, lead.email)}><Trash2 size={14} /> Close Lead</button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default LeadDetailsPanel;
