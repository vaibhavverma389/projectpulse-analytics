import { ChevronLeft, ChevronRight, ShieldAlert } from 'lucide-react';
import {
  formatDuration,
  formatIstDateTime,
  PROJECT_META,
  safeText,
} from '../utils/formatters';

export default function VisitorTable({
  visitors = [],
  pagination,
  onPageChange,
  onSelectVisitor,
  loading,
}) {
  return (
    <div className="rounded-xl bg-slate-900/80 border border-slate-800/80 overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-white">Real-Time Visitor Activity</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Click any row to inspect full network, device, and navigation history
          </p>
        </div>
        <span className="text-xs text-slate-400">
          {pagination?.total ?? visitors.length} sessions
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800/80 bg-slate-950/60 text-[11px] uppercase tracking-wider text-slate-400">
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium">Project</th>
              <th className="py-3 px-4 font-medium">Network &amp; Location</th>
              <th className="py-3 px-4 font-medium">ISP</th>
              <th className="py-3 px-4 font-medium">Device &amp; Browser</th>
              <th className="py-3 px-4 font-medium">Current Page</th>
              <th className="py-3 px-4 font-medium">Views</th>
              <th className="py-3 px-4 font-medium">Duration</th>
              <th className="py-3 px-4 font-medium">Last Activity (IST)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-sm">
            {visitors.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 px-4 text-center text-slate-500">
                  {loading
                    ? 'Loading visitor activity...'
                    : 'No visitor sessions match the current filters.'}
                </td>
              </tr>
            ) : (
              visitors.map((v) => {
                const proj = PROJECT_META[v.projectSlug] || PROJECT_META.all;
                const isActive = v.status === 'active';
                const locationText = [v.network?.city, v.network?.state, v.network?.country]
                  .filter((p) => p && p !== 'Unknown')
                  .join(', ') || 'Unknown';

                return (
                  <tr
                    key={v._id || `${v.projectSlug}-${v.sessionId}`}
                    onClick={() => onSelectVisitor(v)}
                    className="hover:bg-slate-800/45 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                          isActive
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                          }`}
                        />
                        {isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${proj.badgeClass}`}
                      >
                        {proj.name}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs text-slate-200">
                          {safeText(v.network?.maskedIp)}
                        </span>
                        {(v.network?.isVpnOrProxy || v.network?.isBot) && (
                          <ShieldAlert
                            className="h-3.5 w-3.5 text-amber-400 shrink-0"
                            title={
                              v.network?.isBot
                                ? 'Automated / Bot traffic'
                                : 'VPN / Proxy detected'
                            }
                          />
                        )}
                      </div>
                      <p className="text-xs text-slate-400 truncate max-w-[200px]" title={locationText}>
                        {locationText}
                      </p>
                    </td>

                    <td className="py-3 px-4">
                      <span className="text-xs text-slate-300 block truncate max-w-[160px]" title={v.network?.isp}>
                        {safeText(v.network?.isp)}
                      </span>
                      <span className="text-[11px] text-slate-500 font-mono">
                        {safeText(v.network?.asn)}
                      </span>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="text-xs text-slate-200">
                        {safeText(v.device?.browserName)}{' '}
                        <span className="text-slate-400">{safeText(v.device?.browserVersion, '')}</span>
                      </p>
                      <p className="text-[11px] text-slate-400 capitalize">
                        {safeText(v.device?.deviceCategory)} • {safeText(v.device?.osName)}
                      </p>
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className="font-mono text-xs text-sky-300 block truncate max-w-[180px]"
                        title={v.currentPage}
                      >
                        {safeText(v.currentPage, '/')}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Ref: {safeText(v.referrerDomain, 'Direct')}
                      </span>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap text-xs font-mono text-slate-200">
                      {v.pageViews ?? 0}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap text-xs font-mono text-slate-200">
                      <p>{formatDuration(v.durationSeconds)}</p>
                      {(v.maxScrollPercent > 0 || v.engagedSeconds > 0) && (
                        <p className="text-[11px] text-slate-400">
                          {v.engagedSeconds > 0 ? `${formatDuration(v.engagedSeconds)} eng` : ''}
                          {v.engagedSeconds > 0 && v.maxScrollPercent > 0 ? ' • ' : ''}
                          {v.maxScrollPercent > 0 ? `${v.maxScrollPercent}% scroll` : ''}
                        </p>
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-300">
                      {formatIstDateTime(v.lastActivity)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {pagination && pagination.totalPages > 1 && (
        <div className="px-5 py-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
          <span>
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => onPageChange(pagination.page - 1)}
              className="p-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => onPageChange(pagination.page + 1)}
              className="p-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
