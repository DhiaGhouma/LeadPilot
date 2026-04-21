/**
 * Formats a name/email to 1-2 initials
 */
export function initials(name, email) {
  if (name && name.length > 1) {
    return name.split(' ').map(p => p[0]).join('').slice(0, 2).toUpperCase();
  }
  return (email || '?')[0].toUpperCase();
}

/**
 * Returns a consistent background and foreground color pair based on a string
 */
export function avatarColor(str) {
  const colors = [
    ['rgba(139,92,246,0.25)', '#A78BFA'], // Purple
    ['rgba(34,211,238,0.2)', '#22D3EE'],  // Cyan
    ['rgba(248,113,113,0.2)', '#F87171'], // Hot/Red
    ['rgba(52,211,153,0.2)', '#34D399'],  // Green
    ['rgba(251,191,36,0.2)', '#FBBF24'],  // Warm/Yellow
    ['rgba(96,165,250,0.2)', '#60A5FA'],  // Cold/Blue
  ];
  let h = 0;
  for (let i = 0; i < (str || '').length; i++) {
    h = ((h << 5) - h) + str.charCodeAt(i);
  }
  return colors[Math.abs(h) % colors.length];
}

/**
 * Returns a CSS variable color based on a lead score
 */
export function scoreColor(s) {
  if (s >= 70) return 'var(--hot)';
  if (s >= 40) return 'var(--warm)';
  return 'var(--cold)';
}

/**
 * Returns a relative time string (e.g., "5m ago")
 */
export function relTime(d) {
  if (!d) return '—';
  const diff = Date.now() - new Date(d).getTime();
  const m = Math.floor(diff / 60000);
  const h = Math.floor(m / 60);
  const days = Math.floor(h / 24);
  
  if (days > 0) return `${days}d ago`;
  if (h > 0) return `${h}h ago`;
  if (m > 0) return `${m}m ago`;
  return 'just now';
}

/**
 * Formats a date to Locale string
 */
export function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-GB', { 
    day: '2-digit', 
    month: 'short', 
    hour: '2-digit', 
    minute: '2-digit' 
  });
}

export const statusOrder = ['new', 'analyzed', 'contacted', 'replied', 'converted', 'closed', 'unsubscribed'];
