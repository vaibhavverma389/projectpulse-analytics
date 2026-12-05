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

export function getIstDateInputValue(offsetDays = 0) {
  const target = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(target);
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

export const PROJECTS_LIST = [
  {
    slug: 'mandi',
    name: 'Digital Mandi',
    shortName: 'Digital Mandi',
    url: 'https://digital-mandi-vaibhav.vercel.app',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  {
    slug: 'bus',
    name: 'Smart Bus Booking System',
    shortName: 'Smart Bus Booking',
    url: 'https://bus-bookings-project.vercel.app',
    badgeClass: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  },
  {
    slug: 'studifyo',
    name: 'Studifyo',
    shortName: 'Studifyo',
    url: 'https://studifyo.vercel.app/dashboard',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  },
  {
    slug: 'linkshortner',
    name: 'Link Shortener',
    shortName: 'Link Shortener',
    url: 'https://linkshortner-vaibhav.vercel.app',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  {
    slug: 'student',
    name: 'Student Management System',
    shortName: 'Student Management',
    url: 'https://student-management-system-vaibhav.vercel.app/students',
    badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  },
  {
    slug: 'ecommerce',
    name: 'E-Commerce Sales Analytics',
    shortName: 'E-Commerce Analytics',
    url: 'https://ecommerce-sales-analytics-dashboard-ten.vercel.app',
    badgeClass: 'bg-pink-500/15 text-pink-300 border-pink-500/30',
  },
  {
    slug: 'portfolio',
    name: 'Developer Portfolio',
    shortName: 'Portfolio',
    url: 'https://vaibhav-verma-portfolio.netlify.app',
    badgeClass: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  },
];

export const PROJECT_META = {
  all: { slug: 'all', name: 'All Projects', badgeClass: 'bg-slate-800 text-slate-200 border-slate-700' },
  ...Object.fromEntries(PROJECTS_LIST.map((project) => [project.slug, project])),
};
