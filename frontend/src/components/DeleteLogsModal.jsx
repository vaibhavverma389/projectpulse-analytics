import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { apiFetch } from '../api/client';
import { PROJECTS_LIST } from '../utils/formatters';

function getIstDateInputValue(offsetDays = 0) {
  const target = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(target);
}

export default function DeleteLogsModal({
  open,
  onClose,
  initialProject = 'all',
  initialDateFrom = '',
  initialDateTo = '',
  initialLocation = 'all',
  initialIsp = 'all',
  initialKeyword = '',
  locations = [],
  isps = [],
  onDeleted,
}) {
  const [project, setProject] = useState(initialProject || 'all');
  const [dateFrom, setDateFrom] = useState(initialDateFrom || '');
  const [dateTo, setDateTo] = useState(initialDateTo || '');
  const [location, setLocation] = useState('');
  const [isp, setIsp] = useState('');
  const [keyword, setKeyword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setProject(initialProject || 'all');
    setDateFrom(initialDateFrom || '');
    setDateTo(initialDateTo || '');
    setLocation(initialLocation && initialLocation !== 'all' ? initialLocation : '');
    setIsp(initialIsp && initialIsp !== 'all' ? initialIsp : '');
    setKeyword(initialKeyword || '');
    setError('');
  }, [open, initialProject, initialDateFrom, initialDateTo, initialLocation, initialIsp, initialKeyword]);

  const activeFiltersSummary = useMemo(() => {
    const parts = [];
    const projLabel =
      project === 'all'
        ? 'All Projects'
        : PROJECTS_LIST.find((p) => p.slug === project)?.name || project;
    if (project !== 'all') parts.push(`Project: ${projLabel}`);
    if (dateFrom || dateTo) {
      parts.push(`Date (IST): ${dateFrom || 'any'} to ${dateTo || 'any'}`);
    }
    if (location.trim()) parts.push(`Location: ${location.trim()}`);
    if (isp.trim()) parts.push(`ISP: ${isp.trim()}`);
    if (keyword.trim()) parts.push(`Keyword: "${keyword.trim()}"`);
    return parts;
  }, [project, dateFrom, dateTo, location, isp, keyword]);

  if (!open) return null;

  const hasAnyFilter =
    project !== 'all' ||
    Boolean(dateFrom || dateTo) ||
    Boolean(location.trim()) ||
    Boolean(isp.trim()) ||
    Boolean(keyword.trim());

  const applyPreset = (daysBack) => {
    const today = getIstDateInputValue(0);
    const start = daysBack === 0 ? today : getIstDateInputValue(-daysBack);
    setDateFrom(start);
    setDateTo(today);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!hasAnyFilter) {
      setError('Select at least one filter (date, project, location, ISP, or keyword).');
      return;
    }
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setError('From Date cannot be after To Date.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await apiFetch('/api/logs', {
        method: 'DELETE',
        body: JSON.stringify({
          dateFrom,
          dateTo,
          project,
          location: location.trim() || 'all',
          isp: isp.trim() || 'all',
          keyword: keyword.trim(),
        }),
      });
      onDeleted?.(result);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to delete visitor logs');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={submitting ? undefined : onClose}
      />
      <div className="relative z-10 w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
              <Trash2 className="h-4 w-4 text-rose-400" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Delete Visitor Logs</h2>
              <p className="text-[11px] text-slate-400">
                Filter by Date (IST), ISP, Location, Project, or Keyword
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 p-3 flex items-start gap-2.5 text-xs text-rose-200">
            <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="leading-relaxed">
                This permanently deletes matching visitor sessions and their events. This action cannot be undone.
              </p>
              {activeFiltersSummary.length > 0 && (
                <p className="text-[11px] text-rose-100 font-medium">
                  Matching: {activeFiltersSummary.join(' • ')}
                </p>
              )}
            </div>
          </div>

          {error && (
            <div className="rounded-lg bg-rose-500/15 border border-rose-500/35 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Project Scope
            </label>
            <select
              value={project}
              onChange={(e) => setProject(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-rose-500/60"
            >
              <option value="all">All Projects</option>
              {PROJECTS_LIST.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                From Date (IST, optional)
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-rose-500/60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                To Date (IST, optional)
              </label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-rose-500/60"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-slate-500">Quick dates:</span>
            <button
              type="button"
              onClick={() => applyPreset(0)}
              className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => applyPreset(6)}
              className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
            >
              Last 7 Days
            </button>
            <button
              type="button"
              onClick={() => applyPreset(29)}
              className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
            >
              Last 30 Days
            </button>
            {(dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => {
                  setDateFrom('');
                  setDateTo('');
                }}
                className="px-2.5 py-1 rounded-md bg-slate-800/70 hover:bg-slate-700 text-[11px] text-slate-400 cursor-pointer"
              >
                Clear dates
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Location (Country / State / City)
              </label>
              <input
                type="text"
                list="delete-location-options"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Any location (e.g. India, Mumbai)"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-rose-500/60"
              />
              <datalist id="delete-location-options">
                {locations.map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                ISP / Network
              </label>
              <input
                type="text"
                list="delete-isp-options"
                value={isp}
                onChange={(e) => setIsp(e.target.value)}
                placeholder="Any ISP (e.g. Jio, Airtel)"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-rose-500/60"
              />
              <datalist id="delete-isp-options">
                {isps.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Keyword (Page, IP, City, ISP, Org, Browser, OS, Referrer, Session ID)
            </label>
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Optional keyword match..."
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-rose-500/60"
            />
          </div>

          <div className="pt-2 border-t border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !hasAnyFilter}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {submitting ? 'Deleting...' : 'Delete Permanently'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
