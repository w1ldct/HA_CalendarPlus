import {
  ArrowRightLeft,
  BellRing,
  CalendarDays,
  Code2,
  Moon,
  Plus,
  RotateCcw,
  Sun,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CalendarBoard } from './components/CalendarBoard';
import { EventModal } from './components/EventModal';
import { HaExporterView } from './components/HaExporterView';
import { MappingManager } from './components/MappingManager';
import { ReminderSimulator } from './components/ReminderSimulator';
import {
  INITIAL_SIMULATED_NOW_ISO,
  SEED_CALENDARS,
  SEED_EVENTS,
  SEED_MAPPING_RULES,
} from './data/seedData';
import {
  applyReminderAction,
  evaluateReminders,
  resolveMappedEvents,
} from './lib/calendarEngine';
import type {
  CalendarEvent,
  CalendarMappingRule,
  PersonnelCalendar,
  ResolvedCalendarEvent,
  SeverityLevel,
  WorkspaceTab,
} from './types/calendar';

const STORAGE_KEY = 'ha_calendar_plus_state_v1';

interface PersistedState {
  calendars: PersonnelCalendar[];
  rules: CalendarMappingRule[];
  events: CalendarEvent[];
  simulatedNowIso: string;
  darkMode: boolean;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (
        Array.isArray(parsed.calendars) &&
        Array.isArray(parsed.rules) &&
        Array.isArray(parsed.events)
      ) {
        return {
          calendars: parsed.calendars,
          rules: parsed.rules,
          events: parsed.events,
          simulatedNowIso: parsed.simulatedNowIso || INITIAL_SIMULATED_NOW_ISO,
          darkMode: Boolean(parsed.darkMode),
        };
      }
    }
  } catch {
    // Fallback to seed state
  }
  return {
    calendars: SEED_CALENDARS,
    rules: SEED_MAPPING_RULES,
    events: SEED_EVENTS,
    simulatedNowIso: INITIAL_SIMULATED_NOW_ISO,
    darkMode: false,
  };
}

export default function App() {
  const [initial] = useState<PersistedState>(() => loadInitialState());
  const [calendars, setCalendars] = useState<PersonnelCalendar[]>(initial.calendars);
  const [rules, setRules] = useState<CalendarMappingRule[]>(initial.rules);
  const [events, setEvents] = useState<CalendarEvent[]>(initial.events);
  const [simulatedNowIso, setSimulatedNowIso] = useState<string>(initial.simulatedNowIso);
  const [darkMode, setDarkMode] = useState<boolean>(initial.darkMode);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('calendar');
  const [editingModal, setEditingModal] = useState<{
    open: boolean;
    event: CalendarEvent | null;
    defaultDateStr?: string;
    isMappedPreview?: boolean;
    appliedRuleName?: string | null;
  }>({ open: false, event: null });

  // Persist state to localStorage
  useEffect(() => {
    try {
      const payload: PersistedState = {
        calendars,
        rules,
        events,
        simulatedNowIso,
        darkMode,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [calendars, rules, events, simulatedNowIso, darkMode]);

  // Sync Tailwind dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  const resolvedEvents = useMemo(
    () => resolveMappedEvents(events, calendars, rules),
    [events, calendars, rules],
  );

  const reminderQueue = useMemo(
    () => evaluateReminders(resolvedEvents, calendars, simulatedNowIso),
    [resolvedEvents, calendars, simulatedNowIso],
  );

  const dueReminders = useMemo(
    () => reminderQueue.filter((q) => q.status === 'due'),
    [reminderQueue],
  );

  const handleToggleCalendarVisibility = (calendarId: string) => {
    setCalendars((prev) =>
      prev.map((c) => (c.id === calendarId ? { ...c, visible: !c.visible } : c)),
    );
  };

  const handleSelectResolvedEvent = (resolved: ResolvedCalendarEvent) => {
    const originEvent = events.find((e) => e.id === resolved.originEventId) ?? null;
    setEditingModal({
      open: true,
      event: originEvent,
      isMappedPreview: resolved.isMapped,
      appliedRuleName: resolved.appliedRuleName,
    });
  };

  const handleCreateEventForDate = (dateStr: string) => {
    setEditingModal({
      open: true,
      event: null,
      defaultDateStr: dateStr,
    });
  };

  const handleSaveEvent = (saved: CalendarEvent) => {
    setEvents((prev) => {
      const exists = prev.some((e) => e.id === saved.id);
      if (exists) {
        return prev.map((e) => (e.id === saved.id ? saved : e));
      }
      return [...prev, saved];
    });
    setEditingModal({ open: false, event: null });
  };

  const handleDeleteEvent = (eventId: string) => {
    setEvents((prev) => prev.filter((e) => e.id !== eventId));
    setEditingModal({ open: false, event: null });
  };

  const handleAddCalendar = (cal: PersonnelCalendar) => {
    setCalendars((prev) => [...prev, cal]);
  };

  const handleDeleteCalendar = (calendarId: string) => {
    setCalendars((prev) => prev.filter((c) => c.id !== calendarId));
    setRules((prev) =>
      prev.filter((r) => r.sourceCalendarId !== calendarId && r.targetCalendarId !== calendarId),
    );
    setEvents((prev) => prev.filter((e) => e.calendarId !== calendarId));
  };

  const handleAddRule = (rule: CalendarMappingRule) => {
    setRules((prev) => [...prev, rule]);
  };

  const handleToggleRule = (ruleId: string) => {
    setRules((prev) =>
      prev.map((r) => (r.id === ruleId ? { ...r, enabled: !r.enabled } : r)),
    );
  };

  const handleDeleteRule = (ruleId: string) => {
    setRules((prev) => prev.filter((r) => r.id !== ruleId));
  };

  const handleShiftTimeMinutes = (deltaMinutes: number) => {
    setSimulatedNowIso((prev) => {
      const ms = new Date(prev).getTime() + deltaMinutes * 60_000;
      return new Date(ms).toISOString();
    });
  };

  const handleDismissReminder = (eventId: string, reminderId: string) => {
    setEvents((prev) => applyReminderAction(prev, eventId, reminderId, { type: 'dismiss' }));
  };

  const handleRestoreReminder = (eventId: string, reminderId: string) => {
    setEvents((prev) => applyReminderAction(prev, eventId, reminderId, { type: 'restore' }));
  };

  const handleSnoozeReminder = (eventId: string, reminderId: string, minutes: number) => {
    setEvents((prev) =>
      applyReminderAction(prev, eventId, reminderId, {
        type: 'snooze',
        minutes,
        nowIso: simulatedNowIso,
      }),
    );
  };

  const handleChangeReminderSeverity = (
    eventId: string,
    reminderId: string,
    severity: SeverityLevel,
  ) => {
    setEvents((prev) =>
      applyReminderAction(prev, eventId, reminderId, {
        type: 'set_severity',
        severity,
      }),
    );
  };

  const handleResetDemo = () => {
    setCalendars(SEED_CALENDARS);
    setRules(SEED_MAPPING_RULES);
    setEvents(SEED_EVENTS);
    setSimulatedNowIso(INITIAL_SIMULATED_NOW_ISO);
  };

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    mobileLabel: string;
    icon: typeof CalendarDays;
    count?: number;
  }> = [
    { id: 'calendar', label: 'Calendar', mobileLabel: 'Calendar', icon: CalendarDays },
    {
      id: 'mapping',
      label: 'Calendar Mapping',
      mobileLabel: 'Mapping',
      icon: ArrowRightLeft,
      count: rules.filter((r) => r.enabled).length,
    },
    {
      id: 'reminders',
      label: 'Reminders & Alerts',
      mobileLabel: 'Alerts',
      icon: BellRing,
      count: dueReminders.length,
    },
    { id: 'export', label: 'Export to HA', mobileLabel: 'Export', icon: Code2 },
  ];

  const activeTitle = navItems.find((n) => n.id === activeTab)?.label ?? 'Calendar';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Left Sidebar Navigation (256px on desktop) */}
      <aside className="lg:w-64 lg:shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between">
        <div>
          <div className="px-4 lg:px-5 h-14 lg:h-16 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              HA Calendar+
            </span>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <nav
            className="p-2 lg:p-3 grid grid-cols-4 lg:flex lg:flex-col gap-1"
            aria-label="Primary workspace navigation"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center justify-center lg:justify-between gap-1.5 lg:gap-3 px-2 lg:px-3 py-2 lg:py-2.5 rounded-lg text-xs lg:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-1.5 lg:gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="hidden lg:inline">{item.label}</span>
                    <span className="lg:hidden">{item.mobileLabel}</span>
                  </span>
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span
                      className={`font-mono text-[11px] lg:text-xs tabular-nums ${
                        item.id === 'reminders'
                          ? 'text-red-600 dark:text-red-400 font-semibold'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer Controls */}
        <div className="hidden lg:flex flex-col gap-2 p-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <span className="flex items-center gap-2">
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={handleResetDemo}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Sample Schedule</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-6">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-slate-400 dark:text-slate-500 hidden sm:inline">
              Home Assistant
            </span>
            <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
            <h1 className="font-semibold text-slate-900 dark:text-white truncate">
              {activeTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {dueReminders.length > 0 && activeTab !== 'reminders' && (
              <button
                type="button"
                onClick={() => setActiveTab('reminders')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950 transition-colors whitespace-nowrap"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span className="tabular-nums">{dueReminders.length} due alerts</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleCreateEventForDate(simulatedNowIso.slice(0, 10))}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              New Event
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-5 lg:p-6 max-w-[1440px] w-full mx-auto">
          {activeTab === 'calendar' && (
            <CalendarBoard
              calendars={calendars}
              events={resolvedEvents}
              simulatedNowIso={simulatedNowIso}
              onToggleCalendarVisibility={handleToggleCalendarVisibility}
              onSelectEvent={handleSelectResolvedEvent}
              onCreateEventForDate={handleCreateEventForDate}
            />
          )}

          {activeTab === 'mapping' && (
            <MappingManager
              calendars={calendars}
              rules={rules}
              resolvedEvents={resolvedEvents}
              onAddCalendar={handleAddCalendar}
              onDeleteCalendar={handleDeleteCalendar}
              onAddRule={handleAddRule}
              onToggleRule={handleToggleRule}
              onDeleteRule={handleDeleteRule}
            />
          )}

          {activeTab === 'reminders' && (
            <ReminderSimulator
              queue={reminderQueue}
              simulatedNowIso={simulatedNowIso}
              onShiftTimeMinutes={handleShiftTimeMinutes}
              onJumpToIso={(iso) => setSimulatedNowIso(iso)}
              onResetClock={() => setSimulatedNowIso(INITIAL_SIMULATED_NOW_ISO)}
              onDismiss={handleDismissReminder}
              onRestore={handleRestoreReminder}
              onSnooze={handleSnoozeReminder}
              onChangeSeverity={handleChangeReminderSeverity}
              onOpenEvent={(ev) =>
                setEditingModal({
                  open: true,
                  event: events.find((e) => e.id === ev.id) ?? ev,
                })
              }
            />
          )}

          {activeTab === 'export' && (
            <HaExporterView calendars={calendars} rules={rules} events={events} />
          )}
        </main>
      </div>

      {/* Event & Multi-Tier Reminder Modal */}
      {editingModal.open && (
        <EventModal
          event={editingModal.event}
          defaultDateStr={editingModal.defaultDateStr}
          isMappedPreview={editingModal.isMappedPreview}
          appliedRuleName={editingModal.appliedRuleName}
          calendars={calendars}
          rules={rules}
          onSave={handleSaveEvent}
          onDelete={handleDeleteEvent}
          onClose={() => setEditingModal({ open: false, event: null })}
        />
      )}
    </div>
  );
}
