import { Download, RefreshCw, RotateCcw, Search, Trash2 } from 'lucide-react';
import { getIstDateInputValue, PROJECTS_LIST } from '../utils/formatters';

export default function FiltersBar({
  filters,
  onChange,
  onReset,
  onRefresh,
  onExportCsv,
  onOpenDeleteLogs,
  showProjectFilter = false,
  locations = [],
  isps = [],
  loading = false,
  exporting = false,
}) {
  const updateField = (key, value) => {
    onChange({ ...filters, [key]: value, page: 1 });
  };

  const applyQuickRange = (daysBack) => {
    if (daysBack === null) {
      onChange({ ...filters, dateFrom: '', dateTo: '', page: 1 });
      return;
    }
    const today = getIstDateInputValue(0);
    const start = daysBack === 0 ? today : getIstDateInputValue(-daysBack);
    onChange({ ...filters, dateFrom: start, dateTo: today, page: 1 });
  };

  return (
    <div className="rounded-xl bg-slate-900/80 border border-slate-800/80 p-4 space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        {/* Search */}
        <div className="lg:col-span-2 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => updateField('search', e.target.value)}
            placeholder="Search session ID, page, city, ISP, browser..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500/60"
          />
        </div>

        {/* Project Filter */}
        {showProjectFilter && (
          <select
            value={filters.project}
            onChange={(e) => updateField('project', e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-emerald-500/60"
          >
            <option value="all">All Projects</option>
            {PROJECTS_LIST.map((project) => (
              <option key={project.slug} value={project.slug}>
                {project.shortName}
              </option>
            ))}
          </select>
        )}

        {/* Activity Status Filter */}
        <select
          value={filters.status}
          onChange={(e) => updateField('status', e.target.value)}
          className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-emerald-500/60"
        >
          <option value="all">All Activity</option>
          <option value="active">Active Only</option>
          <option value="inactive">Inactive Only</option>
        </select>

        {/* Location Filter */}
        <select
          value={filters.location}
          onChange={(e) => updateField('location', e.target.value)}
          className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-emerald-500/60"
        >
          <option value="all">All Locations</option>
          {locations.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>

        {/* ISP Filter */}
        <select
          value={filters.isp}
          onChange={(e) => updateField('isp', e.target.value)}
          className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-emerald-500/60"
        >
          <option value="all">All ISPs</option>
          {isps.map((isp) => (
            <option key={isp} value={isp}>
              {isp}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-400">
            <span>From (IST):</span>
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) => updateField('dateFrom', e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-emerald-500/60"
            />
          </label>

          <label className="flex items-center gap-2 text-xs text-slate-400">
            <span>To (IST):</span>
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) => updateField('dateTo', e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-emerald-500/60"
            />
          </label>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyQuickRange(0)}
              className="px-2 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 text-[11px] text-slate-300 cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => applyQuickRange(6)}
              className="px-2 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 text-[11px] text-slate-300 cursor-pointer"
            >
              7D
            </button>
            <button
              type="button"
              onClick={() => applyQuickRange(29)}
              className="px-2 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 text-[11px] text-slate-300 cursor-pointer"
            >
              30D
            </button>
            {(filters.dateFrom || filters.dateTo) && (
              <button
                type="button"
                onClick={() => applyQuickRange(null)}
                className="px-2 py-1 rounded-md bg-slate-800/60 hover:bg-slate-700 text-[11px] text-slate-400 cursor-pointer"
              >
                All
              </button>
            )}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={filters.includeBots === 'true'}
              onChange={(e) =>
                updateField('includeBots', e.target.checked ? 'true' : 'false')
              }
              className="rounded border-slate-700 bg-slate-950 text-emerald-500 focus:ring-0"
            />
            <span>Include bot traffic</span>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 bg-slate-800/80 hover:bg-slate-800 border border-slate-700 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {onExportCsv && (
            <button
              type="button"
              onClick={onExportCsv}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              {exporting ? 'Exporting...' : 'Export CSV'}
            </button>
          )}
          {onOpenDeleteLogs && (
            <button
              type="button"
              onClick={onOpenDeleteLogs}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Logs
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
