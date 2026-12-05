import { Activity, Clock, Eye, Radio, Users, Calendar } from 'lucide-react';
import { formatDuration } from '../utils/formatters';

export default function KpiCards({ kpis, projectWise, showProjectBreakdown }) {
  const cards = [
    {
      label: 'Total Visitors',
      value: kpis?.totalVisitors ?? 0,
      icon: Users,
      accent: 'text-sky-400 bg-sky-500/10 border-sky-500/25',
    },
    {
      label: "Today's Visitors (IST)",
      value: kpis?.todayVisitors ?? 0,
      icon: Calendar,
      accent: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/25',
    },
    {
      label: 'Currently Active',
      value: kpis?.activeVisitors ?? 0,
      icon: Radio,
      accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
      pulse: (kpis?.activeVisitors ?? 0) > 0,
    },
    {
      label: 'Total Page Views',
      value: kpis?.totalPageViews ?? 0,
      icon: Eye,
      accent: 'text-violet-400 bg-violet-500/10 border-violet-500/25',
    },
    {
      label: 'Avg Session Duration',
      value: formatDuration(kpis?.avgSessionDuration ?? 0),
      icon: Clock,
      accent: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl bg-slate-900/80 border border-slate-800/80 p-4 flex items-start justify-between gap-3 hover:border-slate-700 transition-colors"
            >
              <div>
                <p className="text-xs font-medium text-slate-400">{card.label}</p>
                <p className="text-2xl font-semibold text-white mt-2 tracking-tight">
                  {card.value}
                </p>
              </div>
              <div className={`p-2.5 rounded-lg border ${card.accent} relative`}>
                <Icon className="h-4 w-4" />
                {card.pulse && (
                  <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-emerald-400 animate-ping" />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {kpis && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-lg bg-slate-900/50 border border-slate-800/70 px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span className="text-slate-400">Bounce Rate</span>
            <span className="font-mono font-semibold text-slate-100">{kpis.bounceRate ?? 0}%</span>
          </div>
          <div className="rounded-lg bg-slate-900/50 border border-slate-800/70 px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span className="text-slate-400">New / Returning</span>
            <span className="font-mono font-semibold text-slate-100">
              {kpis.newVisitors ?? 0} / {kpis.returningVisitors ?? 0}
            </span>
          </div>
          <div className="rounded-lg bg-slate-900/50 border border-slate-800/70 px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span className="text-slate-400">Clicks / Demos</span>
            <span className="font-mono font-semibold text-emerald-300">
              {kpis.totalClicks ?? 0} / {kpis.totalDemoEvents ?? 0}
            </span>
          </div>
          <div className="rounded-lg bg-slate-900/50 border border-slate-800/70 px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span className="text-slate-400">VPN / Proxy Flags</span>
            <span className="font-mono font-semibold text-amber-300">{kpis.vpnSessions ?? 0}</span>
          </div>
        </div>
      )}

      {showProjectBreakdown && Array.isArray(projectWise) && projectWise.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {projectWise.map((proj) => (
            <div
              key={proj.slug}
              className="rounded-xl bg-slate-900/60 border border-slate-800/80 p-4 flex items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: proj.accentColor }}
                  />
                  <h3 className="text-sm font-medium text-slate-200 truncate">{proj.name}</h3>
                </div>
                <div className="flex items-center gap-4 mt-2 text-xs text-slate-400">
                  <span>
                    Visitors: <strong className="text-slate-100">{proj.visitors}</strong>
                  </span>
                  <span>
                    Views: <strong className="text-slate-100">{proj.pageViews}</strong>
                  </span>
                  <span>
                    Avg: <strong className="text-slate-100">{formatDuration(proj.avgDuration)}</strong>
                  </span>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                  <Activity className="h-3 w-3" />
                  {proj.active} live
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
