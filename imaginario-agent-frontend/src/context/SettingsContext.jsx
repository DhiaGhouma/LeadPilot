import React, { createContext, useContext, useState, useEffect } from 'react';

const SettingsContext = createContext();

export const useSettings = () => useContext(SettingsContext);

export const SettingsProvider = ({ children }) => {
  const [apiBase, setApiBase] = useState(() => localStorage.getItem('apiBase') || 'http://localhost:3000');
  const [apiStatus, setApiStatus] = useState('loading'); // 'online', 'offline', 'loading'

  const checkHealth = async (url) => {
    setApiStatus('loading');
    try {
      const res = await fetch(`${url}/health`);
      if (res.ok) {
        setApiStatus('online');
      } else {
        setApiStatus('offline');
      }
    } catch (error) {
      setApiStatus('offline');
    }
  };

  useEffect(() => {
    localStorage.setItem('apiBase', apiBase);
    checkHealth(apiBase);
  }, [apiBase]);

  const updateApiBase = (newUrl) => {
    const formattedUrl = newUrl.replace(/\/$/, '');
    setApiBase(formattedUrl);
  };

  const refreshStatus = () => checkHealth(apiBase);

  return (
    <SettingsContext.Provider value={{ apiBase, updateApiBase, apiStatus, refreshStatus }}>
      {children}
    </SettingsContext.Provider>
  );
};
