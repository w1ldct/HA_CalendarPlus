import {
  AlertTriangle,
  ArrowRightLeft,
  BellRing,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { SEVERITY_META, SEVERITY_ORDER } from '../lib/calendarEngine';
import type {
  CalendarViewMode,
  PersonnelCalendar,
  ResolvedCalendarEvent,
  SeverityLevel,
} from '../types/calendar';
import { SeverityTag } from './SeverityTag';

interface CalendarBoardProps {
  calendars: PersonnelCalendar[];
  events: ResolvedCalendarEvent[];
  simulatedNowIso: string;
  onToggleCalendarVisibility: (calendarId: string) => void;
  onSelectEvent: (event: ResolvedCalendarEvent) => void;
  onCreateEventForDate: (dateStr: string) => void;
}

function toDateKey(iso: string): string {
  return iso.slice(0, 10);
}

function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

function getMonthGridDays(year: number, monthIndex: number): Date[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  // Start week on Monday
  const dayOfWeek = (firstOfMonth.getDay() + 6) % 7;
  const startDate = new Date(year, monthIndex, 1 - dayOfWeek);
  const days: Date[] = [];
  for (let i = 0; i < 42; i++) {
    days.push(new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i));
  }
  return days;
}

function getWeekDays(anchorDate: Date): Date[] {
  const dayOfWeek = (anchorDate.getDay() + 6) % 7;
  const monday = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate() - dayOfWeek);
  return Array.from({ length: 7 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
}

function formatDateKeyLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function CalendarBoard({
  calendars,
  events,
  simulatedNowIso,
  onToggleCalendarVisibility,
  onSelectEvent,
  onCreateEventForDate,
}: CalendarBoardProps) {
  const [viewMode, setViewMode] = useState<CalendarViewMode>('week');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date(simulatedNowIso));
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<SeverityLevel | 'all'>('all');
  const [showMapped, setShowMapped] = useState(true);

  const calendarMap = useMemo(() => new Map(calendars.map((c) => [c.id, c])), [calendars]);
  const visibleCalendarIds = useMemo(
    () => new Set(calendars.filter((c) => c.visible).map((c) => c.id)),
    [calendars],
  );

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (!visibleCalendarIds.has(ev.calendarId)) return false;
      if (!showMapped && ev.isMapped) return false;
      if (severityFilter !== 'all' && ev.severity !== severityFilter) return false;
      if (q) {
        const hay = `${ev.title} ${ev.location} ${ev.category} ${ev.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, visibleCalendarIds, showMapped, severityFilter, searchQuery]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, ResolvedCalendarEvent[]>();
    for (const ev of filteredEvents) {
      const key = toDateKey(ev.startIso);
      const list = map.get(key) || [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [filteredEvents]);

  const todayKey = toDateKey(simulatedNowIso);

  const navigatePeriod = (dir: -1 | 1) => {
    setAnchorDate((prev) => {
      if (viewMode === 'month') {
        return new Date(prev.getFullYear(), prev.getMonth() + dir, 1);
      }
      return new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + dir * 7);
    });
  };

  const monthDays = useMemo(
    () => getMonthGridDays(anchorDate.getFullYear(), anchorDate.getMonth()),
    [anchorDate],
  );
  const weekDays = useMemo(() => getWeekDays(anchorDate), [anchorDate]);

  const periodLabel = useMemo(() => {
    if (viewMode === 'month') {
      return anchorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }
    if (viewMode === 'week') {
      const start = weekDays[0];
      const end = weekDays[6];
      const sameMonth = start.getMonth() === end.getMonth();
      if (sameMonth) {
        return `${start.toLocaleDateString('en-US', { month: 'short' })} ${start.getDate()}–${end.getDate()}, ${end.getFullYear()}`;
      }
      return `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
    return 'All Upcoming & Mapped Events';
  }, [viewMode, anchorDate, weekDays]);

  const mappedCount = filteredEvents.filter((e) => e.isMapped).length;
  const conflictCount = filteredEvents.filter((e) => e.hasConflict).length;

  return (
    <div className="space-y-5">
      {/* Control Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Date nav + View switcher */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-0.5">
              {(['month', 'week', 'agenda'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                    viewMode === mode
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            {viewMode !== 'agenda' && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => navigatePeriod(-1)}
                  aria-label="Previous period"
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setAnchorDate(new Date(simulatedNowIso))}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => navigatePeriod(1)}
                  aria-label="Next period"
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <h2 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
              {periodLabel}
            </h2>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search events or locations..."
                aria-label="Search calendar events"
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40 w-52"
              />
            </div>

            <label className="sr-only" htmlFor="severity-filter">
              Filter by severity
            </label>
            <select
              id="severity-filter"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as SeverityLevel | 'all')}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            >
              <option value="all">All Severities</option>
              {SEVERITY_ORDER.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {SEVERITY_META[lvl].label} Severity
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowMapped((v) => !v)}
              aria-pressed={showMapped}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                showMapped
                  ? 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
              }`}
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>{showMapped ? 'Mapped Events On' : 'Mapped Events Off'}</span>
            </button>
          </div>
        </div>

        {/* Personnel Calendars Filter Row + Quiet Summary Metadata */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Personnel calendars filter">
            {calendars.map((cal) => (
              <button
                key={cal.id}
                type="button"
                onClick={() => onToggleCalendarVisibility(cal.id)}
                aria-pressed={cal.visible}
                className={`inline-flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  cal.visible
                    ? 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-400 dark:text-slate-500'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                  style={{ backgroundColor: cal.colorHex, opacity: cal.visible ? 1 : 0.35 }}
                  aria-hidden="true"
                />
                <span>{cal.displayName}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
            <span>{filteredEvents.length} events shown</span>
            <span aria-hidden="true">·</span>
            <span>{mappedCount} mapped</span>
            <span aria-hidden="true">·</span>
            <span className={conflictCount > 0 ? 'text-amber-700 dark:text-amber-400 font-medium' : ''}>
              {conflictCount} {conflictCount === 1 ? 'overlap' : 'overlaps'}
            </span>
          </div>
        </div>
      </div>

      {/* Calendar Surface */}
      {viewMode === 'month' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div
                key={d}
                className="px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400 text-center border-r last:border-r-0 border-slate-200 dark:border-slate-800"
              >
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 dark:divide-slate-800">
            {monthDays.map((dayDate) => {
              const key = formatDateKeyLocal(dayDate);
              const isCurrentMonth = dayDate.getMonth() === anchorDate.getMonth();
              const isToday = key === todayKey;
              const dayEvents = eventsByDay.get(key) || [];

              return (
                <div
                  key={key}
                  className={`min-h-[126px] p-2 flex flex-col gap-1.5 ${
                    isCurrentMonth
                      ? 'bg-white dark:bg-slate-900'
                      : 'bg-slate-50/70 dark:bg-slate-950/50 text-slate-400 dark:text-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-medium tabular-nums px-1.5 py-0.5 rounded ${
                        isToday
                          ? 'bg-sky-600 text-white'
                          : isCurrentMonth
                            ? 'text-slate-700 dark:text-slate-300'
                            : 'text-slate-400 dark:text-slate-600'
                      }`}
                    >
                      {dayDate.getDate()}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCreateEventForDate(key)}
                      aria-label={`Add event on ${key}`}
                      className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    {dayEvents.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => onSelectEvent(ev)}
                        className="w-full text-left px-2 py-1 rounded border border-slate-200 dark:border-slate-700/80 bg-slate-50/90 dark:bg-slate-800/70 hover:border-sky-400 dark:hover:border-sky-600 transition-colors flex items-center gap-1.5 group"
                      >
                        <span
                          className="w-2 h-2 rounded-[2px] shrink-0"
                          style={{ backgroundColor: ev.colorHex }}
                          aria-hidden="true"
                        />
                        <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0 whitespace-nowrap">
                          {formatTimeShort(ev.startIso)}
                        </span>
                        <span className="text-[11px] font-medium text-slate-900 dark:text-slate-100 truncate">
                          {ev.title}
                        </span>
                        {ev.hasConflict && (
                          <AlertTriangle
                            className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0 ml-auto"
                            aria-label="Overlap conflict"
                          />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {viewMode === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((dayDate) => {
            const key = formatDateKeyLocal(dayDate);
            const isToday = key === todayKey;
            const dayEvents = eventsByDay.get(key) || [];

            return (
              <div
                key={key}
                className={`rounded-xl border flex flex-col min-h-[420px] ${
                  isToday
                    ? 'border-sky-400 dark:border-sky-700 bg-white dark:bg-slate-900'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div
                  className={`px-3 py-2.5 border-b flex items-center justify-between ${
                    isToday
                      ? 'border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30'
                      : 'border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40'
                  }`}
                >
                  <div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {dayDate.toLocaleDateString('en-US', { weekday: 'short' })}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                      {dayDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onCreateEventForDate(key)}
                    aria-label={`Add event on ${key}`}
                    className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-2.5 space-y-2 flex-1">
                  {dayEvents.length === 0 ? (
                    <div className="h-full flex items-center justify-center py-8 text-xs text-slate-400 dark:text-slate-600 text-center">
                      No events
                    </div>
                  ) : (
                    dayEvents.map((ev) => {
                      const cal = calendarMap.get(ev.calendarId);
                      const originCal = calendarMap.get(ev.originCalendarId);
                      const activeReminders = ev.reminders.filter((r) => !r.dismissed).length;

                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => onSelectEvent(ev)}
                          className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/60 hover:border-sky-400 dark:hover:border-sky-500 p-2.5 space-y-1.5 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                                style={{ backgroundColor: ev.colorHex }}
                                aria-hidden="true"
                              />
                              <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {formatTimeShort(ev.startIso)}–{formatTimeShort(ev.endIso)}
                              </span>
                            </div>
                            {ev.hasConflict && (
                              <span title="Overlapping schedule conflict" className="shrink-0">
                                <AlertTriangle
                                  className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400"
                                  aria-label="Overlap conflict"
                                />
                              </span>
                            )}
                          </div>

                          <div className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">
                            {ev.title}
                          </div>

                          <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                            <div className="truncate">{cal?.ownerName || ev.calendarId}</div>
                            {ev.isMapped && originCal && (
                              <div className="text-[10px] text-sky-700 dark:text-sky-400 truncate">
                                Mapped · {originCal.ownerName}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/60">
                            <SeverityTag severity={ev.severity} compact />
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                              <BellRing className="w-3 h-3" aria-hidden="true" />
                              {activeReminders}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'agenda' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {filteredEvents.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No events match your current calendar and severity filters.
              </p>
              <button
                type="button"
                onClick={() => onCreateEventForDate(todayKey)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Event
              </button>
            </div>
          ) : (
            <>
              {/* Mobile stacked agenda list */}
              <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                {filteredEvents.map((ev) => {
                  const cal = calendarMap.get(ev.calendarId);
                  const originCal = calendarMap.get(ev.originCalendarId);
                  const activeCount = ev.reminders.filter((r) => !r.dismissed).length;
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => onSelectEvent(ev)}
                      className="w-full text-left p-4 space-y-2 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {toDateKey(ev.startIso)} · {formatTimeShort(ev.startIso)}–{formatTimeShort(ev.endIso)}
                        </span>
                        <SeverityTag severity={ev.severity} compact />
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                          style={{ backgroundColor: ev.colorHex }}
                          aria-hidden="true"
                        />
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {ev.title}
                        </span>
                        {ev.hasConflict && (
                          <AlertTriangle
                            className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0"
                            aria-label="Overlap conflict"
                          />
                        )}
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="truncate">
                          {cal?.displayName}
                          {ev.isMapped && originCal ? ` · Mapped from ${originCal.ownerName}` : ''}
                        </span>
                        <span className="font-mono tabular-nums shrink-0 ml-2">
                          {activeCount}/{ev.reminders.length} reminders
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Desktop table agenda */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4">Date &amp; Time</th>
                      <th className="py-3 px-4">Event &amp; Origin</th>
                      <th className="py-3 px-4">Personnel Calendar</th>
                      <th className="py-3 px-4">Severity</th>
                      <th className="py-3 px-4 text-right">Reminders</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {filteredEvents.map((ev) => {
                      const cal = calendarMap.get(ev.calendarId);
                      const originCal = calendarMap.get(ev.originCalendarId);
                      const activeCount = ev.reminders.filter((r) => !r.dismissed).length;

                      return (
                        <tr
                          key={ev.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3 px-4 whitespace-nowrap font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                            <div>{toDateKey(ev.startIso)}</div>
                            <div className="text-slate-400 dark:text-slate-500">
                              {formatTimeShort(ev.startIso)}–{formatTimeShort(ev.endIso)}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => onSelectEvent(ev)}
                              className="text-left group focus:outline-none"
                            >
                              <div className="flex items-center gap-2">
                                <span
                                  className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                                  style={{ backgroundColor: ev.colorHex }}
                                  aria-hidden="true"
                                />
                                <span className="font-medium text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400">
                                  {ev.title}
                                </span>
                                {ev.hasConflict && (
                                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                                    <AlertTriangle className="w-3.5 h-3.5" />
                                    Overlap
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {ev.location || 'No location'}
                                {ev.isMapped && originCal
                                  ? ` · Mapped from ${originCal.displayName} (${ev.appliedRuleName})`
                                  : ` · ${ev.category}`}
                              </div>
                            </button>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            <div>{cal?.displayName || ev.calendarId}</div>
                            <div className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                              {cal?.entityId}
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <SeverityTag severity={ev.severity} compact />
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                            {activeCount} / {ev.reminders.length} active
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
