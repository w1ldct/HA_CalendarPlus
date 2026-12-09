import { ArrowRightLeft, Plus, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  COLOR_PALETTE,
  HA_NOTIFY_SERVICES,
  REMINDER_PRESETS,
  SEVERITY_META,
  SEVERITY_ORDER,
  createDefaultOutlookReminders,
  formatLeadTime,
  resolveMappedEvents,
} from '../lib/calendarEngine';
import type {
  CalendarEvent,
  CalendarMappingRule,
  EventReminder,
  PersonnelCalendar,
  SeverityLevel,
} from '../types/calendar';
import { SeverityTag } from './SeverityTag';

interface EventModalProps {
  event: CalendarEvent | null;
  defaultDateStr?: string;
  isMappedPreview?: boolean;
  appliedRuleName?: string | null;
  calendars: PersonnelCalendar[];
  rules: CalendarMappingRule[];
  onSave: (event: CalendarEvent) => void;
  onDelete: (eventId: string) => void;
  onClose: () => void;
}

function toDatetimeLocalInput(iso: string): string {
  return iso.slice(0, 16);
}

export function EventModal({
  event,
  defaultDateStr,
  isMappedPreview = false,
  appliedRuleName = null,
  calendars,
  rules,
  onSave,
  onDelete,
  onClose,
}: EventModalProps) {
  const isNew = !event;
  const fallbackCal = calendars[0];
  const initialDate = defaultDateStr || '2026-12-09';

  const [title, setTitle] = useState(event?.title ?? '');
  const [calendarId, setCalendarId] = useState(event?.calendarId ?? fallbackCal?.id ?? '');
  const [startIso, setStartIso] = useState(
    toDatetimeLocalInput(event?.startIso ?? `${initialDate}T13:00:00`),
  );
  const [endIso, setEndIso] = useState(
    toDatetimeLocalInput(event?.endIso ?? `${initialDate}T14:00:00`),
  );
  const [location, setLocation] = useState(event?.location ?? '');
  const [category, setCategory] = useState(event?.category ?? 'Operations');
  const [description, setDescription] = useState(event?.description ?? '');
  const [severity, setSeverity] = useState<SeverityLevel>(event?.severity ?? 'warning');
  const [colorHex, setColorHex] = useState(
    event?.colorHex ?? fallbackCal?.colorHex ?? COLOR_PALETTE[0].hex,
  );
  const [reminders, setReminders] = useState<EventReminder[]>(
    event?.reminders ?? createDefaultOutlookReminders(fallbackCal?.defaultNotifyService ?? HA_NOTIFY_SERVICES[0]),
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedCalendar = calendars.find((c) => c.id === calendarId);

  const handleAddReminder = () => {
    const newRem: EventReminder = {
      id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      minutesBefore: 15,
      severity: 'warning',
      notifyTarget: selectedCalendar?.defaultNotifyService || HA_NOTIFY_SERVICES[0],
      messageTemplate: '{{title}} starts in {{lead_time}}',
      snoozedUntil: null,
      dismissed: false,
    };
    setReminders((prev) => [...prev, newRem]);
  };

  const handleApplyOutlookPreset = () => {
    setReminders(
      createDefaultOutlookReminders(
        selectedCalendar?.defaultNotifyService || HA_NOTIFY_SERVICES[0],
      ),
    );
  };

  const handleUpdateReminder = (id: string, patch: Partial<EventReminder>) => {
    setReminders((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const handleRemoveReminder = (id: string) => {
    setReminders((prev) => prev.filter((r) => r.id !== id));
  };

  // Live preview of which mapping rules will mirror this event
  const matchedRules = useMemo(() => {
    const draftEvent: CalendarEvent = {
      id: event?.id ?? 'draft_preview',
      calendarId,
      title: title || 'Draft Event',
      description,
      location,
      startIso: startIso.length === 16 ? `${startIso}:00` : startIso,
      endIso: endIso.length === 16 ? `${endIso}:00` : endIso,
      allDay: false,
      colorHex,
      severity,
      category,
      reminders,
    };
    const resolved = resolveMappedEvents([draftEvent], calendars, rules);
    return resolved.filter((r) => r.isMapped);
  }, [event?.id, calendarId, title, description, location, startIso, endIso, colorHex, severity, category, reminders, calendars, rules]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Please provide an event title.');
      return;
    }
    const startMs = new Date(startIso).getTime();
    const endMs = new Date(endIso).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      setErrorMsg('End time must be after start time.');
      return;
    }

    onSave({
      id: event?.id ?? `ev_${Date.now()}`,
      calendarId,
      title: title.trim(),
      description: description.trim(),
      location: location.trim(),
      startIso: startIso.length === 16 ? `${startIso}:00` : startIso,
      endIso: endIso.length === 16 ? `${endIso}:00` : endIso,
      allDay: false,
      colorHex,
      severity,
      category: category.trim() || 'General',
      reminders,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 id="event-modal-title" className="text-lg font-semibold text-slate-900 dark:text-white">
              {isNew ? 'Create Calendar Event' : 'Edit Event & Outlook Reminders'}
            </h2>
            {isMappedPreview && (
              <p className="text-xs text-sky-700 dark:text-sky-300 mt-0.5">
                Editing source event · Mirrored via rule &ldquo;{appliedRuleName}&rdquo;
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event dialog"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {errorMsg && (
            <div
              role="alert"
              className="px-4 py-2.5 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-xs font-medium text-red-700 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          {/* Core Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label htmlFor="ev-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Event Title
              </label>
              <input
                id="ev-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="e.g., HVAC Inspection or On-Call Handover"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
            </div>

            <div>
              <label htmlFor="ev-calendar" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Personnel Calendar
              </label>
              <select
                id="ev-calendar"
                value={calendarId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setCalendarId(nextId);
                  const cal = calendars.find((c) => c.id === nextId);
                  if (cal && isNew) {
                    setColorHex(cal.colorHex);
                  }
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              >
                {calendars.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.displayName} ({c.ownerName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ev-location" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Location / Room
              </label>
              <input
                id="ev-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Utility Room or Oakridge Academy"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
            </div>

            <div>
              <label htmlFor="ev-start" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Start Date &amp; Time
              </label>
              <input
                id="ev-start"
                type="datetime-local"
                value={startIso}
                onChange={(e) => setStartIso(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
            </div>

            <div>
              <label htmlFor="ev-end" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                End Date &amp; Time
              </label>
              <input
                id="ev-end"
                type="datetime-local"
                value={endIso}
                onChange={(e) => setEndIso(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
            </div>

            <div>
              <label htmlFor="ev-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Category / Keyword Tag
              </label>
              <input
                id="ev-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="On-Call, Shift, Maintenance..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
            </div>

            <div>
              <label htmlFor="ev-severity" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Event Severity
              </label>
              <select
                id="ev-severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as SeverityLevel)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              >
                {SEVERITY_ORDER.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {SEVERITY_META[lvl].label} ({SEVERITY_META[lvl].haPriority})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Event Color Coding
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {COLOR_PALETTE.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setColorHex(opt.hex)}
                    aria-label={`Color ${opt.label}`}
                    aria-pressed={colorHex.toLowerCase() === opt.hex.toLowerCase()}
                    className={`inline-flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg border transition-colors ${
                      colorHex.toLowerCase() === opt.hex.toLowerCase()
                        ? 'border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-medium'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-[3px]" style={{ backgroundColor: opt.hex }} />
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="ev-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Notes / Description
              </label>
              <textarea
                id="ev-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Additional details sent in Home Assistant notifications..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
            </div>
          </div>

          {/* Multi-Tier Outlook Reminders Builder */}
          <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Outlook-Style Multi-Tier Reminders ({reminders.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Schedule multiple alerts before the event, each with changeable severity and HA notification target.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleApplyOutlookPreset}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  Apply 3-Tier Preset
                </button>
                <button
                  type="button"
                  onClick={handleAddReminder}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-700 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Reminder
                </button>
              </div>
            </div>

            {reminders.length === 0 ? (
              <div className="p-4 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400">
                No reminders configured for this event. Add one above to trigger Home Assistant notifications.
              </div>
            ) : (
              <div className="space-y-2.5">
                {reminders.map((rem, idx) => (
                  <div
                    key={rem.id}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                        <span>Tier {idx + 1}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatLeadTime(rem.minutesBefore)}</span>
                        <SeverityTag severity={rem.severity} compact />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveReminder(rem.id)}
                        aria-label={`Remove reminder tier ${idx + 1}`}
                        className="p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label
                          htmlFor={`rem-lead-${rem.id}`}
                          className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                        >
                          Trigger Lead Time
                        </label>
                        <select
                          id={`rem-lead-${rem.id}`}
                          value={rem.minutesBefore}
                          onChange={(e) =>
                            handleUpdateReminder(rem.id, { minutesBefore: Number(e.target.value) })
                          }
                          className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        >
                          {REMINDER_PRESETS.map((p) => (
                            <option key={p.minutes} value={p.minutes}>
                              {p.label}
                            </option>
                          ))}
                          {!REMINDER_PRESETS.some((p) => p.minutes === rem.minutesBefore) && (
                            <option value={rem.minutesBefore}>
                              Custom ({rem.minutesBefore} min before)
                            </option>
                          )}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor={`rem-sev-${rem.id}`}
                          className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                        >
                          Severity
                        </label>
                        <select
                          id={`rem-sev-${rem.id}`}
                          value={rem.severity}
                          onChange={(e) =>
                            handleUpdateReminder(rem.id, { severity: e.target.value as SeverityLevel })
                          }
                          className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        >
                          {SEVERITY_ORDER.map((lvl) => (
                            <option key={lvl} value={lvl}>
                              {SEVERITY_META[lvl].label} ({SEVERITY_META[lvl].haPriority})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor={`rem-target-${rem.id}`}
                          className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                        >
                          Notify Service
                        </label>
                        <select
                          id={`rem-target-${rem.id}`}
                          value={rem.notifyTarget}
                          onChange={(e) =>
                            handleUpdateReminder(rem.id, { notifyTarget: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        >
                          {HA_NOTIFY_SERVICES.map((svc) => (
                            <option key={svc} value={svc}>
                              {svc}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor={`rem-msg-${rem.id}`}
                        className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                      >
                        Notification Message Template
                      </label>
                      <input
                        id={`rem-msg-${rem.id}`}
                        type="text"
                        value={rem.messageTemplate}
                        onChange={(e) =>
                          handleUpdateReminder(rem.id, { messageTemplate: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Cross-Calendar Mapping Preview */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
              <ArrowRightLeft className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Personnel Mapping Preview</span>
            </div>
            {matchedRules.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No active mapping rules mirror this event to other personnel calendars.
              </p>
            ) : (
              <div className="space-y-1.5">
                {matchedRules.map((mapped) => {
                  const targetCal = calendars.find((c) => c.id === mapped.calendarId);
                  return (
                    <div
                      key={mapped.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-[3px]"
                          style={{ backgroundColor: mapped.colorHex }}
                        />
                        <span className="font-medium text-slate-900 dark:text-white">
                          {mapped.title}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          → {targetCal?.displayName}
                        </span>
                      </div>
                      <SeverityTag severity={mapped.severity} compact />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-3">
          <div>
            {!isNew && event && (
              <button
                type="button"
                onClick={() => onDelete(event.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Event
              </button>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors"
            >
              {isNew ? 'Save Event' : 'Update Event'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
