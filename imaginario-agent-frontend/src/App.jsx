import React, { useState } from 'react';
import Sidebar from './components/Layout/Sidebar';
import Topbar from './components/Layout/Topbar';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { ToastProvider, useToast } from './context/ToastContext';
import Overview from './pages/Overview';
import Leads from './pages/Leads';
import Replies from './pages/Replies';
import Queue from './pages/Queue';
import BulkImport from './pages/BulkImport';
import LeadDetailsPanel from './components/panels/LeadDetailsPanel';
import Modal from './components/common/Modal';
import { createApiClient } from './services/api';

const AppContent = () => {
  const { apiBase, updateApiBase } = useSettings();
  const { showToast } = useToast();
  const api = createApiClient(apiBase);

  const [section, setSection] = useState('overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [leadsCount, setLeadsCount] = useState('—');
  
  // Panel state
  const [selectedLeadId, setSelectedLeadId] = useState(null);
  const [isPanelOpen, setIsPanelOpen] = useState(false);

  // Modal state
  const [activeModal, setActiveModal] = useState(null); // 'addLead', 'apiConfig', 'closeLead'
  const [leadToClose, setLeadToClose] = useState(null);

  // Form states
  const [newLead, setNewLead] = useState({ email: '', name: '', company: '', message: '', tags: '' });
  const [tempApiUrl, setTempApiUrl] = useState(apiBase);

  const titles = {
    overview: ['Overview', 'Lead Intelligence'],
    leads: ['Leads', 'All Contacts'],
    replies: ['Reply Handler', 'Simulate Inbound'],
    queue: ['Queue Monitor', 'Automation Engine'],
    bulk: ['Bulk Import', 'Mass Lead Ingestion'],
  };

  const [title, subtitle] = titles[section] || [section, ''];

  const handleOpenPanel = (id) => {
    setSelectedLeadId(id);
    setIsPanelOpen(true);
  };

  const handleClosePanel = () => {
    setIsPanelOpen(false);
    setSelectedLeadId(null);
  };

  const handleOpenReply = (email) => {
    setSection('replies');
    handleClosePanel();
    // In a real app we'd pass this via state or context
    setTimeout(() => {
        const el = document.querySelector('input[type="email"]');
        if (el) {
            el.value = email;
            // Trigger change for React
            el.dispatchEvent(new Event('input', { bubbles: true }));
        }
    }, 100);
  };

  const handleAddLead = async () => {
    if (!newLead.email) return;
    try {
        const tags = newLead.tags ? newLead.tags.split(',').map(t => t.trim()).filter(Boolean) : [];
        await api.leads.create({ ...newLead, tags });
        setActiveModal(null);
        setNewLead({ email: '', name: '', company: '', message: '', tags: '' });
        // Refresh current section if needed
        window.location.reload(); 
    } catch (err) {
        alert(err.message);
    }
  };

  const handleSaveApiConfig = () => {
    updateApiBase(tempApiUrl);
    setActiveModal(null);
  };

  const handleConfirmCloseLead = async () => {
    if (!leadToClose) return;
    try {
        await api.leads.close(leadToClose.id);
        setActiveModal(null);
        handleClosePanel();
        window.location.reload();
    } catch (err) {
        alert(err.message);
    }
  };

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  React.useEffect(() => {
    if (isSidebarCollapsed) {
      document.body.classList.add('sidebar-collapsed');
    } else {
      document.body.classList.remove('sidebar-collapsed');
    }
  }, [isSidebarCollapsed]);

  const toggleSidebar = () => {
    setIsSidebarCollapsed(!isSidebarCollapsed);
  };

  const renderSection = () => {
    switch (section) {
      case 'overview': return <Overview setSection={setSection} setLeadsCount={setLeadsCount} onOpenLead={handleOpenPanel} />;
      case 'leads': return <Leads searchTerm={searchTerm} onOpenLead={handleOpenPanel} onOpenReply={handleOpenReply} onCloseLead={(id, email) => { setLeadToClose({id, email}); setActiveModal('closeLead'); }} />;
      case 'replies': return <Replies />;
      case 'queue': return <Queue />;
      case 'bulk': return <BulkImport />;
      default: return <Overview setSection={setSection} setLeadsCount={setLeadsCount} onOpenLead={handleOpenPanel} />;
    }
  };

  return (
    <>
      <Sidebar 
        activeSection={section} 
        setSection={setSection} 
        leadsCount={leadsCount}
        isCollapsed={isSidebarCollapsed}
        onToggle={toggleSidebar}
        onShowApiConfig={() => { setTempApiUrl(apiBase); setActiveModal('apiConfig'); }}
      />
      
      <div id="main">
        <Topbar 
          title={title} 
          subtitle={subtitle} 
          showSearch={section === 'leads'}
          onSearch={setSearchTerm}
          onRefresh={async () => {
            try {
              showToast('Scanning Gmail for new leads...', 'loading');
              const res = await api.n8n.triggerFetch();
              
              const n8n = res.n8nResult || {};
              const summary = n8n.summary || {};
              // The backend result is nested in summary if successful
              const created = summary.summary?.created ?? summary.created ?? 0;
              
              if (created > 0) {
                showToast(`Success! Found and imported ${created} new leads.`, 'success');
              } else {
                showToast('Checked Gmail: No new leads found at this time.', 'info');
              }
              
              // Only reload if we actually got new data
              if (created > 0) {
                setTimeout(() => window.location.reload(), 1500);
              }
            } catch (err) {
              showToast(`Fetch failed: ${err.message}`, 'error');
            }
          }}
          onAction={section !== 'bulk' ? () => setActiveModal('addLead') : null}
        />
        <main id="content">
          {renderSection()}
        </main>
      </div>

      <LeadDetailsPanel 
        id={selectedLeadId} 
        isOpen={isPanelOpen} 
        onClose={handleClosePanel} 
        onReply={handleOpenReply}
        onCloseLead={(id, email) => { setLeadToClose({id, email}); setActiveModal('closeLead'); }}
      />

      {/* Add Lead Modal */}
      <Modal 
        isOpen={activeModal === 'addLead'} 
        onClose={() => setActiveModal(null)}
        title="Add New Lead"
        subtitle="The lead will be analyzed by AI and automatically queued for outreach."
      >
        <div className="form-group"><label className="form-label">Email *</label><input className="form-input" type="email" placeholder="sarah@company.com" value={newLead.email} onChange={e => setNewLead({...newLead, email: e.target.value})} /></div>
        <div className="form-group"><label className="form-label">Full Name</label><input className="form-input" placeholder="Sarah Chen" value={newLead.name} onChange={e => setNewLead({...newLead, name: e.target.value})} /></div>
        <div className="form-group"><label className="form-label">Company</label><input className="form-input" placeholder="Acme Corp" value={newLead.company} onChange={e => setNewLead({...newLead, company: e.target.value})} /></div>
        <div className="form-group"><label className="form-label">Initial Message</label><textarea className="form-input" rows="3" placeholder="Saw your product at the summit…" value={newLead.message} onChange={e => setNewLead({...newLead, message: e.target.value})}></textarea></div>
        <div className="form-group"><label className="form-label">Tags (comma separated)</label><input className="form-input" placeholder="startup, inbound" value={newLead.tags} onChange={e => setNewLead({...newLead, tags: e.target.value})} /></div>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={() => setActiveModal(null)}>Cancel</button>
          <button className="btn btn-primary" onClick={handleAddLead}>Add Lead & Start AI</button>
        </div>
      </Modal>

      {/* API Config Modal */}
      <Modal 
        isOpen={activeModal === 'apiConfig'} 
        onClose={() => setActiveModal(null)}
        title="API Configuration"
        subtitle="Set the base URL for your Imaginario backend server."
      >
        <div className="form-group">
          <label className="form-label">API Base URL</label>
          <input className="form-input" value={tempApiUrl} onChange={e => setTempApiUrl(e.target.value)} placeholder="http://localhost:3000" />
          <p className="form-hint">Default: http://localhost:3000</p>
        </div>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={() => setActiveModal(null)}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSaveApiConfig}>Save & Reconnect</button>
        </div>
      </Modal>

      {/* Close Lead Modal */}
      <Modal 
        isOpen={activeModal === 'closeLead'} 
        onClose={() => setActiveModal(null)}
        title="Close Lead"
      >
        <div className="modal-sub">This will unsubscribe <strong>{leadToClose?.email}</strong> and cancel all pending follow-ups. This action cannot be undone.</div>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={() => setActiveModal(null)}>Cancel</button>
          <button className="btn btn-danger" onClick={handleConfirmCloseLead}>Close Lead</button>
        </div>
      </Modal>
    </>
  );
};

function App() {
  return (
    <SettingsProvider>
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </SettingsProvider>
  );
}

export default App;
