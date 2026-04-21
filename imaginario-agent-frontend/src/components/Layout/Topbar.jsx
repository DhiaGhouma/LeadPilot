import React from 'react';
import { Search, RotateCw, Plus } from 'lucide-react';

const Topbar = ({
  title,
  subtitle,
  showSearch,
  onSearch,
  onRefresh,
  onAction,
  actionLabel = 'Add Lead'
}) => {
  return (
    <header id="topbar">
      <span className="topbar-title">{title}</span>
      <span className="topbar-sep">/</span>
      <span className="topbar-sub">{subtitle}</span>

      <div className="topbar-spacer"></div>

      {showSearch && (
        <div className="search-wrap">
          <Search className="search-icon" size={14} />
          <input
            type="text"
            placeholder="Search leads…"
            onChange={(e) => onSearch(e.target.value)}
          />
        </div>
      )}


      <button className="topbar-btn" onClick={onRefresh}>
        <RotateCw size={13} strokeWidth={1.5} />
        Refresh
      </button>

      {onAction && (
        <button className="topbar-btn primary" onClick={onAction}>
          <Plus size={13} strokeWidth={1.7} />
          {actionLabel}
        </button>
      )}
    </header>
  );
};

export default Topbar;
