import React from 'react';

const StatCard = ({ label, value, accent, icon, delta, className = '' }) => {
  return (
    <div className={`card stat-card ${accent} glow-${accent} ${className}`} style={{ padding: '20px', cursor: 'default' }}>
      <div className={`stat-icon ${accent}`}>{icon}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
      {delta && <span className="stat-delta delta-up">{delta}</span>}
    </div>
  );
};

export default StatCard;
