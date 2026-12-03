const IST_TIMEZONE = 'Asia/Kolkata';

export function formatIstDateTime(value) {
  if (!value) return 'Unknown';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown';

  return (
    new Intl.DateTimeFormat('en-IN', {
      timeZone: IST_TIMEZONE,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(date) + ' IST'
  );
}

export function formatIstTime(value) {
  if (!value) return 'Unknown';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown';

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatIstShortDate(yyyyMmDd) {
  if (!yyyyMmDd || !/^\d{4}-\d{2}-\d{2}$/.test(yyyyMmDd)) return yyyyMmDd || '';
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
  }).format(dt);
}

export function formatDuration(totalSeconds) {
  const sec = Math.max(0, Math.round(Number(totalSeconds) || 0));
  if (sec < 60) return `${sec}s`;
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  if (mins < 60) return `${mins}m ${remSec}s`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${remMins}m`;
}

export function safeText(val, fallback = 'Unknown') {
  if (val === null || val === undefined || val === '') return fallback;
  return String(val);
}

export const PROJECT_META = {
  all: { slug: 'all', name: 'All Projects', badgeClass: 'bg-slate-800 text-slate-200 border-slate-700' },
  mandi: { slug: 'mandi', name: 'Digital Mandi', badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  bus: { slug: 'bus', name: 'Smart Bus Booking System', badgeClass: 'bg-blue-500/15 text-blue-300 border-blue-500/30' },
  student: { slug: 'student', name: 'Secure Student Portal', badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-500/30' },
};
