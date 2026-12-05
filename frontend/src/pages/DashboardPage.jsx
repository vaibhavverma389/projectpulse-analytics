import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiDownload, apiFetch } from '../api/client';
import { useRealtimeUpdates } from '../hooks/useRealtimeUpdates';
import Layout from '../components/Layout';
import KpiCards from '../components/KpiCards';
import ChartsSection from '../components/ChartsSection';
import FiltersBar from '../components/FiltersBar';
import VisitorTable from '../components/VisitorTable';
import VisitorDetailDrawer from '../components/VisitorDetailDrawer';
import DeleteLogsModal from '../components/DeleteLogsModal';
import { PROJECT_META } from '../utils/formatters';

function createInitialFilters(projectSlug, defaultStatus = 'all') {
  return {
    project: projectSlug,
    status: defaultStatus,
    location: 'all',
    isp: 'all',
    dateFrom: '',
    dateTo: '',
    search: '',
    includeBots: 'false',
    page: 1,
  };
}

export default function DashboardPage({ projectSlug = 'all' }) {
  const [filters, setFilters] = useState(() => createInitialFilters(projectSlug));
  const [stats, setStats] = useState(null);
  const [visitors, setVisitors] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [facets, setFacets] = useState({ locations: [], isps: [] });
  const [selectedVisitor, setSelectedVisitor] = useState(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const statsDebounceRef = useRef(null);
  const latestFiltersRef = useRef(filters);
  useEffect(() => {
    latestFiltersRef.current = filters;
  }, [filters]);

  // Sync filters when navigating between /, /mandi, /bus, /student
  useEffect(() => {
    setFilters(createInitialFilters(projectSlug));
    setSelectedVisitor(null);
  }, [projectSlug]);

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (filters.project && filters.project !== 'all') params.set('project', filters.project);
    if (filters.status && filters.status !== 'all') params.set('status', filters.status);
    if (filters.location && filters.location !== 'all') params.set('location', filters.location);
    if (filters.isp && filters.isp !== 'all') params.set('isp', filters.isp);
    if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
    if (filters.dateTo) params.set('dateTo', filters.dateTo);
    if (filters.search) params.set('search', filters.search);
    if (filters.includeBots === 'true') params.set('includeBots', 'true');
    params.set('page', String(filters.page || 1));
    params.set('limit', '25');
    return params.toString();
  }, [filters]);

  const fetchAllData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const targetProject = filters.project || 'all';
      const [statsRes, visitorsRes] = await Promise.all([
        apiFetch(`/api/stats?${queryString}`),
        apiFetch(`/api/visitors/${targetProject}?${queryString}`),
      ]);
      setStats(statsRes);
      setVisitors(visitorsRes.visitors || []);
      setPagination(visitorsRes.pagination || { page: 1, totalPages: 1, total: 0 });
      setFacets(visitorsRes.facets || { locations: [], isps: [] });
    } catch (err) {
      setError(err.message || 'Failed to load analytics data');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [filters.project, queryString]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const scheduleStatsRefresh = useCallback(() => {
    if (statsDebounceRef.current) clearTimeout(statsDebounceRef.current);
    statsDebounceRef.current = setTimeout(() => {
      fetchAllData({ silent: true });
    }, 1000);
  }, [fetchAllData]);

  const scheduleStatsRefreshRef = useRef(scheduleStatsRefresh);
  useEffect(() => {
    scheduleStatsRefreshRef.current = scheduleStatsRefresh;
  }, [scheduleStatsRefresh]);

  useEffect(() => {
    return () => {
      if (statsDebounceRef.current) clearTimeout(statsDebounceRef.current);
    };
  }, []);

  const realtimeStatus = useRealtimeUpdates({
    projectSlug,
    pollIntervalMs: 15000,
    onPoll: () => fetchAllData({ silent: true }),
    onSocketReady: (socket) => {
      const matchesScope = (slug) => {
        const currentFilters = latestFiltersRef.current;
        return projectSlug === 'all'
          ? currentFilters.project === 'all' || currentFilters.project === slug
          : slug === projectSlug;
      };

      socket.on('visitor:new', ({ projectSlug: slug, session }) => {
        if (!matchesScope(slug)) return;
        const currentFilters = latestFiltersRef.current;
        if (currentFilters.page === 1 && currentFilters.status !== 'inactive') {
          setVisitors((prev) => {
            const withoutDup = prev.filter((item) => item.sessionId !== session.sessionId);
            return [session, ...withoutDup].slice(0, 25);
          });
        }
        scheduleStatsRefreshRef.current();
      });

      socket.on('visitor:update', ({ projectSlug: slug, session }) => {
        if (!matchesScope(slug)) return;
        setVisitors((prev) => {
          const exists = prev.some((item) => item.sessionId === session.sessionId);
          if (!exists) return prev;
          return prev.map((item) => (item.sessionId === session.sessionId ? session : item));
        });
        scheduleStatsRefreshRef.current();
      });

      socket.on('visitor:heartbeat', (payload) => {
        if (!matchesScope(payload.projectSlug)) return;
        setVisitors((prev) =>
          prev.map((item) =>
            item.sessionId === payload.sessionId
              ? {
                  ...item,
                  status: payload.status || 'active',
                  lastActivity: payload.lastActivity,
                  durationSeconds: payload.durationSeconds,
                  currentPage: payload.currentPage || item.currentPage,
                }
              : item
          )
        );
      });

      socket.on('visitor:event', ({ projectSlug: slug, session }) => {
        if (!matchesScope(slug) || !session) return;
        setVisitors((prev) =>
          prev.map((item) => (item.sessionId === session.sessionId ? session : item))
        );
        scheduleStatsRefreshRef.current();
      });

      socket.on('sessions:inactive', ({ sessionIds }) => {
        if (!Array.isArray(sessionIds) || sessionIds.length === 0) return;
        const set = new Set(sessionIds);
        setVisitors((prev) =>
          prev.map((item) => (set.has(item.sessionId) ? { ...item, status: 'inactive' } : item))
        );
        scheduleStatsRefreshRef.current();
      });
    },
  });

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      await apiDownload(`/api/export?${queryString}`, `projectpulse-${filters.project || 'all'}.csv`);
    } catch (err) {
      setError(err.message || 'Failed to export CSV');
    } finally {
      setExporting(false);
    }
  };

  const meta = PROJECT_META[projectSlug] || PROJECT_META.all;

  return (
    <Layout
      realtimeStatus={realtimeStatus}
      title={projectSlug === 'all' ? 'All Projects Overview' : meta.name}
      subtitle="Real-time centralized visitor telemetry • UTC stored, IST displayed"
    >
      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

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

      <KpiCards
        kpis={stats?.kpis}
        projectWise={stats?.projectWise}
        showProjectBreakdown={projectSlug === 'all'}
      />

      <ChartsSection
        dailyVisitors={stats?.dailyVisitors}
        ispDistribution={stats?.ispDistribution}
        locationDistribution={stats?.locationDistribution}
        topPages={stats?.topPages}
        deviceBreakdown={stats?.deviceBreakdown}
        browserBreakdown={stats?.browserBreakdown}
        referrerBreakdown={stats?.referrerBreakdown}
        hourlyTraffic={stats?.hourlyTraffic}
        topEvents={stats?.topEvents}
        onSelectIsp={(isp) => setFilters((prev) => ({ ...prev, isp, page: 1 }))}
        onSelectLocation={(location) => setFilters((prev) => ({ ...prev, location, page: 1 }))}
      />

      <FiltersBar
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters(createInitialFilters(projectSlug))}
        onRefresh={fetchAllData}
        onExportCsv={handleExportCsv}
        onOpenDeleteLogs={() => setDeleteModalOpen(true)}
        showProjectFilter={projectSlug === 'all'}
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
          fetchAllData();
        }}
      />

      <DeleteLogsModal
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        initialProject={filters.project || projectSlug}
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
          fetchAllData();
        }}
      />
    </Layout>
  );
}
