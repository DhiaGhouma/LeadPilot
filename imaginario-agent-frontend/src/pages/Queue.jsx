import React from 'react';
import { useStats } from '../hooks/useStats';
import StatCard from '../components/dashboard/StatCard';
import { Clock, CheckCircle, AlertTriangle, Activity } from 'lucide-react';
import { fmtDate } from '../utils/formatters';

const Queue = () => {
  const { stats, loading, error } = useStats();
  const q = stats?.queue || {};

  if (error) return <div className="card" style={{ padding: '20px', color: 'var(--hot)' }}>Error: {error}</div>;

  return (
    <div className="section">
      <div className="bento bento-3" style={{ marginBottom: '14px' }}>
        <StatCard 
          label="Pending Jobs" 
          value={q.pendingJobs || 0} 
          accent="warm" 
          icon={<Clock size={16} />} 
          className={loading ? 'skeleton' : ''}
        />
        <StatCard 
          label="Processed" 
          value={q.processedCount || 0} 
          accent="green" 
          icon={<CheckCircle size={16} />} 
          delta="Total sent"
          className={loading ? 'skeleton' : ''}
        />
        <StatCard 
          label="Failed" 
          value={q.failedCount || 0} 
          accent="purple" 
          icon={<AlertTriangle size={16} />} 
          delta="With fallback"
          className={loading ? 'skeleton' : ''}
        />
      </div>

      <div className="bento bento-2">
        <div className="card" style={{ padding: '22px' }}>
          <div className="section-title">
            <Clock size={16} style={{ display: 'inline' }} /> Pending Follow-up Jobs
          </div>
          {loading ? (
            [...Array(3)].map((_, i) => (
              <div key={i} className="skeleton" style={{ height: '40px', marginBottom: '8px', borderRadius: '8px' }}></div>
            ))
          ) : (q.jobs || []).length === 0 ? (
            <div className="empty-state" style={{ padding: '32px 0' }}>
              <div className="empty-state-icon">✓</div>
              <strong>Queue is empty</strong>
              <p>All follow-ups have been processed or cancelled</p>
            </div>
          ) : (
            (q.jobs || []).map((j, i) => (
              <div className="queue-job" key={i}>
                <span className="job-email">{j.leadId}</span>
                <span className="job-step">Step {j.stepNumber}</span>
                <span className="job-time">{fmtDate(j.scheduledFor)}</span>
              </div>
            ))
          )}
        </div>

        <div className="card" style={{ padding: '22px' }}>
          <div className="section-title"><Activity size={16} style={{ display: 'inline' }} /> Queue Health</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '6px' }}>
            <div className="score-row-item">
              <span className="score-row-key">Success Rate</span>
              <span className="score-row-val" style={{ color: 'var(--green)' }}>
                {q.processedCount > 0 ? (((q.processedCount / (q.processedCount + (q.failedCount || 0))) * 100).toFixed(0)) + '%' : '—'}
              </span>
            </div>
            <div className="score-row-item">
              <span className="score-row-key">Total Processed</span>
              <span className="score-row-val">{q.processedCount || 0}</span>
            </div>
            <div className="score-row-item">
              <span className="score-row-key">Engine</span>
              <span className="score-row-val" style={{ color: 'var(--cyan)' }}>In-Memory / BullMQ-ready</span>
            </div>
            <div className="score-row-item">
              <span className="score-row-key">Dev timing</span>
              <span className="score-row-val">10s per day</span>
            </div>
          </div>
          <div style={{ marginTop: '16px', padding: '14px', background: 'var(--purple-lo)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(139,92,246,0.15)' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--purple)', marginBottom: '6px' }}>⚡ Scale to Production</div>
            <div style={{ fontSize: '12px', color: 'var(--t3)', lineHeight: 1.5 }}>
              Replace in-memory queue with BullMQ + Redis by swapping <code style={{ fontFamily: 'JetBrains Mono, monospace', color: 'var(--cyan)' }}>followUpQueue.js</code>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Queue;
