import {
  BellOff,
  Clock,
  FastForward,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  SEVERITY_META,
  SEVERITY_ORDER,
  formatLeadTime,
  formatMinutesDelta,
  renderReminderMessage,
} from '../lib/calendarEngine';
import type {
  CalendarEvent,
  ReminderQueueStatus,
  SeverityLevel,
  TriggeredReminder,
} from '../types/calendar';
import { SeverityTag } from './SeverityTag';

interface ReminderSimulatorProps {
  queue: TriggeredReminder[];
  simulatedNowIso: string;
  onShiftTimeMinutes: (deltaMinutes: number) => void;
  onJumpToIso: (iso: string) => void;
  onResetClock: () => void;
  onDismiss: (eventId: string, reminderId: string) => void;
  onRestore: (eventId: string, reminderId: string) => void;
  onSnooze: (eventId: string, reminderId: string, minutes: number) => void;
  onChangeSeverity: (eventId: string, reminderId: string, severity: SeverityLevel) => void;
  onOpenEvent: (event: CalendarEvent) => void;
}

export function ReminderSimulator({
  queue,
  simulatedNowIso,
  onShiftTimeMinutes,
  onJumpToIso,
  onResetClock,
  onDismiss,
  onRestore,
  onSnooze,
  onChangeSeverity,
  onOpenEvent,
}: ReminderSimulatorProps) {
  const [statusFilter, setStatusFilter] = useState<ReminderQueueStatus | 'all'>('all');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const dueCount = queue.filter((q) => q.status === 'due').length;
  const snoozedCount = queue.filter((q) => q.status === 'snoozed').length;
  const upcomingCount = queue.filter((q) => q.status === 'upcoming').length;
  const dismissedCount = queue.filter((q) => q.status === 'dismissed').length;

  const filteredQueue = useMemo(() => {
    if (statusFilter === 'all') return queue;
    return queue.filter((q) => q.status === statusFilter);
  }, [queue, statusFilter]);

  const nextUpcoming = useMemo(
    () =>
      queue
        .filter((q) => q.status === 'upcoming' || q.status === 'snoozed')
        .sort(
          (a, b) =>
            new Date(a.effectiveTriggerIso).getTime() - new Date(b.effectiveTriggerIso).getTime(),
        )[0],
    [queue],
  );

  const activeItem =
    queue.find((q) => q.key === selectedKey) ?? filteredQueue[0] ?? queue[0] ?? null;

  const simDate = new Date(simulatedNowIso);

  return (
    <div className="space-y-6">
      {/* Simulated Clock & Time-Travel Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Simulated Home Assistant Clock</span>
          </div>
          <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {simDate.toLocaleDateString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}{' '}
            ·{' '}
            {simDate.toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            })}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Advance simulated time to test multi-tier Outlook reminders firing sequentially before events.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onShiftTimeMinutes(-60)}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors font-mono tabular-nums"
          >
            -1h
          </button>
          <button
            type="button"
            onClick={onResetClock}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={() => onShiftTimeMinutes(15)}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors font-mono tabular-nums"
          >
            +15m
          </button>
          <button
            type="button"
            onClick={() => onShiftTimeMinutes(60)}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors font-mono tabular-nums"
          >
            +1h
          </button>
          <button
            type="button"
            onClick={() => onShiftTimeMinutes(1440)}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors font-mono tabular-nums"
          >
            +1d
          </button>
          {nextUpcoming && (
            <button
              type="button"
              onClick={() => onJumpToIso(nextUpcoming.effectiveTriggerIso)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors whitespace-nowrap"
            >
              <FastForward className="w-3.5 h-3.5" />
              Jump to Next ({formatLeadTime(nextUpcoming.reminder.minutesBefore)})
            </button>
          )}
        </div>
      </div>

      {/* Filter Segmented Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          {(
            [
              { id: 'all', label: `All (${queue.length})` },
              { id: 'due', label: `Due Now (${dueCount})` },
              { id: 'snoozed', label: `Snoozed (${snoozedCount})` },
              { id: 'upcoming', label: `Upcoming (${upcomingCount})` },
              { id: 'dismissed', label: `Dismissed (${dismissedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors tabular-nums whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-slate-900 dark:bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400">
          Changeable severity updates HA notification routing and sort priority immediately.
        </div>
      </div>

      {/* Two-Column Reminder Queue + HA Notification Payload Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-3">
          {filteredQueue.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
              <BellOff className="w-6 h-6 text-slate-400 mx-auto" />
              <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No reminders in this state
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Use the simulated clock controls above to step forward in time, or add reminders to any event.
              </p>
            </div>
          ) : (
            filteredQueue.map((item) => {
              const isSelected = activeItem?.key === item.key;
              const renderedMsg = renderReminderMessage(
                item.reminder.messageTemplate,
                item.event,
                item.reminder,
                item.calendar,
              );

              return (
                <div
                  key={item.key}
                  className={`bg-white dark:bg-slate-900 border rounded-xl p-4 space-y-3 transition-colors ${
                    isSelected
                      ? 'border-sky-500 dark:border-sky-500'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedKey(item.key)}
                      className="text-left space-y-1 flex-1 min-w-0"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                          style={{ backgroundColor: item.event.colorHex }}
                          aria-hidden="true"
                        />
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {item.event.title}
                        </span>
                        <SeverityTag severity={item.reminder.severity} compact />
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {item.calendar.displayName} · {formatLeadTime(item.reminder.minutesBefore)} · Event starts{' '}
                        <span className="font-mono tabular-nums">
                          {formatMinutesDelta(item.minutesUntilEvent)}
                        </span>
                      </div>
                    </button>

                    <div className="text-xs font-medium capitalize text-slate-600 dark:text-slate-300 shrink-0">
                      {item.status === 'due' ? (
                        <span className="text-red-600 dark:text-red-400 font-semibold">Due Now</span>
                      ) : (
                        item.status
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 rounded-lg px-3 py-2">
                    {renderedMsg}
                  </p>

                  {/* Controls: Change Severity, Snooze, Dismiss, Edit Event */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor={`sim-sev-${item.key}`}
                        className="text-[11px] font-medium text-slate-500 dark:text-slate-400"
                      >
                        Severity:
                      </label>
                      <select
                        id={`sim-sev-${item.key}`}
                        value={item.reminder.severity}
                        onChange={(e) =>
                          onChangeSeverity(
                            item.event.id,
                            item.reminder.id,
                            e.target.value as SeverityLevel,
                          )
                        }
                        className="px-2 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      >
                        {SEVERITY_ORDER.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {SEVERITY_META[lvl].label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.status !== 'dismissed' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onSnooze(item.event.id, item.reminder.id, 15)}
                            className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            Snooze 15m
                          </button>
                          <button
                            type="button"
                            onClick={() => onSnooze(item.event.id, item.reminder.id, 60)}
                            className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            Snooze 1h
                          </button>
                          <button
                            type="button"
                            onClick={() => onDismiss(item.event.id, item.reminder.id)}
                            className="px-2.5 py-1 text-xs font-medium rounded-md bg-slate-900 dark:bg-slate-700 text-white hover:bg-slate-800 dark:hover:bg-slate-600 transition-colors"
                          >
                            Dismiss
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onRestore(item.event.id, item.reminder.id)}
                          className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          Restore
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenEvent(item.event)}
                        className="px-2.5 py-1 text-xs font-medium rounded-md text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors"
                      >
                        Edit Event
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Column: Live Home Assistant Notification Payload Preview */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 lg:sticky lg:top-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Home Assistant Service Call Preview
              </h3>
            </div>
            {activeItem && <SeverityTag severity={activeItem.reminder.severity} compact />}
          </div>

          {!activeItem ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select a reminder from the queue to inspect the exact Home Assistant notification payload.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <div>
                  Target Service:{' '}
                  <span className="font-mono text-slate-900 dark:text-white">
                    {activeItem.reminder.notifyTarget}
                  </span>
                </div>
                <div>
                  HA Interruption Level:{' '}
                  <span className="font-mono text-slate-900 dark:text-white">
                    {SEVERITY_META[activeItem.reminder.severity].haPriority}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span>Color Code:</span>
                  <span
                    className="w-3 h-3 rounded-[3px] inline-block"
                    style={{ backgroundColor: activeItem.event.colorHex }}
                  />
                  <span className="font-mono text-slate-900 dark:text-white">
                    {activeItem.event.colorHex}
                  </span>
                </div>
              </div>

              <pre className="p-3.5 rounded-lg bg-slate-950 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
{JSON.stringify(
  {
    service: activeItem.reminder.notifyTarget,
    data: {
      title: `${SEVERITY_META[activeItem.reminder.severity].label.toUpperCase()} · ${activeItem.event.title}`,
      message: renderReminderMessage(
        activeItem.reminder.messageTemplate,
        activeItem.event,
        activeItem.reminder,
        activeItem.calendar,
      ),
      data: {
        color: activeItem.event.colorHex,
        channel: `calendar_plus_${activeItem.reminder.severity}`,
        push: {
          'interruption-level': SEVERITY_META[activeItem.reminder.severity].haPriority,
        },
        actions: [
          { action: 'CALPLUS_SNOOZE_15M', title: 'Snooze 15m' },
          { action: 'CALPLUS_DISMISS', title: 'Dismiss' },
        ],
      },
    },
  },
  null,
  2,
)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
