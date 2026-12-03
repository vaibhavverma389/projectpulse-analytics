import { useState } from 'react';
import { BarChart3, Globe2, Network } from 'lucide-react';
import { formatIstShortDate } from '../utils/formatters';

export default function ChartsSection({
  dailyVisitors = [],
  ispDistribution = [],
  locationDistribution = [],
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const maxDaily = Math.max(
    1,
    ...dailyVisitors.map((d) => Math.max(d.visitors || 0, d.pageViews || 0))
  );
  const maxIsp = Math.max(1, ...ispDistribution.map((d) => d.count || 0));
  const maxLocation = Math.max(1, ...locationDistribution.map((d) => d.count || 0));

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
                <div key={item.isp} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-slate-300 truncate" title={item.isp}>
                      {item.isp}
                    </span>
                    <span className="text-slate-400 font-mono shrink-0">{item.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-500/80"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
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
              return (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-slate-300 truncate" title={item.label}>
                      {item.label}
                    </span>
                    <span className="text-slate-400 font-mono shrink-0">{item.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-violet-500/80"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
