export type SeverityLevel = 'info' | 'warning' | 'high' | 'critical';

export interface SeverityMeta {
  level: SeverityLevel;
  label: string;
  rank: number;
  description: string;
  colorHex: string;
  haPriority: 'passive' | 'active' | 'time-sensitive' | 'critical';
  badgeClasses: string;
  surfaceClasses: string;
  borderClasses: string;
}

export interface ColorCodeOption {
  id: string;
  label: string;
  hex: string;
}

export interface PersonnelCalendar {
  id: string;
  entityId: string;
  ownerName: string;
  role: string;
  displayName: string;
  colorHex: string;
  defaultNotifyService: string;
  visible: boolean;
}

export type MappingSyncMode = 'copy_full' | 'prefix_owner' | 'mirror_busy';
export type ConflictPolicy = 'flag_overlap' | 'allow' | 'skip_if_busy';

export interface CalendarMappingRule {
  id: string;
  name: string;
  sourceCalendarId: string;
  targetCalendarId: string;
  enabled: boolean;
  syncMode: MappingSyncMode;
  conflictPolicy: ConflictPolicy;
  keywordFilter: string;
  colorOverrideHex: string | null;
  severityFloor: SeverityLevel | null;
}

export interface EventReminder {
  id: string;
  minutesBefore: number;
  severity: SeverityLevel;
  notifyTarget: string;
  messageTemplate: string;
  snoozedUntil: string | null;
  dismissed: boolean;
}

export interface CalendarEvent {
  id: string;
  calendarId: string;
  title: string;
  description: string;
  location: string;
  startIso: string;
  endIso: string;
  allDay: boolean;
  colorHex: string;
  severity: SeverityLevel;
  category: string;
  reminders: EventReminder[];
}

export interface ResolvedCalendarEvent extends CalendarEvent {
  isMapped: boolean;
  originEventId: string;
  originCalendarId: string;
  appliedRuleId: string | null;
  appliedRuleName: string | null;
  hasConflict: boolean;
  conflictingEventIds: string[];
}

export type ReminderQueueStatus = 'due' | 'upcoming' | 'snoozed' | 'dismissed';

export interface TriggeredReminder {
  key: string;
  event: ResolvedCalendarEvent;
  calendar: PersonnelCalendar;
  reminder: EventReminder;
  triggerAtIso: string;
  effectiveTriggerIso: string;
  minutesUntilEvent: number;
  isOverdue: boolean;
  status: ReminderQueueStatus;
}

export type WorkspaceTab = 'calendar' | 'mapping' | 'reminders' | 'export';
export type CalendarViewMode = 'month' | 'week' | 'agenda';
