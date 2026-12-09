import { Check, Copy, Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { buildExportArtifacts } from '../lib/haExporter';
import type {
  CalendarEvent,
  CalendarMappingRule,
  PersonnelCalendar,
} from '../types/calendar';

interface HaExporterViewProps {
  calendars: PersonnelCalendar[];
  rules: CalendarMappingRule[];
  events: CalendarEvent[];
}

export function HaExporterView({ calendars, rules, events }: HaExporterViewProps) {
  const artifacts = useMemo(
    () => buildExportArtifacts(calendars, rules, events),
    [calendars, rules, events],
  );
  const [activeId, setActiveId] = useState(artifacts[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeArtifact = artifacts.find((a) => a.id === activeId) ?? artifacts[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeArtifact.content);
      setCopiedId(activeArtifact.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard fallback ignored in restricted frames
    }
  };

  const handleDownload = () => {
    const blob = new Blob([activeArtifact.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeArtifact.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Export to Home Assistant
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Generated directly from your {calendars.length} personnel calendars and {rules.filter((r) => r.enabled).length} active mapping rules.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {copiedId === activeArtifact.id ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Code
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download {activeArtifact.filename}
          </button>
        </div>
      </div>

      {/* Artifact Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        {artifacts.map((art) => (
          <button
            key={art.id}
            type="button"
            onClick={() => setActiveId(art.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              activeArtifact.id === art.id
                ? 'bg-slate-900 dark:bg-sky-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {art.filename}
          </button>
        ))}
      </div>

      {/* Active Artifact Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-slate-50/70 dark:bg-slate-950/60">
          <div>
            <div className="text-xs font-mono font-medium text-slate-900 dark:text-white">
              {activeArtifact.installPath}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {activeArtifact.description}
            </div>
          </div>
          <span className="text-xs font-mono text-slate-400 dark:text-slate-500 uppercase">
            {activeArtifact.language}
          </span>
        </div>

        <pre className="p-5 bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed max-h-[540px]">
          {activeArtifact.content}
        </pre>
      </div>

      {/* Installation Steps */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          Home Assistant Deployment Steps
        </h3>
        <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <li>
            Copy <code className="font-mono text-slate-900 dark:text-white">calendar-plus-card.js</code> into{' '}
            <code className="font-mono text-slate-900 dark:text-white">/config/www/</code> and register it under Settings → Dashboards → Resources as a JavaScript Module (<code className="font-mono">/local/calendar-plus-card.js</code>).
          </li>
          <li>
            Place <code className="font-mono text-slate-900 dark:text-white">coordinator.py</code> inside{' '}
            <code className="font-mono text-slate-900 dark:text-white">/config/custom_components/calendar_plus/</code> to run personnel mapping and emit{' '}
            <code className="font-mono text-slate-900 dark:text-white">calendar_plus_reminder</code> events.
          </li>
          <li>
            Add the generated <code className="font-mono text-slate-900 dark:text-white">automations.yaml</code> router so severity levels (<code className="font-mono">info</code>, <code className="font-mono">warning</code>, <code className="font-mono">high</code>, <code className="font-mono">critical</code>) dispatch to matching channels with Snooze/Dismiss actions.
          </li>
          <li>
            Paste <code className="font-mono text-slate-900 dark:text-white">lovelace_card.yaml</code> into any dashboard view to display your color-coded personnel calendar.
          </li>
        </ol>
      </div>
    </div>
  );
}
