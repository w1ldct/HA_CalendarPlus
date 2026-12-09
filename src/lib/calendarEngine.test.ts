import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyReminderAction,
  evaluateReminders,
  formatLeadTime,
  resolveMappedEvents,
} from './calendarEngine';
import { buildExportArtifacts } from './haExporter';
import {
  INITIAL_SIMULATED_NOW_ISO,
  SEED_CALENDARS,
  SEED_EVENTS,
  SEED_MAPPING_RULES,
} from '../data/seedData';

test('resolveMappedEvents maps events according to syncMode, keywordFilter, and severityFloor', () => {
  const resolved = resolveMappedEvents(SEED_EVENTS, SEED_CALENDARS, SEED_MAPPING_RULES);

  // Native events remain 8
  const nativeCount = resolved.filter((e) => !e.isMapped).length;
  assert.equal(nativeCount, SEED_EVENTS.length);

  // Rule 1 maps Alex "On-Call Failover Drill" and "Quarterly Infrastructure Briefing" to Household with prefix_owner
  const alexMappedToHousehold = resolved.filter(
    (e) => e.isMapped && e.appliedRuleId === 'rule_alex_to_household',
  );
  assert.equal(alexMappedToHousehold.length, 2);
  assert.ok(alexMappedToHousehold.some((e) => e.title === '[Alex Mercer] On-Call Failover Drill'));
  assert.ok(
    alexMappedToHousehold.some((e) => e.title === '[Alex Mercer] Quarterly Infrastructure Briefing'),
  );

  // Severity floor of rule_alex_to_household is 'warning', so 'info' briefing elevates to 'warning'
  const mappedBriefing = alexMappedToHousehold.find((e) => e.originEventId === 'ev_5');
  assert.equal(mappedBriefing?.severity, 'warning');

  // Rule 2 mirrors Maria events as Busy blocks on Alex calendar
  const mariaMappedToAlex = resolved.filter(
    (e) => e.isMapped && e.appliedRuleId === 'rule_maria_busy_to_alex',
  );
  assert.equal(mariaMappedToAlex.length, 2);
  assert.equal(mariaMappedToAlex[0].title, 'Busy — Maria Chen');
});

test('resolveMappedEvents detects overlapping conflicts on the same calendar', () => {
  const resolved = resolveMappedEvents(SEED_EVENTS, SEED_CALENDARS, SEED_MAPPING_RULES);

  // On 2026-12-09, ev_1 (Alex On-Call 11:00-12:30) maps to Household and overlaps ev_8 (ISP Maintenance 11:30-12:15)
  const householdOnCall = resolved.find(
    (e) => e.isMapped && e.originEventId === 'ev_1' && e.calendarId === 'cal_household',
  );
  const householdIsp = resolved.find((e) => e.id === 'ev_8');
  assert.equal(householdOnCall?.hasConflict, true);
  assert.equal(householdIsp?.hasConflict, true);
});

test('resolveMappedEvents skips mapping when conflictPolicy is skip_if_busy', () => {
  const skipRules = SEED_MAPPING_RULES.map((r) =>
    r.id === 'rule_alex_to_household' ? { ...r, conflictPolicy: 'skip_if_busy' as const } : r,
  );
  const resolved = resolveMappedEvents(SEED_EVENTS, SEED_CALENDARS, skipRules);
  const mappedEv1 = resolved.find(
    (e) => e.isMapped && e.originEventId === 'ev_1' && e.calendarId === 'cal_household',
  );
  assert.equal(mappedEv1, undefined);
});

test('evaluateReminders triggers multi-tier Outlook reminders sorted by severity and supports snooze/dismiss/severity change', () => {
  const resolved = resolveMappedEvents(SEED_EVENTS, SEED_CALENDARS, SEED_MAPPING_RULES);
  const queue = evaluateReminders(resolved, SEED_CALENDARS, INITIAL_SIMULATED_NOW_ISO);

  const due = queue.filter((q) => q.status === 'due');
  assert.ok(due.length >= 3, 'Expected multiple due reminders at initial simulated time');

  // Highest severity due reminder should be ev_1's critical 30m reminder (11:00 - 30m = 10:30 == now)
  assert.equal(due[0].event.id, 'ev_1');
  assert.equal(due[0].reminder.severity, 'critical');

  // Snooze that critical reminder by 15 minutes
  let updatedEvents = applyReminderAction(SEED_EVENTS, 'ev_1', 'r_ev1_15m', {
    type: 'snooze',
    minutes: 15,
    nowIso: INITIAL_SIMULATED_NOW_ISO,
  });
  let updatedQueue = evaluateReminders(
    resolveMappedEvents(updatedEvents, SEED_CALENDARS, SEED_MAPPING_RULES),
    SEED_CALENDARS,
    INITIAL_SIMULATED_NOW_ISO,
  );
  const snoozedItem = updatedQueue.find((q) => q.key === 'ev_1:r_ev1_15m');
  assert.equal(snoozedItem?.status, 'snoozed');

  // Change severity of r_ev1_1h from warning to critical and verify rank update
  updatedEvents = applyReminderAction(updatedEvents, 'ev_1', 'r_ev1_1h', {
    type: 'set_severity',
    severity: 'critical',
  });
  updatedQueue = evaluateReminders(
    resolveMappedEvents(updatedEvents, SEED_CALENDARS, SEED_MAPPING_RULES),
    SEED_CALENDARS,
    INITIAL_SIMULATED_NOW_ISO,
  );
  const escalated = updatedQueue.find((q) => q.key === 'ev_1:r_ev1_1h');
  assert.equal(escalated?.reminder.severity, 'critical');
});

test('formatLeadTime formats minutes, hours, days, and weeks cleanly', () => {
  assert.equal(formatLeadTime(0), 'At start');
  assert.equal(formatLeadTime(15), '15m before');
  assert.equal(formatLeadTime(120), '2h before');
  assert.equal(formatLeadTime(1440), '1d before');
  assert.equal(formatLeadTime(10080), '1w before');
});

test('buildExportArtifacts generates valid HA YAML, JS card, and Python coordinator referencing configured entities', () => {
  const artifacts = buildExportArtifacts(SEED_CALENDARS, SEED_MAPPING_RULES, SEED_EVENTS);
  assert.equal(artifacts.length, 4);

  const lovelace = artifacts.find((a) => a.id === 'lovelace_yaml');
  assert.ok(lovelace?.content.includes('calendar.alex_operations'));
  assert.ok(lovelace?.content.includes('type: custom:calendar-plus-card'));

  const automations = artifacts.find((a) => a.id === 'automations_yaml');
  assert.ok(automations?.content.includes('event_type: calendar_plus_reminder'));

  const pyCoord = artifacts.find((a) => a.id === 'component_py');
  assert.ok(pyCoord?.content.includes('class CalendarPlusCoordinator'));
});
