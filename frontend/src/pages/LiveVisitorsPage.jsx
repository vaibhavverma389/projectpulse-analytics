import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Radio } from 'lucide-react';
import { apiDownload, apiFetch } from '../api/client';
import { useRealtimeUpdates } from '../hooks/useRealtimeUpdates';
import Layout from '../components/Layout';
import KpiCards from '../components/KpiCards';
import FiltersBar from '../components/FiltersBar';
import VisitorTable from '../components/VisitorTable';
import VisitorDetailDrawer from '../components/VisitorDetailDrawer';
import DeleteLogsModal from '../components/DeleteLogsModal';
import { formatIstTime, PROJECT_META } from '../utils/formatters';

const INITIAL_LIVE_FILTERS = {
  project: 'all',
  status: 'active',
  location: 'all',
  isp: 'all',
  dateFrom: '',
  dateTo: '',
  search: '',
  includeBots: 'false',
  page: 1,
};

export default function LiveVisitorsPage() {
  const [filters, setFilters] = useState(INITIAL_LIVE_FILTERS);
  const [stats, setStats] = useState(null);
  const [visitors, setVisitors] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [facets, setFacets] = useState({ locations: [], isps: [] });
  const [liveFeed, setLiveFeed] = useState([]);
  const [selectedVisitor, setSelectedVisitor] = useState(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (filters.project !== 'all') params.set('project', filters.project);
    if (filters.status !== 'all') params.set('status', filters.status);
    if (filters.location !== 'all') params.set('location', filters.location);
    if (filters.isp !== 'all') params.set('isp', filters.isp);
    if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
    if (filters.dateTo) params.set('dateTo', filters.dateTo);
    if (filters.search) params.set('search', filters.search);
    if (filters.includeBots === 'true') params.set('includeBots', 'true');
    params.set('page', String(filters.page || 1));
    params.set('limit', '25');
    return params.toString();
  }, [filters]);

  const fetchLive = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const targetProject = filters.project || 'all';
      const [statsRes, visitorsRes, activityRes] = await Promise.all([
        apiFetch(`/api/stats?${queryString}`),
        apiFetch(`/api/visitors/${targetProject}?${queryString}`),
        apiFetch(`/api/activity?${queryString}&limit=8`).catch(() => ({ events: [] })),
      ]);
      setStats(statsRes);
      setVisitors(visitorsRes.visitors || []);
      setPagination(visitorsRes.pagination || { page: 1, totalPages: 1, total: 0 });
      setFacets(visitorsRes.facets || { locations: [], isps: [] });
      if (Array.isArray(activityRes?.events) && activityRes.events.length > 0) {
        setLiveFeed((prev) => {
          const mapped = activityRes.events.map((ev) => ({
            id: ev.id,
            type: ev.eventType,
            projectName: ev.projectName || PROJECT_META[ev.projectSlug]?.name || ev.projectSlug,
            detail: `${ev.eventName} • ${ev.page}`,
            time: ev.timestamp,
          }));
          return prev.length > 0 && realtimeStatus === 'live' ? prev : mapped;
        });
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [filters.project, queryString, realtimeStatus]);

  useEffect(() => {
    fetchLive();
  }, [fetchLive]);

  const fetchLiveRef = useRef(fetchLive);
  useEffect(() => {
    fetchLiveRef.current = fetchLive;
  }, [fetchLive]);

  const realtimeStatus = useRealtimeUpdates({
    projectSlug: 'all',
    pollIntervalMs: 8000,
    onPoll: () => fetchLiveRef.current({ silent: true }),
    onSocketReady: (socket) => {
      const pushFeed = (type, projectSlug, detail) => {
        setLiveFeed((prev) =>
          [
            {
              id: `${Date.now()}-${Math.random()}`,
              type,
              projectName: PROJECT_META[projectSlug]?.name || projectSlug,
              detail,
              time: new Date().toISOString(),
            },
            ...prev,
          ].slice(0, 8)
        );
      };

      socket.on('visitor:new', ({ projectSlug, session }) => {
        pushFeed('New Visit', projectSlug, `${session.currentPage} • ${session.network?.city || 'Unknown'}`);
        fetchLiveRef.current({ silent: true });
      });

      socket.on('visitor:update', ({ projectSlug, session }) => {
        pushFeed('Navigation', projectSlug, `${session.currentPage}`);
        setVisitors((prev) =>
          prev.map((v) => (v.sessionId === session.sessionId ? session : v))
        );
      });

      socket.on('visitor:heartbeat', (payload) => {
        setVisitors((prev) =>
          prev.map((v) =>
            v.sessionId === payload.sessionId
              ? {
                  ...v,
                  status: 'active',
                  lastActivity: payload.lastActivity,
                  durationSeconds: payload.durationSeconds,
                  currentPage: payload.currentPage || v.currentPage,
                }
              : v
          )
        );
      });

      socket.on('visitor:event', ({ projectSlug, session, event }) => {
        pushFeed(event?.eventType || 'Event', projectSlug, `${event?.eventName} on ${event?.page}`);
        if (session) {
          setVisitors((prev) =>
            prev.map((v) => (v.sessionId === session.sessionId ? session : v))
          );
        }
        if (event?.eventType === 'exit') {
          fetchLiveRef.current({ silent: true });
        }
      });

      socket.on('sessions:inactive', () => {
        fetchLiveRef.current({ silent: true });
      });
    },
  });

  return (
    <Layout
      realtimeStatus={realtimeStatus}
      title="Live Visitors Monitor"
      subtitle="Active sessions receiving 30s heartbeats (marked inactive after 90s silence)"
    >
      <KpiCards
        kpis={stats?.kpis}
        projectWise={stats?.projectWise}
        showProjectBreakdown
      />

      {/* Live Stream Ticker */}
      <div className="rounded-xl bg-slate-900/80 border border-slate-800/80 p-4">
        <div className="flex items-center gap-2 mb-3">
          <Radio className="h-4 w-4 text-emerald-400 animate-pulse" />
          <h2 className="text-sm font-semibold text-white">Live Telemetry Stream</h2>
        </div>
        {liveFeed.length === 0 ? (
          <p className="text-xs text-slate-500">
            {realtimeStatus === 'polling'
              ? 'Serverless polling mode active — visitor table & KPIs auto-refresh every 8 seconds.'
              : 'Listening for real-time pageviews, SPA transitions, clicks, and demo events...'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {liveFeed.map((item) => (
              <div
                key={item.id}
                className="px-3 py-2 rounded-lg bg-slate-950/75 border border-slate-800 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-emerald-300">{item.type}</span>
                  <span className="text-slate-500 font-mono">{formatIstTime(item.time)}</span>
                </div>
                <p className="text-slate-200 font-medium truncate mt-0.5">{item.projectName}</p>
                <p className="text-slate-400 truncate">{item.detail}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {deleteNotice && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-sm text-emerald-300 flex items-center justify-between gap-3">
          <span>{deleteNotice}</span>
          <button
            type="button"
            onClick={() => setDeleteNotice('')}
            className="text-xs text-emerald-200 hover:text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <FiltersBar
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters(INITIAL_LIVE_FILTERS)}
        onRefresh={fetchLive}
        onExportCsv={async () => {
          setExporting(true);
          try {
            await apiDownload(`/api/export?${queryString}`, 'projectpulse-live.csv');
          } finally {
            setExporting(false);
          }
        }}
        onOpenDeleteLogs={() => setDeleteModalOpen(true)}
        showProjectFilter
        locations={facets.locations}
        isps={facets.isps}
        loading={loading}
        exporting={exporting}
      />

      <VisitorTable
        visitors={visitors}
        pagination={pagination}
        onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
        onSelectVisitor={setSelectedVisitor}
        loading={loading}
      />

      <VisitorDetailDrawer
        visitor={selectedVisitor}
        onClose={() => setSelectedVisitor(null)}
        onDeleted={(res) => {
          setDeleteNotice(`Deleted session ${res.sessionId} (${res.deletedEvents} events).`);
          fetchLive();
        }}
      />

      <DeleteLogsModal
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        initialProject={filters.project || 'all'}
        initialDateFrom={filters.dateFrom}
        initialDateTo={filters.dateTo}
        initialLocation={filters.location}
        initialIsp={filters.isp}
        initialKeyword={filters.search}
        locations={facets.locations}
        isps={facets.isps}
        onDeleted={(result) => {
          setDeleteNotice(
            `Deleted ${result.deletedSessions} sessions and ${result.deletedEvents} events.`
          );
          fetchLive();
        }}
      />
    </Layout>
  );
}
