import { useState } from 'react';
import { Check, Code2, Copy, ExternalLink, X } from 'lucide-react';
import { API_BASE_URL } from '../api/client';
import { PROJECTS_LIST } from '../utils/formatters';

export default function EmbedScriptsModal({ open, onClose }) {
  const [copiedSlug, setCopiedSlug] = useState('');

  if (!open) return null;

  const buildTag = (slug) =>
    `<script src="${API_BASE_URL}/tracker.js" data-project="${slug}" defer></script>`;

  const handleCopy = async (slug) => {
    try {
      await navigator.clipboard.writeText(buildTag(slug));
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug((curr) => (curr === slug ? '' : curr)), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <Code2 className="h-4 w-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Tracker Embed Scripts</h2>
              <p className="text-[11px] text-slate-400">
                Paste inside &lt;head&gt; of each project&apos;s index.html
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 overflow-y-auto">
          <div className="rounded-xl bg-slate-950/80 border border-slate-800 px-3.5 py-2.5 text-[11px] text-slate-300 leading-relaxed">
            Optional v2 attributes:{' '}
            <code className="text-emerald-300">data-auto-click=&quot;true&quot;</code> (track all buttons),{' '}
            <code className="text-emerald-300">data-consent=&quot;required&quot;</code>,{' '}
            <code className="text-emerald-300">data-debug=&quot;true&quot;</code>.
          </div>
          {PROJECTS_LIST.map((project) => {
            const tag = buildTag(project.slug);
            const isCopied = copiedSlug === project.slug;
            return (
              <div
                key={project.slug}
                className="rounded-xl bg-slate-950/75 border border-slate-800 p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${project.badgeClass}`}
                    >
                      {project.name}
                    </span>
                    <a
                      href={project.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-sky-300 truncate"
                    >
                      <span className="truncate">{project.url}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopy(project.slug)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy tag</span>
                      </>
                    )}
                  </button>
                </div>

                <pre className="text-[11px] font-mono text-sky-300 bg-slate-900/90 border border-slate-800/80 rounded-lg px-3 py-2 overflow-x-auto">
                  {tag}
                </pre>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
