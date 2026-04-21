import React, { useEffect } from 'react';
import { Users, Mail, TrendingUp, Clock, Activity, ArrowRight } from 'lucide-react';
import StatCard from '../components/dashboard/StatCard';
import { useStats } from '../hooks/useStats';
import { useLeads } from '../hooks/useLeads';
import { scoreColor, relTime } from '../utils/formatters';

const Overview = ({ setSection, setLeadsCount, onOpenLead }) => {
  const { stats, loading: statsLoading, error: statsError } = useStats();
  const { leads, loading: leadsLoading } = useLeads({ limit: 5, sortBy: 'createdAt', sortOrder: 'desc' });

  useEffect(() => {
    if (stats) setLeadsCount(stats.totalLeads);
  }, [stats, setLeadsCount]);

  if (statsError) {
    return (
      <div className="section">
        <div className="card" style={{ padding: '48px', textAlign: 'center' }}>
          <div style={{ fontSize: '32px', marginBottom: '12px', opacity: 0.4 }}>⚠</div>
          <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--t2)', marginBottom: '8px' }}>Could not load dashboard</div>
          <div style={{ fontSize: '12px', color: 'var(--hot)', fontFamily: 'JetBrains Mono, monospace', marginBottom: '20px' }}>{statsError}</div>
          <p style={{ fontSize: '13px', color: 'var(--t4)' }}>Is your backend running? Check your API configuration.</p>
        </div>
      </div>
    );
  }

  const stageColors = {
    new: '#60A5FA', analyzed: '#A78BFA', contacted: '#FBBF24',
    replied: '#22D3EE', converted: '#34D399', closed: '#6B7280',
  };

  const statusOrder = ['new', 'analyzed', 'contacted', 'replied', 'converted', 'closed'];

  return (
    <div className="section">
      <div className="bento bento-4" style={{ marginBottom: '14px' }}>
        <StatCard 
          label="Total Leads" 
          value={stats?.totalLeads || 0} 
          accent="purple" 
          icon={<Users size={16} />} 
          className={statsLoading ? 'skeleton' : ''}
        />
        <StatCard 
          label="Reply Rate" 
          value={stats?.replyRate || '0%'} 
          accent="cyan" 
          icon={<Mail size={16} />} 
          delta="Engagement"
          className={statsLoading ? 'skeleton' : ''}
        />
        <StatCard 
          label="Conversion" 
          value={stats?.conversionRate || '0%'} 
          accent="green" 
          icon={<TrendingUp size={16} />} 
          delta="Closed deals"
          className={statsLoading ? 'skeleton' : ''}
        />
        <StatCard 
          label="Queue Jobs" 
          value={stats?.queue?.pendingJobs || 0} 
          accent="warm" 
          icon={<Clock size={16} />} 
          delta="Pending follow-ups"
          className={statsLoading ? 'skeleton' : ''}
        />
      </div>

      <div className="bento bento-2" style={{ marginBottom: '14px' }}>
        <div className="card pipeline-card glow-purple">
          <div className="pipeline-title">
            <Activity size={14} style={{ display: 'inline' }} /> Lead Pipeline
          </div>
          <div className="pipeline-stages">
            {statusOrder.map(k => {
              const cnt = stats?.byStatus?.[k] || 0;
              const pct = stats?.totalLeads > 0 ? (cnt / stats.totalLeads * 100).toFixed(0) : 0;
              return (
                <div className="pipeline-stage" key={k}>
                  <div className="stage-label">{k.charAt(0).toUpperCase() + k.slice(1)}</div>
                  <div className="stage-bar-wrap">
                    <div className="stage-bar" style={{ width: `${pct}%`, background: stageColors[k] || 'var(--purple)' }}></div>
                  </div>
                  <div className="stage-count">{cnt}</div>
                </div>
              );
            })}
          </div>
          <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid var(--border)', display: 'flex', gap: '12px' }}>
            {['hot', 'warm', 'cold'].map(c => {
              const cnt = stats?.byClassification?.[c] || 0;
              return (
                <div style={{ flex: 1, textAlign: 'center' }} key={c}>
                  <div className={`pill ${c}`} style={{ marginBottom: '4px', justifyContent: 'center' }}>{c}</div>
                  <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--t1)', fontFamily: 'JetBrains Mono, monospace' }}>{cnt}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card activity-card glow-cyan">
          <div className="section-title">
            <span><TrendingUp size={14} style={{ display: 'inline' }} /> Recent Leads</span>
            <span className="text-link" onClick={() => setSection('leads')}>View all →</span>
          </div>
          <div className="activity-list">
            {leadsLoading ? (
               [...Array(5)].map((_, i) => (
                <div className="activity-item skeleton" key={i} style={{ height: '50px', marginBottom: '8px' }}></div>
              ))
            ) : leads.length === 0 ? (
              <div className="empty-state" style={{ padding: '20px' }}>
                <p>No leads yet</p>
              </div>
            ) : (
              leads.map(l => {
                const score = l.analysis?.score ?? 0;
                const cls = l.analysis?.classification || 'cold';
                return (
                  <div className="activity-item" key={l._id} onClick={() => onOpenLead(l._id)}>
                    <div className="activity-dot" style={{ background: scoreColor(score), boxShadow: `0 0 6px ${scoreColor(score)}` }}></div>
                    <div className="activity-body">
                      <strong>{l.name || l.email.split('@')[0]}</strong>
                      <span>{l.company || l.email}</span>
                    </div>
                    <div className="col" style={{ alignItems: 'flex-end', gap: '4px' }}>
                      <span className={`pill ${cls}`} style={{ fontSize: '10px', padding: '2px 7px' }}>{cls}</span>
                      <span className="activity-time">{relTime(l.createdAt)}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Overview;
