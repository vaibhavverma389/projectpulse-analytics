import { useState } from 'react';
import {
  BarChart3,
  Clock3,
  Compass,
  FileText,
  Globe2,
  MonitorSmartphone,
  MousePointerClick,
  Network,
} from 'lucide-react';
import { formatIstShortDate } from '../utils/formatters';

export default function ChartsSection({
  dailyVisitors = [],
  ispDistribution = [],
  locationDistribution = [],
  topPages = [],
  deviceBreakdown = [],
  browserBreakdown = [],
  referrerBreakdown = [],
  hourlyTraffic = [],
  topEvents = [],
  onSelectIsp,
  onSelectLocation,
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const maxDaily = Math.max(
    1,
    ...dailyVisitors.map((d) => Math.max(d.visitors || 0, d.pageViews || 0))
  );
  const maxIsp = Math.max(1, ...ispDistribution.map((d) => d.count || 0));
  const maxLocation = Math.max(1, ...locationDistribution.map((d) => d.count || 0));
  const maxHourly = Math.max(1, ...hourlyTraffic.map((h) => h.visitors || 0));

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      {/* Daily Visitor Graph */}
      <div className="xl:col-span-6 rounded-xl bg-slate-900/80 border border-slate-800/80 p-5 flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-white">Daily Visitor Graph (IST)</h2>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-400" /> Visitors
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-sky-400/70" /> Page Views
            </span>
          </div>
        </div>

        {dailyVisitors.length === 0 ? (
          <div className="flex-1 min-h-[210px] flex items-center justify-center text-sm text-slate-500">
            No visitor history available for the selected filters.
          </div>
        ) : (
          <div className="relative flex-1 min-h-[210px] flex flex-col justify-end">
            {hoveredIdx !== null && dailyVisitors[hoveredIdx] && (
              <div className="mb-2 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200 inline-flex items-center gap-4 self-start">
                <span className="font-medium text-white">
                  {formatIstShortDate(dailyVisitors[hoveredIdx].date)}
                </span>
                <span className="text-emerald-300">
                  Visitors: {dailyVisitors[hoveredIdx].visitors}
                </span>
                <span className="text-sky-300">
                  Views: {dailyVisitors[hoveredIdx].pageViews}
                </span>
              </div>
            )}

            <div className="h-44 flex items-end gap-1.5 sm:gap-2 pt-2 border-b border-slate-800 pb-1 overflow-x-auto">
              {dailyVisitors.map((day, idx) => {
                const vHeight = Math.max(4, Math.round((day.visitors / maxDaily) * 100));
                const pHeight = Math.max(4, Math.round((day.pageViews / maxDaily) * 100));
                return (
                  <div
                    key={day.date}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="flex-1 min-w-[26px] h-full flex flex-col justify-end items-center group cursor-pointer"
                  >
                    <div className="w-full flex items-end justify-center gap-0.5 h-36">
                      <div
                        className="w-2.5 sm:w-3 rounded-t bg-emerald-500/85 group-hover:bg-emerald-400 transition-all"
                        style={{ height: `${vHeight}%` }}
                        title={`${day.date}: ${day.visitors} visitors`}
                      />
                      <div
                        className="w-2.5 sm:w-3 rounded-t bg-sky-500/60 group-hover:bg-sky-400 transition-all"
                        style={{ height: `${pHeight}%` }}
                        title={`${day.date}: ${day.pageViews} page views`}
                      />
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1.5 whitespace-nowrap">
                      {formatIstShortDate(day.date)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ISP-wise Distribution */}
      <div className="xl:col-span-3 rounded-xl bg-slate-900/80 border border-slate-800/80 p-5 flex flex-col">
        <div className="flex items-center gap-2 mb-4">
          <Network className="h-4 w-4 text-sky-400" />
          <h2 className="text-sm font-semibold text-white">ISP Distribution</h2>
        </div>

        {ispDistribution.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
            No ISP data yet.
          </div>
        ) : (
          <div className="space-y-3">
            {ispDistribution.map((item) => {
              const pct = Math.max(6, Math.round((item.count / maxIsp) * 100));
              return (
                <button
                  key={item.isp}
                  type="button"
                  onClick={() => onSelectIsp?.(item.isp)}
                  className="w-full text-left space-y-1 group cursor-pointer"
                  title={`Filter by ISP: ${item.isp}`}
                >
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-slate-300 group-hover:text-sky-300 truncate transition-colors">
                      {item.isp}
                    </span>
                    <span className="text-slate-400 font-mono shrink-0">{item.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-500/80 group-hover:bg-sky-400 transition-colors"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Location-wise Distribution */}
      <div className="xl:col-span-3 rounded-xl bg-slate-900/80 border border-slate-800/80 p-5 flex flex-col">
        <div className="flex items-center gap-2 mb-4">
          <Globe2 className="h-4 w-4 text-violet-400" />
          <h2 className="text-sm font-semibold text-white">Location Distribution</h2>
        </div>

        {locationDistribution.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
            No location data yet.
          </div>
        ) : (
          <div className="space-y-3">
            {locationDistribution.map((item) => {
              const pct = Math.max(6, Math.round((item.count / maxLocation) * 100));
              const filterVal =
                item.city && item.city !== 'Unknown' ? item.city : item.country || item.label;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onSelectLocation?.(filterVal)}
                  className="w-full text-left space-y-1 group cursor-pointer"
                  title={`Filter by Location: ${item.label}`}
                >
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-slate-300 group-hover:text-violet-300 truncate transition-colors">
                      {item.label}
                    </span>
                    <span className="text-slate-400 font-mono shrink-0">{item.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-violet-500/80 group-hover:bg-violet-400 transition-colors"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Top Entry Pages */}
      <div className="xl:col-span-4 rounded-xl bg-slate-900/80 border border-slate-800/80 p-5 flex flex-col">
        <div className="flex items-center gap-2 mb-4">
          <FileText className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-white">Top Landing Pages</h2>
        </div>
        {topPages.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-500 py-6">
            No page data yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {topPages.map((item) => (
              <div
                key={item.page}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800/80 text-xs"
              >
                <span className="font-mono text-sky-300 truncate" title={item.page}>
                  {item.page}
                </span>
                <span className="text-slate-400 shrink-0 font-mono">
                  {item.sessions} sess • {item.pageViews} views
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Devices & Browsers */}
      <div className="xl:col-span-4 rounded-xl bg-slate-900/80 border border-slate-800/80 p-5 flex flex-col">
        <div className="flex items-center gap-2 mb-4">
          <MonitorSmartphone className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-white">Devices &amp; Browsers</h2>
        </div>
        {deviceBreakdown.length === 0 && browserBreakdown.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-500 py-6">
            No device data yet.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {deviceBreakdown.map((d) => (
                <span
                  key={d.category}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-950/80 border border-slate-800 text-xs text-slate-200 capitalize"
                >
                  <span>{d.category}</span>
                  <span className="font-mono text-amber-300">{d.count}</span>
                </span>
              ))}
            </div>
            <div className="space-y-2 pt-1">
              {browserBreakdown.slice(0, 4).map((b) => (
                <div key={b.browser} className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 truncate">{b.browser}</span>
                  <span className="font-mono text-slate-400">{b.count}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Traffic Sources / Referrers */}
      <div className="xl:col-span-4 rounded-xl bg-slate-900/80 border border-slate-800/80 p-5 flex flex-col">
        <div className="flex items-center gap-2 mb-4">
          <Compass className="h-4 w-4 text-pink-400" />
          <h2 className="text-sm font-semibold text-white">Traffic Sources</h2>
        </div>
        {referrerBreakdown.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-500 py-6">
            No referrer data yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {referrerBreakdown.map((ref) => (
              <div
                key={ref.source}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800/80 text-xs"
              >
                <span className="text-slate-200 truncate" title={ref.source}>
                  {ref.source}
                </span>
                <span className="font-mono text-pink-300 shrink-0">{ref.count}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Peak Hours (IST) */}
      <div className="xl:col-span-6 rounded-xl bg-slate-900/80 border border-slate-800/80 p-5 flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Clock3 className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-white">Peak Hours (IST 24h)</h2>
          </div>
          <span className="text-[11px] text-slate-400">Sessions by hour of day</span>
        </div>

        {hourlyTraffic.every((h) => (h.visitors || 0) === 0) ? (
          <div className="flex-1 min-h-[120px] flex items-center justify-center text-sm text-slate-500">
            No hourly traffic data yet.
          </div>
        ) : (
          <div className="h-32 flex items-end gap-1 pt-2 border-b border-slate-800 pb-1">
            {hourlyTraffic.map((slot) => {
              const barHeight =
                slot.visitors > 0 ? Math.max(8, Math.round((slot.visitors / maxHourly) * 100)) : 2;
              return (
                <div
                  key={slot.hour}
                  className="flex-1 h-full flex flex-col justify-end items-center group"
                  title={`${slot.label} IST: ${slot.visitors} visitors, ${slot.pageViews} views`}
                >
                  <div
                    className={`w-full rounded-t transition-all ${
                      slot.visitors > 0
                        ? 'bg-cyan-500/75 group-hover:bg-cyan-400'
                        : 'bg-slate-800/60'
                    }`}
                    style={{ height: `${barHeight}%` }}
                  />
                  {slot.hour % 4 === 0 && (
                    <span className="text-[9px] text-slate-500 mt-1">{slot.hour}h</span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Top Click & Demo Events */}
      <div className="xl:col-span-6 rounded-xl bg-slate-900/80 border border-slate-800/80 p-5 flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <MousePointerClick className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-white">Top Clicks &amp; Demo Events</h2>
          </div>
          <span className="text-[11px] text-slate-400">data-pulse-click / demo</span>
        </div>

        {topEvents.length === 0 ? (
          <div className="flex-1 min-h-[120px] flex items-center justify-center text-sm text-slate-500 text-center px-4">
            No click or demo events yet. Add data-pulse-click or data-pulse-demo to UI buttons.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {topEvents.map((ev) => (
              <div
                key={`${ev.eventType}-${ev.eventName}`}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800/80 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`uppercase text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                      ev.eventType === 'demo'
                        ? 'bg-violet-500/15 text-violet-300'
                        : 'bg-emerald-500/15 text-emerald-300'
                    }`}
                  >
                    {ev.eventType}
                  </span>
                  <span className="text-slate-200 truncate" title={ev.eventName}>
                    {ev.eventName}
                  </span>
                </div>
                <span className="font-mono text-slate-300 shrink-0">{ev.count}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
