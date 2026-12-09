import type {
  CalendarEvent,
  CalendarMappingRule,
  ColorCodeOption,
  EventReminder,
  PersonnelCalendar,
  ResolvedCalendarEvent,
  SeverityLevel,
  SeverityMeta,
  TriggeredReminder,
} from '../types/calendar';

export const SEVERITY_META: Record<SeverityLevel, SeverityMeta> = {
  info: {
    level: 'info',
    label: 'Info',
    rank: 1,
    description: 'Low-priority awareness ping via persistent notification',
    colorHex: '#0284C7',
    haPriority: 'passive',
    badgeClasses:
      'text-sky-700 bg-sky-50 border-sky-200 dark:text-sky-300 dark:bg-sky-950/60 dark:border-sky-800/80',
    surfaceClasses: 'bg-sky-50/70 dark:bg-sky-950/30',
    borderClasses: 'border-sky-200 dark:border-sky-800',
  },
  warning: {
    level: 'warning',
    label: 'Warning',
    rank: 2,
    description: 'Standard Outlook-style pre-event alert on mobile & desktop',
    colorHex: '#D97706',
    haPriority: 'active',
    badgeClasses:
      'text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-950/60 dark:border-amber-800/80',
    surfaceClasses: 'bg-amber-50/70 dark:bg-amber-950/30',
    borderClasses: 'border-amber-200 dark:border-amber-800',
  },
  high: {
    level: 'high',
    label: 'High',
    rank: 3,
    description: 'Time-sensitive push alert with action buttons (Snooze / Ack)',
    colorHex: '#EA580C',
    haPriority: 'time-sensitive',
    badgeClasses:
      'text-orange-700 bg-orange-50 border-orange-200 dark:text-orange-300 dark:bg-orange-950/60 dark:border-orange-800/80',
    surfaceClasses: 'bg-orange-50/70 dark:bg-orange-950/30',
    borderClasses: 'border-orange-200 dark:border-orange-800',
  },
  critical: {
    level: 'critical',
    label: 'Critical',
    rank: 4,
    description: 'Bypasses Do Not Disturb, triggers TTS & persistent alarm',
    colorHex: '#DC2626',
    haPriority: 'critical',
    badgeClasses:
      'text-red-700 bg-red-50 border-red-200 dark:text-red-300 dark:bg-red-950/60 dark:border-red-800/80',
    surfaceClasses: 'bg-red-50/70 dark:bg-red-950/30',
    borderClasses: 'border-red-200 dark:border-red-800',
  },
};

export const SEVERITY_ORDER: SeverityLevel[] = ['info', 'warning', 'high', 'critical'];

export const COLOR_PALETTE: ColorCodeOption[] = [
  { id: 'sky', label: 'Ocean Sky', hex: '#0284C7' },
  { id: 'emerald', label: 'Forest Emerald', hex: '#16A34A' },
  { id: 'amber', label: 'Signal Amber', hex: '#D97706' },
  { id: 'crimson', label: 'Alert Crimson', hex: '#DC2626' },
  { id: 'indigo', label: 'Cobalt Indigo', hex: '#4F46E5' },
  { id: 'teal', label: 'Deep Teal', hex: '#0D9488' },
  { id: 'rose', label: 'Coral Rose', hex: '#E11D48' },
  { id: 'slate', label: 'Graphite Slate', hex: '#475569' },
];

export const REMINDER_PRESETS: Array<{ label: string; minutes: number }> = [
  { label: 'At event start', minutes: 0 },
  { label: '5 minutes before', minutes: 5 },
  { label: '15 minutes before', minutes: 15 },
  { label: '30 minutes before', minutes: 30 },
  { label: '1 hour before', minutes: 60 },
  { label: '2 hours before', minutes: 120 },
  { label: '1 day before', minutes: 1440 },
  { label: '2 days before', minutes: 2880 },
  { label: '1 week before', minutes: 10080 },
];

export const HA_NOTIFY_SERVICES: string[] = [
  'notify.persistent_notification',
  'notify.mobile_app_alex_phone',
  'notify.mobile_app_maria_phone',
  'notify.family_group',
  'notify.living_room_tts',
  'notify.office_dashboard',
];

export function maxSeverity(a: SeverityLevel, b: SeverityLevel | null): SeverityLevel {
  if (!b) return a;
  return SEVERITY_META[a].rank >= SEVERITY_META[b].rank ? a : b;
}

export function formatLeadTime(minutesBefore: number): string {
  if (minutesBefore <= 0) return 'At start';
  if (minutesBefore % 10080 === 0) {
    const weeks = minutesBefore / 10080;
    return `${weeks}w before`;
  }
  if (minutesBefore % 1440 === 0) {
    const days = minutesBefore / 1440;
    return `${days}d before`;
  }
  if (minutesBefore % 60 === 0) {
    const hours = minutesBefore / 60;
    return `${hours}h before`;
  }
  return `${minutesBefore}m before`;
}

export function formatMinutesDelta(minutesUntil: number): string {
  const abs = Math.abs(Math.round(minutesUntil));
  const hours = Math.floor(abs / 60);
  const mins = abs % 60;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;

  let span = '';
  if (days > 0) {
    span = remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
  } else if (hours > 0) {
    span = mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  } else {
    span = `${mins}m`;
  }

  if (minutesUntil > 0) return `in ${span}`;
  if (minutesUntil < 0) return `${span} ago`;
  return 'now';
}

export function eventsOverlap(
  aStartIso: string,
  aEndIso: string,
  bStartIso: string,
  bEndIso: string,
): boolean {
  const aStart = new Date(aStartIso).getTime();
  const aEnd = new Date(aEndIso).getTime();
  const bStart = new Date(bStartIso).getTime();
  const bEnd = new Date(bEndIso).getTime();
  if (Number.isNaN(aStart) || Number.isNaN(aEnd) || Number.isNaN(bStart) || Number.isNaN(bEnd)) {
    return false;
  }
  return aStart < bEnd && bStart < aEnd;
}

function matchesKeywordFilter(event: CalendarEvent, filterText: string): boolean {
  const trimmed = filterText.trim();
  if (!trimmed) return true;
  const tokens = trimmed
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = `${event.title} ${event.description} ${event.category} ${event.location}`.toLowerCase();
  return tokens.some((token) => haystack.includes(token));
}

export function resolveMappedEvents(
  baseEvents: CalendarEvent[],
  calendars: PersonnelCalendar[],
  rules: CalendarMappingRule[],
): ResolvedCalendarEvent[] {
  const calendarMap = new Map(calendars.map((c) => [c.id, c]));

  const nativeResolved: ResolvedCalendarEvent[] = baseEvents.map((ev) => ({
    ...ev,
    isMapped: false,
    originEventId: ev.id,
    originCalendarId: ev.calendarId,
    appliedRuleId: null,
    appliedRuleName: null,
    hasConflict: false,
    conflictingEventIds: [],
  }));

  const mappedResolved: ResolvedCalendarEvent[] = [];

  for (const rule of rules) {
    if (!rule.enabled) continue;
    if (rule.sourceCalendarId === rule.targetCalendarId) continue;

    const sourceCalendar = calendarMap.get(rule.sourceCalendarId);
    const targetCalendar = calendarMap.get(rule.targetCalendarId);
    if (!sourceCalendar || !targetCalendar) continue;

    const sourceEvents = baseEvents.filter((ev) => ev.calendarId === rule.sourceCalendarId);
    const targetNativeEvents = baseEvents.filter((ev) => ev.calendarId === rule.targetCalendarId);

    for (const srcEv of sourceEvents) {
      if (!matchesKeywordFilter(srcEv, rule.keywordFilter)) continue;

      const overlapsTargetNative = targetNativeEvents.some((tEv) =>
        eventsOverlap(srcEv.startIso, srcEv.endIso, tEv.startIso, tEv.endIso),
      );

      if (rule.conflictPolicy === 'skip_if_busy' && overlapsTargetNative) {
        continue;
      }

      let mappedTitle = srcEv.title;
      let mappedDescription = srcEv.description;
      if (rule.syncMode === 'prefix_owner') {
        mappedTitle = `[${sourceCalendar.ownerName}] ${srcEv.title}`;
      } else if (rule.syncMode === 'mirror_busy') {
        mappedTitle = `Busy — ${sourceCalendar.ownerName}`;
        mappedDescription = `Availability block mirrored from ${sourceCalendar.displayName}.`;
      }

      const effectiveSeverity = maxSeverity(srcEv.severity, rule.severityFloor);
      const mappedReminders: EventReminder[] = srcEv.reminders.map((rem) => ({
        ...rem,
        id: `${rule.id}__${rem.id}`,
        severity: maxSeverity(rem.severity, rule.severityFloor),
      }));

      mappedResolved.push({
        ...srcEv,
        id: `mapped__${rule.id}__${srcEv.id}`,
        calendarId: rule.targetCalendarId,
        title: mappedTitle,
        description: mappedDescription,
        colorHex: rule.colorOverrideHex || srcEv.colorHex,
        severity: effectiveSeverity,
        reminders: mappedReminders,
        isMapped: true,
        originEventId: srcEv.id,
        originCalendarId: srcEv.calendarId,
        appliedRuleId: rule.id,
        appliedRuleName: rule.name,
        hasConflict: false,
        conflictingEventIds: [],
      });
    }
  }

  const allEvents = [...nativeResolved, ...mappedResolved];

  // Detect conflicts per calendarId (ignoring rules with conflictPolicy === 'allow')
  const ruleById = new Map(rules.map((r) => [r.id, r]));
  const eventsByCal = new Map<string, ResolvedCalendarEvent[]>();
  for (const ev of allEvents) {
    const list = eventsByCal.get(ev.calendarId) || [];
    list.push(ev);
    eventsByCal.set(ev.calendarId, list);
  }

  for (const calEvents of eventsByCal.values()) {
    for (let i = 0; i < calEvents.length; i++) {
      for (let j = i + 1; j < calEvents.length; j++) {
        const a = calEvents[i];
        const b = calEvents[j];
        if (!eventsOverlap(a.startIso, a.endIso, b.startIso, b.endIso)) continue;

        const aRuleAllows = a.appliedRuleId && ruleById.get(a.appliedRuleId)?.conflictPolicy === 'allow';
        const bRuleAllows = b.appliedRuleId && ruleById.get(b.appliedRuleId)?.conflictPolicy === 'allow';
        if (aRuleAllows || bRuleAllows) continue;

        a.hasConflict = true;
        b.hasConflict = true;
        a.conflictingEventIds.push(b.id);
        b.conflictingEventIds.push(a.id);
      }
    }
  }

  return allEvents.sort((a, b) => new Date(a.startIso).getTime() - new Date(b.startIso).getTime());
}

export function evaluateReminders(
  resolvedEvents: ResolvedCalendarEvent[],
  calendars: PersonnelCalendar[],
  nowIso: string,
  upcomingWindowMinutes = 1440,
): TriggeredReminder[] {
  const nowMs = new Date(nowIso).getTime();
  const calMap = new Map(calendars.map((c) => [c.id, c]));
  const results: TriggeredReminder[] = [];

  for (const ev of resolvedEvents) {
    // Only trigger reminders on native events to avoid duplicate notifications on mirrored copies
    if (ev.isMapped) continue;

    const calendar = calMap.get(ev.calendarId);
    if (!calendar) continue;

    const startMs = new Date(ev.startIso).getTime();
    const endMs = new Date(ev.endIso).getTime();

    for (const rem of ev.reminders) {
      const triggerAtMs = startMs - rem.minutesBefore * 60_000;
      const triggerAtIso = new Date(triggerAtMs).toISOString();

      let effectiveTriggerMs = triggerAtMs;
      if (rem.snoozedUntil) {
        const snoozeMs = new Date(rem.snoozedUntil).getTime();
        if (!Number.isNaN(snoozeMs)) {
          effectiveTriggerMs = Math.max(triggerAtMs, snoozeMs);
        }
      }
      const effectiveTriggerIso = new Date(effectiveTriggerMs).toISOString();
      const minutesUntilEvent = Math.round((startMs - nowMs) / 60_000);
      const isOverdue = nowMs > startMs;

      let status: TriggeredReminder['status'] = 'upcoming';
      if (rem.dismissed) {
        status = 'dismissed';
      } else if (rem.snoozedUntil && effectiveTriggerMs > nowMs) {
        status = 'snoozed';
      } else if (effectiveTriggerMs <= nowMs) {
        // Ignore stale reminders for events that ended more than 24 hours ago
        if (nowMs - endMs > 24 * 60 * 60_000) continue;
        status = 'due';
      } else if (effectiveTriggerMs - nowMs <= upcomingWindowMinutes * 60_000) {
        status = 'upcoming';
      } else {
        continue;
      }

      results.push({
        key: `${ev.id}:${rem.id}`,
        event: ev,
        calendar,
        reminder: rem,
        triggerAtIso,
        effectiveTriggerIso,
        minutesUntilEvent,
        isOverdue,
        status,
      });
    }
  }

  const statusOrder: Record<TriggeredReminder['status'], number> = {
    due: 0,
    snoozed: 1,
    upcoming: 2,
    dismissed: 3,
  };

  return results.sort((a, b) => {
    const statusDiff = statusOrder[a.status] - statusOrder[b.status];
    if (statusDiff !== 0) return statusDiff;
    const sevDiff = SEVERITY_META[b.reminder.severity].rank - SEVERITY_META[a.reminder.severity].rank;
    if (sevDiff !== 0) return sevDiff;
    return new Date(a.effectiveTriggerIso).getTime() - new Date(b.effectiveTriggerIso).getTime();
  });
}

export type ReminderAction =
  | { type: 'dismiss' }
  | { type: 'restore' }
  | { type: 'snooze'; minutes: number; nowIso: string }
  | { type: 'set_severity'; severity: SeverityLevel };

export function applyReminderAction(
  events: CalendarEvent[],
  eventId: string,
  reminderId: string,
  action: ReminderAction,
): CalendarEvent[] {
  return events.map((ev) => {
    if (ev.id !== eventId) return ev;
    return {
      ...ev,
      reminders: ev.reminders.map((rem) => {
        if (rem.id !== reminderId) return rem;
        switch (action.type) {
          case 'dismiss':
            return { ...rem, dismissed: true, snoozedUntil: null };
          case 'restore':
            return { ...rem, dismissed: false, snoozedUntil: null };
          case 'snooze': {
            const snoozeDate = new Date(new Date(action.nowIso).getTime() + action.minutes * 60_000);
            return { ...rem, dismissed: false, snoozedUntil: snoozeDate.toISOString() };
          }
          case 'set_severity':
            return { ...rem, severity: action.severity };
        }
      }),
    };
  });
}

export function renderReminderMessage(
  template: string,
  event: CalendarEvent,
  reminder: EventReminder,
  calendar?: PersonnelCalendar,
): string {
  const lead = formatLeadTime(reminder.minutesBefore);
  return (template || '{{title}} ({{lead_time}})')
    .replaceAll('{{title}}', event.title)
    .replaceAll('{{lead_time}}', lead)
    .replaceAll('{{location}}', event.location || 'No location')
    .replaceAll('{{severity}}', SEVERITY_META[reminder.severity].label.toUpperCase())
    .replaceAll('{{owner}}', calendar?.ownerName || 'Personnel');
}

export function createDefaultOutlookReminders(notifyService: string): EventReminder[] {
  const suffix = Math.random().toString(36).slice(2, 7);
  return [
    {
      id: `rem_${suffix}_1d`,
      minutesBefore: 1440,
      severity: 'info',
      notifyTarget: 'notify.persistent_notification',
      messageTemplate: '{{title}} is scheduled for tomorrow ({{lead_time}})',
      snoozedUntil: null,
      dismissed: false,
    },
    {
      id: `rem_${suffix}_1h`,
      minutesBefore: 60,
      severity: 'warning',
      notifyTarget: notifyService,
      messageTemplate: '{{title}} starts in 1 hour at {{location}}',
      snoozedUntil: null,
      dismissed: false,
    },
    {
      id: `rem_${suffix}_15m`,
      minutesBefore: 15,
      severity: 'high',
      notifyTarget: notifyService,
      messageTemplate: 'Final reminder: {{title}} starts in 15 minutes',
      snoozedUntil: null,
      dismissed: false,
    },
  ];
}
