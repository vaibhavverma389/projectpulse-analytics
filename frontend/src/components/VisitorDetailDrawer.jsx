import { useEffect, useState } from 'react';
import {
  Activity,
  Globe,
  Laptop,
  MousePointerClick,
  Navigation,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import {
  formatDuration,
  formatIstDateTime,
  PROJECT_META,
  safeText,
} from '../utils/formatters';

function InfoItem({ label, value, mono = false }) {
  return (
    <div className="bg-slate-950/70 border border-slate-800/80 rounded-lg p-2.5">
      <p className="text-[11px] text-slate-400">{label}</p>
      <p
        className={`text-xs text-slate-100 mt-0.5 break-all ${
          mono ? 'font-mono' : 'font-medium'
        }`}
      >
        {safeText(value)}
      </p>
    </div>
  );
}

export default function VisitorDetailDrawer({ visitor, onClose, onDeleted }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    setConfirmDelete(false);
    setDeleteError('');
  }, [visitor]);

  useEffect(() => {
    if (!visitor) return;
    let cancelled = false;
    setLoading(true);
    const id = visitor._id || visitor.sessionId;
    apiFetch(`/api/sessions/${encodeURIComponent(id)}`)
      .then((res) => {
        if (!cancelled) setDetail(res);
      })
      .catch(() => {
        if (!cancelled) setDetail({ session: visitor, events: [] });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [visitor]);

  if (!visitor) return null;

  const session = detail?.session || visitor;
  const events = detail?.events || [];
  const net = session.network || {};
  const dev = session.device || {};
  const proj = PROJECT_META[session.projectSlug] || PROJECT_META.all;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-2xl bg-slate-900 border-l border-slate-800 h-full overflow-y-auto shadow-2xl">
        <div className="sticky top-0 z-20 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-6 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${proj.badgeClass}`}
              >
                {proj.name}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                  session.status === 'active'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}
              >
                {session.status === 'active' ? 'Active' : 'Inactive'}
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono mt-1.5 truncate">
              Session: {session.sessionId}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onDeleted && (
              confirmDelete ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={async () => {
                      setDeleting(true);
                      setDeleteError('');
                      try {
                        const id = session._id || session.sessionId;
                        const res = await apiFetch(`/api/sessions/${encodeURIComponent(id)}`, {
                          method: 'DELETE',
                        });
                        onDeleted(res);
                        onClose();
                      } catch (err) {
                        setDeleteError(err.message || 'Failed to delete session');
                      } finally {
                        setDeleting(false);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer disabled:opacity-50"
                  >
                    {deleting ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-1.5 rounded-lg text-xs bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Session
                </button>
              )
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {deleteError && (
            <div className="rounded-lg bg-rose-500/15 border border-rose-500/35 px-3 py-2 text-xs text-rose-300">
              {deleteError}
            </div>
          )}
          {loading && (
            <p className="text-xs text-emerald-400">Refreshing full session telemetry...</p>
          )}

          {/* Network Information */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Globe className="h-4 w-4 text-sky-400" />
              <h3>Network Information</h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <InfoItem label="Masked IP" value={net.maskedIp} mono />
              <InfoItem label="IP Version" value={net.ipVersion} />
              <InfoItem label="ISP Name" value={net.isp} />
              <InfoItem label="Network Org" value={net.org} />
              <InfoItem label="ASN Number" value={net.asn} mono />
              <InfoItem label="ASN Organization" value={net.asnOrg} />
              <InfoItem label="Country" value={net.country} />
              <InfoItem label="State / Region" value={net.state} />
              <InfoItem label="Approximate City" value={net.city} />
              <InfoItem label="Time Zone" value={net.timezone} />
              <InfoItem
                label="VPN / Proxy"
                value={net.isVpnOrProxy ? 'Detected' : 'No'}
              />
              <InfoItem
                label="Hosting Provider"
                value={net.isHosting ? 'Detected' : 'No'}
              />
              <InfoItem
                label="Bot / Automated"
                value={net.isBot ? `Yes (${net.botReason || 'Matched'})` : 'No'}
              />
            </div>
          </section>

          {/* Device Information */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Laptop className="h-4 w-4 text-violet-400" />
              <h3>Device Information</h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <InfoItem
                label="Browser"
                value={`${safeText(dev.browserName)} ${safeText(dev.browserVersion, '')}`.trim()}
              />
              <InfoItem
                label="Operating System"
                value={`${safeText(dev.osName)} ${safeText(dev.osVersion, '')}`.trim()}
              />
              <InfoItem label="Device Category" value={dev.deviceCategory} />
              <InfoItem label="Screen Resolution" value={dev.screenResolution} mono />
              <InfoItem label="Viewport Size" value={dev.viewportSize} mono />
              <InfoItem label="Preferred Language" value={dev.language} />
              <InfoItem label="Connection Type" value={dev.connectionType} />
              <InfoItem
                label="Online Status"
                value={dev.isOnline === false ? 'Offline' : 'Online'}
              />
            </div>
          </section>

          {/* Activity Summary */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Activity className="h-4 w-4 text-emerald-400" />
              <h3>Visitor Activity Summary</h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <InfoItem label="Entry Page" value={session.entryPage} mono />
              <InfoItem label="Current Page" value={session.currentPage} mono />
              <InfoItem label="Previous Page" value={session.previousPage} mono />
              <InfoItem label="Exit Page" value={session.exitPage || 'Not observed'} mono />
              <InfoItem label="First Activity (IST)" value={formatIstDateTime(session.firstActivity)} />
              <InfoItem label="Last Activity (IST)" value={formatIstDateTime(session.lastActivity)} />
              <InfoItem label="Session Duration" value={formatDuration(session.durationSeconds)} />
              <InfoItem
                label="Engaged Time"
                value={formatDuration(session.engagedSeconds || 0)}
              />
              <InfoItem
                label="Max Scroll Depth"
                value={`${session.maxScrollPercent ?? 0}%`}
              />
              <InfoItem
                label="Engagement"
                value={
                  session.isEngaged || (session.engagedSeconds || 0) >= 10 || (session.pageViews || 0) >= 2
                    ? 'Engaged'
                    : 'Brief / Single Page'
                }
              />
              <InfoItem label="Total Page Views" value={String(session.pageViews ?? 0)} />
              <InfoItem label="Approved Clicks" value={String(session.clickCount ?? 0)} />
              <InfoItem label="Demo / Goal Events" value={String(session.demoEventCount ?? 0)} />
              <InfoItem label="Referrer Domain" value={session.referrerDomain || 'Direct'} />
              <InfoItem label="UTM Source" value={session.utmSource} />
              <InfoItem label="UTM Medium" value={session.utmMedium} />
              <InfoItem label="UTM Campaign" value={session.utmCampaign} />
              {session.utmTerm && session.utmTerm !== 'Unknown' && (
                <InfoItem label="UTM Term" value={session.utmTerm} />
              )}
              {session.utmContent && session.utmContent !== 'Unknown' && (
                <InfoItem label="UTM Content" value={session.utmContent} />
              )}
              <InfoItem
                label="Visitor Type"
                value={`${safeText(session.visitorType)} (Visit #${session.visitNumber || 1})`}
              />
              {session.sdkVersion && (
                <InfoItem label="Tracker SDK" value={`v${session.sdkVersion}`} mono />
              )}
            </div>
          </section>

          {/* Navigation History */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Navigation className="h-4 w-4 text-amber-400" />
              <h3>Session Navigation History</h3>
            </div>
            {Array.isArray(session.navigationHistory) && session.navigationHistory.length > 0 ? (
              <div className="space-y-2">
                {session.navigationHistory.map((nav, idx) => (
                  <div
                    key={`${nav.page}-${idx}`}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="inline-block uppercase text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 mr-2">
                        {nav.type}
                      </span>
                      <span className="font-mono text-sky-300 break-all">{nav.page}</span>
                      {nav.title && nav.title !== 'Unknown' && (
                        <p className="text-slate-400 text-[11px] mt-0.5 truncate">{nav.title}</p>
                      )}
                    </div>
                    <span className="text-slate-400 shrink-0 whitespace-nowrap">
                      {formatIstDateTime(nav.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No navigation entries recorded.</p>
            )}
          </section>

          {/* Recorded Events */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <MousePointerClick className="h-4 w-4 text-pink-400" />
              <h3>Recorded Interactions, Scroll &amp; Conversion Events</h3>
            </div>
            {events.filter((e) => e.eventType !== 'pageview').length > 0 ? (
              <div className="space-y-2">
                {events
                  .filter((e) => e.eventType !== 'pageview')
                  .map((ev) => {
                    const metaEntries =
                      ev.metadata && typeof ev.metadata === 'object'
                        ? Object.entries(ev.metadata)
                        : [];
                    return (
                      <div
                        key={ev._id}
                        className="flex items-start justify-between gap-3 px-3 py-2.5 rounded-lg bg-slate-950/70 border border-slate-800 text-xs"
                      >
                        <div className="min-w-0 space-y-1">
                          <div>
                            <span className="inline-block uppercase text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 mr-2">
                              {ev.eventType}
                            </span>
                            <span className="text-slate-100 font-medium">{ev.eventName}</span>
                            {ev.label && (
                              <span className="text-slate-400 ml-2">({ev.label})</span>
                            )}
                          </div>
                          <p className="text-slate-500 font-mono text-[11px]">{ev.page}</p>
                          {metaEntries.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {metaEntries.map(([k, v]) => (
                                <span
                                  key={k}
                                  className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 font-mono text-[10px] text-sky-300"
                                >
                                  {k}: {String(v)}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <span className="text-slate-400 shrink-0 whitespace-nowrap">
                          {formatIstDateTime(ev.timestamp)}
                        </span>
                      </div>
                    );
                  })}
              </div>
            ) : (
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-slate-600" />
                No interaction, scroll, or conversion events recorded for this session.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
