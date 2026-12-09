import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  COLOR_PALETTE,
  HA_NOTIFY_SERVICES,
  SEVERITY_META,
  SEVERITY_ORDER,
} from '../lib/calendarEngine';
import type {
  CalendarMappingRule,
  ConflictPolicy,
  MappingSyncMode,
  PersonnelCalendar,
  ResolvedCalendarEvent,
  SeverityLevel,
} from '../types/calendar';
import { SeverityTag } from './SeverityTag';

interface MappingManagerProps {
  calendars: PersonnelCalendar[];
  rules: CalendarMappingRule[];
  resolvedEvents: ResolvedCalendarEvent[];
  onAddCalendar: (cal: PersonnelCalendar) => void;
  onDeleteCalendar: (calendarId: string) => void;
  onAddRule: (rule: CalendarMappingRule) => void;
  onToggleRule: (ruleId: string) => void;
  onDeleteRule: (ruleId: string) => void;
}

const SYNC_MODE_LABELS: Record<MappingSyncMode, string> = {
  copy_full: 'Full Event Copy',
  prefix_owner: 'Prefix Owner Name',
  mirror_busy: 'Busy Block Only',
};

const CONFLICT_POLICY_LABELS: Record<ConflictPolicy, string> = {
  flag_overlap: 'Flag Overlaps',
  allow: 'Allow Overlap',
  skip_if_busy: 'Skip if Busy',
};

export function MappingManager({
  calendars,
  rules,
  resolvedEvents,
  onAddCalendar,
  onDeleteCalendar,
  onAddRule,
  onToggleRule,
  onDeleteRule,
}: MappingManagerProps) {
  // New Personnel Calendar form state
  const [showCalForm, setShowCalForm] = useState(false);
  const [calName, setCalName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [entityId, setEntityId] = useState('');
  const [role, setRole] = useState('Operations');
  const [calColor, setCalColor] = useState(COLOR_PALETTE[4].hex);
  const [calNotify, setCalNotify] = useState(HA_NOTIFY_SERVICES[1]);
  const [calError, setCalError] = useState<string | null>(null);

  // New Mapping Rule form state
  const [ruleName, setRuleName] = useState('');
  const [sourceId, setSourceId] = useState(calendars[0]?.id ?? '');
  const [targetId, setTargetId] = useState(calendars[2]?.id ?? calendars[1]?.id ?? '');
  const [syncMode, setSyncMode] = useState<MappingSyncMode>('prefix_owner');
  const [conflictPolicy, setConflictPolicy] = useState<ConflictPolicy>('flag_overlap');
  const [keywordFilter, setKeywordFilter] = useState('');
  const [colorOverride, setColorOverride] = useState<string>('');
  const [severityFloor, setSeverityFloor] = useState<string>('');
  const [ruleError, setRuleError] = useState<string | null>(null);

  const handleCreateCalendar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!calName.trim() || !ownerName.trim() || !entityId.trim()) {
      setCalError('Display name, owner name, and Home Assistant entity ID are required.');
      return;
    }
    const cleanEntity = entityId.trim().startsWith('calendar.')
      ? entityId.trim()
      : `calendar.${entityId.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_')}`;

    onAddCalendar({
      id: `cal_${Date.now()}`,
      entityId: cleanEntity,
      ownerName: ownerName.trim(),
      role: role.trim() || 'Personnel',
      displayName: calName.trim(),
      colorHex: calColor,
      defaultNotifyService: calNotify,
      visible: true,
    });
    setCalName('');
    setOwnerName('');
    setEntityId('');
    setCalError(null);
    setShowCalForm(false);
  };

  const handleCreateRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim()) {
      setRuleError('Please give this mapping rule a descriptive name.');
      return;
    }
    if (!sourceId || !targetId || sourceId === targetId) {
      setRuleError('Source and target personnel calendars must be different.');
      return;
    }

    onAddRule({
      id: `rule_${Date.now()}`,
      name: ruleName.trim(),
      sourceCalendarId: sourceId,
      targetCalendarId: targetId,
      enabled: true,
      syncMode,
      conflictPolicy,
      keywordFilter: keywordFilter.trim(),
      colorOverrideHex: colorOverride || null,
      severityFloor: (severityFloor as SeverityLevel) || null,
    });
    setRuleName('');
    setKeywordFilter('');
    setRuleError(null);
  };

  return (
    <div className="space-y-8">
      {/* Section 1: Personnel Calendars */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Personnel Calendars
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Map existing Home Assistant <code className="font-mono text-xs">calendar.*</code> entities to owners, colors, and default notification targets.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCalForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-700 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {showCalForm ? 'Close Form' : 'Add Personnel Calendar'}
          </button>
        </div>

        {showCalForm && (
          <form
            onSubmit={handleCreateCalendar}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
          >
            {calError && (
              <div role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {calError}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="cal-display" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Display Name
                </label>
                <input
                  id="cal-display"
                  type="text"
                  value={calName}
                  onChange={(e) => setCalName(e.target.value)}
                  placeholder="e.g., Sam Field Roster"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="cal-owner" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Owner / Personnel Name
                </label>
                <input
                  id="cal-owner"
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="e.g., Samira Patel"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="cal-entity" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Home Assistant Entity ID
                </label>
                <input
                  id="cal-entity"
                  type="text"
                  value={entityId}
                  onChange={(e) => setEntityId(e.target.value)}
                  placeholder="calendar.sam_field"
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="cal-role" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Role / Group
                </label>
                <input
                  id="cal-role"
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="cal-notify" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Default Notify Service
                </label>
                <select
                  id="cal-notify"
                  value={calNotify}
                  onChange={(e) => setCalNotify(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  {HA_NOTIFY_SERVICES.map((svc) => (
                    <option key={svc} value={svc}>
                      {svc}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="cal-color" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Calendar Color Code
                </label>
                <select
                  id="cal-color"
                  value={calColor}
                  onChange={(e) => setCalColor(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  {COLOR_PALETTE.map((c) => (
                    <option key={c.id} value={c.hex}>
                      {c.label} ({c.hex})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCalForm(false)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors"
              >
                Save Calendar
              </button>
            </div>
          </form>
        )}

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Personnel Calendar</th>
                  <th className="py-3 px-4">HA Entity ID</th>
                  <th className="py-3 px-4">Default Notify Target</th>
                  <th className="py-3 px-4 text-right">Native / Mapped</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {calendars.map((cal) => {
                  const nativeCnt = resolvedEvents.filter(
                    (e) => e.calendarId === cal.id && !e.isMapped,
                  ).length;
                  const mappedCnt = resolvedEvents.filter(
                    (e) => e.calendarId === cal.id && e.isMapped,
                  ).length;

                  return (
                    <tr key={cal.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-3 h-3 rounded-[3px] shrink-0"
                            style={{ backgroundColor: cal.colorHex }}
                            aria-hidden="true"
                          />
                          <div>
                            <div className="font-medium text-slate-900 dark:text-white">
                              {cal.displayName}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {cal.ownerName} · {cal.role}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                        {cal.entityId}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                        {cal.defaultNotifyService}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {nativeCnt} native · {mappedCnt} mapped
                      </td>
                      <td className="py-3 px-4 text-right">
                        {calendars.length > 2 && (
                          <button
                            type="button"
                            onClick={() => onDeleteCalendar(cal.id)}
                            aria-label={`Remove ${cal.displayName}`}
                            className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section 2: Cross-Calendar Mapping Rules */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Cross-Calendar Event Mapping Rules
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Automatically project events between personnel calendars with keyword filters, privacy masking, overlap policies, and severity escalation.
          </p>
        </div>

        {/* Rule List */}
        <div className="space-y-3">
          {rules.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No mapping rules defined yet. Create one below to bridge personnel calendars.
            </div>
          ) : (
            rules.map((rule) => {
              const src = calendars.find((c) => c.id === rule.sourceCalendarId);
              const tgt = calendars.find((c) => c.id === rule.targetCalendarId);
              const matchCount = resolvedEvents.filter((e) => e.appliedRuleId === rule.id).length;

              return (
                <div
                  key={rule.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {rule.name}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        · {rule.enabled ? `${matchCount} mapped events` : 'Paused'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <span
                          className="w-2.5 h-2.5 rounded-[3px]"
                          style={{ backgroundColor: src?.colorHex }}
                        />
                        {src?.displayName || rule.sourceCalendarId}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <span
                          className="w-2.5 h-2.5 rounded-[3px]"
                          style={{ backgroundColor: rule.colorOverrideHex || tgt?.colorHex }}
                        />
                        {tgt?.displayName || rule.targetCalendarId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{SYNC_MODE_LABELS[rule.syncMode]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{CONFLICT_POLICY_LABELS[rule.conflictPolicy]}</span>
                      {rule.keywordFilter && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            Match: {rule.keywordFilter}
                          </span>
                        </>
                      )}
                      {rule.severityFloor && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            Min severity: <SeverityTag severity={rule.severityFloor} compact />
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleRule(rule.id)}
                      aria-pressed={rule.enabled}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        rule.enabled
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {rule.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRule(rule.id)}
                      aria-label={`Delete rule ${rule.name}`}
                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Create New Rule Form */}
        <form
          onSubmit={handleCreateRule}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Create Mapping Rule
          </h3>

          {ruleError && (
            <div role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
              {ruleError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-3">
              <label htmlFor="rule-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Rule Name
              </label>
              <input
                id="rule-name"
                type="text"
                value={ruleName}
                onChange={(e) => {
                  setRuleName(e.target.value);
                  setRuleError(null);
                }}
                placeholder="e.g., Mirror Medical Shifts to Household Shared"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="rule-source" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Source Calendar
              </label>
              <select
                id="rule-source"
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                {calendars.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.displayName} ({c.ownerName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="rule-target" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Target Calendar
              </label>
              <select
                id="rule-target"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                {calendars.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.displayName} ({c.ownerName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="rule-sync-mode" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Sync / Projection Mode
              </label>
              <select
                id="rule-sync-mode"
                value={syncMode}
                onChange={(e) => setSyncMode(e.target.value as MappingSyncMode)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                <option value="prefix_owner">Prefix Owner Name ([Owner] Title)</option>
                <option value="copy_full">Full Event Copy</option>
                <option value="mirror_busy">Busy Block Only (Privacy Mask)</option>
              </select>
            </div>

            <div>
              <label htmlFor="rule-keywords" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Keyword Filter (optional, comma-separated)
              </label>
              <input
                id="rule-keywords"
                type="text"
                value={keywordFilter}
                onChange={(e) => setKeywordFilter(e.target.value)}
                placeholder="Leave blank to map all events"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="rule-conflict" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Conflict Policy
              </label>
              <select
                id="rule-conflict"
                value={conflictPolicy}
                onChange={(e) => setConflictPolicy(e.target.value as ConflictPolicy)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                <option value="flag_overlap">Flag Overlaps Visually</option>
                <option value="skip_if_busy">Skip Mapping if Target Busy</option>
                <option value="allow">Allow Overlap Silently</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="rule-sev-floor" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Severity Floor
                </label>
                <select
                  id="rule-sev-floor"
                  value={severityFloor}
                  onChange={(e) => setSeverityFloor(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  <option value="">Inherit</option>
                  {SEVERITY_ORDER.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {SEVERITY_META[lvl].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="rule-color" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Color Override
                </label>
                <select
                  id="rule-color"
                  value={colorOverride}
                  onChange={(e) => setColorOverride(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  <option value="">Inherit</option>
                  {COLOR_PALETTE.map((c) => (
                    <option key={c.id} value={c.hex}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Mapping Rule
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
