import React from 'react';
import {
  LayoutDashboard,
  Users,
  MessageSquare,
  Clock,
  Upload,
  AlertCircle
} from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';

const NavItem = ({ section, activeSection, setSection, icon: Icon, label, badge }) => (
  <div
    className={`nav-item ${activeSection === section ? 'active' : ''}`}
    onClick={() => setSection(section)}
  >
    <span className="nav-icon">
      <Icon size={18} strokeWidth={1.4} />
    </span>
    <span>{label}</span>
    {badge && <span className="nav-badge">{badge}</span>}
  </div>
);

const Sidebar = ({ activeSection, setSection, leadsCount, isCollapsed, onToggle, onShowApiConfig }) => {
  const { apiStatus, apiBase } = useSettings();

  return (
    <aside id="sidebar" className={isCollapsed ? 'collapsed' : ''}>
      <div className="sidebar-logo" onClick={onToggle} style={{ cursor: 'pointer' }}>
        <div className="logo-icon">
          <span className="li-1"></span><span className="li-2"></span><span className="li-3"></span>
          <span className="li-4"></span><span className="li-5"></span><span className="li-6"></span>
        </div>
        <div className="logo-text">LeadPilot<span>.</span></div>
      </div>

      <nav className="sidebar-nav">
        <div className="nav-label">Intelligence</div>
        <NavItem
          section="overview"
          activeSection={activeSection}
          setSection={setSection}
          icon={LayoutDashboard}
          label="Overview"
        />
        <NavItem
          section="leads"
          activeSection={activeSection}
          setSection={setSection}
          icon={Users}
          label="Leads"
          badge={leadsCount}
        />
        <NavItem
          section="replies"
          activeSection={activeSection}
          setSection={setSection}
          icon={MessageSquare}
          label="Reply Handler"
        />

        <div className="nav-label">Automation</div>
        <NavItem
          section="queue"
          activeSection={activeSection}
          setSection={setSection}
          icon={Clock}
          label="Queue Monitor"
        />
        <NavItem
          section="bulk"
          activeSection={activeSection}
          setSection={setSection}
          icon={Upload}
          label="Bulk Import"
        />
      </nav>


    </aside>
  );
};

export default Sidebar;
