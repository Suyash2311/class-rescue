import assert from 'node:assert/strict';
import { createInitialTimetable } from '../src/data/initialData.ts';
import { parseDisruptionLocally } from '../src/engine/localParser.ts';
import { buildLocalNotice } from '../src/engine/noticeGenerator.ts';
import { solveDisruption } from '../src/engine/solver.ts';
import { validateTimetable } from '../src/engine/validator.ts';
import type { TimetableEntry, Unavailability } from '../src/types/timetable.ts';

function makeUnav(phrase: string, disId: string): Unavailability[] {
  const parsed = parseDisruptionLocally(phrase);
  assert.equal(parsed.kind, 'ok', `Expected "${phrase}" to parse cleanly`);
  return parsed.targets.map((t, i) => ({
    id: `${disId}-u${i}`,
    resourceKind: t.resourceKind,
    resourceName: t.resourceName,
    slots: t.slots,
    rawPhrase: phrase,
    reason: t.reason,
    disruptionId: disId,
    createdAt: '10:00',
  }));
}

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test('Initial timetable has 0 clashes', () => {
  const schedule = createInitialTimetable();
  const res = validateTimetable(schedule, []);
  assert.equal(res.valid, true);
  assert.equal(res.clashes.length, 0);
  assert.equal(res.checkedEntries, 4);
});

test('Scenario 1: Patil leave after 11 -> Deshmukh replaces SY-B DSA in 11–12', () => {
  const initial = createInitialTimetable();
  const parsed = parseDisruptionLocally('Patil sir is on leave after 11');
  assert.equal(parsed.kind, 'ok');
  assert.deepEqual(parsed.targets[0].slots, ['11–12', '12–1']);

  const u1 = makeUnav('Patil sir is on leave after 11', 'dis-1');
  const out = solveDisruption(initial, [], u1, 'dis-1', parsed.summary, parsed.targets);
  assert.equal(out.status, 'resolved');
  assert.equal(out.validation.valid, true);
  assert.equal(out.changes.length, 1);
  assert.equal(out.changes[0].className, 'SY-B');
  assert.equal(out.changes[0].subject, 'DSA');
  assert.equal(out.changes[0].after.timeSlot, '11–12');
  assert.equal(out.changes[0].after.faculty, 'Deshmukh');
  assert.equal(out.changes[0].after.room, '302');

  // SY-A DSA at 10–11 must remain Patil
  const syaDsa = out.nextSchedule.find((e) => e.id === 'cls-1')!;
  assert.equal(syaDsa.faculty, 'Patil');
  assert.equal(syaDsa.timeSlot, '10–11');

  const notice = buildLocalNotice(out.changes, [], parsed.summary);
  assert.ok(notice.includes('Deshmukh'));
  assert.ok(notice.includes('SY-B'));
});

test('Synonym phrasing: "Patil sir won\'t be there post 11"', () => {
  const parsed = parseDisruptionLocally("Patil sir won't be there post 11");
  assert.equal(parsed.kind, 'ok');
  assert.equal(parsed.targets[0].resourceName, 'Patil');
  assert.deepEqual(parsed.targets[0].slots, ['11–12', '12–1']);
});

test('Scenario 2: Chained "Lab 2 PCs are down today" preserves fix & enforces Lab Rule', () => {
  const initial = createInitialTimetable();
  const u1 = makeUnav('Patil sir is on leave after 11', 'dis-1');
  const r1 = solveDisruption(initial, [], u1, 'dis-1', 'Patil leave', []);
  assert.equal(r1.status, 'resolved');

  const u2 = makeUnav('Lab 2 PCs are down today', 'dis-2');
  const r2 = solveDisruption(r1.nextSchedule, u1, u2, 'dis-2', 'Lab 2 down', []);
  assert.equal(r2.status, 'resolved');
  assert.equal(r2.validation.valid, true);

  // Earlier fix on cls-3 MUST be preserved
  const cls3 = r2.nextSchedule.find((e) => e.id === 'cls-3')!;
  assert.equal(cls3.faculty, 'Deshmukh');
  assert.equal(cls3.timeSlot, '11–12');

  // DBMS Lab MUST move to Lab 1 at 12–1 with Kulkarni (NEVER Room 303!)
  const dbms = r2.nextSchedule.find((e) => e.id === 'cls-2')!;
  assert.equal(dbms.timeSlot, '12–1');
  assert.equal(dbms.room, 'Lab 1');
  assert.equal(dbms.roomType, 'lab');
  assert.equal(dbms.faculty, 'Kulkarni');
});

test('Scenario 3: Invalidated earlier fix is detected & auto-repaired', () => {
  const initial = createInitialTimetable();
  const u1 = makeUnav('Patil sir is on leave after 11', 'dis-1');
  const r1 = solveDisruption(initial, [], u1, 'dis-1', 'Patil leave', []);
  assert.equal(r1.status, 'resolved');

  const u2 = makeUnav('Deshmukh is on leave today', 'dis-2');
  const r2 = solveDisruption(r1.nextSchedule, u1, u2, 'dis-2', 'Deshmukh leave', []);
  assert.equal(r2.status, 'resolved');
  assert.equal(r2.validation.valid, true);
  assert.equal(r2.invalidatedFixes.length, 1);
  assert.equal(r2.invalidatedFixes[0].entryId, 'cls-3');

  const cls3 = r2.nextSchedule.find((e) => e.id === 'cls-3')!;
  assert.equal(cls3.faculty, 'Joshi');
  assert.equal(cls3.wasAutoRepaired, true);
});

test('Scenario 4: Ambiguous / missing time / unknown resource requests ask for clarification', () => {
  const c1 = parseDisruptionLocally('Patil sir is busy');
  assert.equal(c1.kind, 'clarify');

  const c2 = parseDisruptionLocally('Lab is down today');
  assert.equal(c2.kind, 'clarify');

  const c3 = parseDisruptionLocally('Sharma sir is on leave today');
  assert.equal(c3.kind, 'clarify');

  const c4 = parseDisruptionLocally('Something went wrong');
  assert.equal(c4.kind, 'clarify');
});

test('Scenario 5: Both labs down -> honest no-solution refusal', () => {
  const initial = createInitialTimetable();
  const u = makeUnav('Lab 1 and Lab 2 are down today', 'dis-1');
  const out = solveDisruption(initial, [], u, 'dis-1', 'Both labs down', []);
  assert.equal(out.status, 'no_solution');
  assert.equal(out.unfixableClasses.length, 1);
  assert.equal(out.unfixableClasses[0].subject, 'DBMS Lab');
  assert.ok(out.unfixableClasses[0].reason.toLowerCase().includes('lab'));
  // Original schedule left untouched
  const dbms = out.nextSchedule.find((e) => e.id === 'cls-2')!;
  assert.equal(dbms.room, 'Lab 2');
});

test('Scenario 6: Patil whole day leave fixes both classes cleanly', () => {
  const initial = createInitialTimetable();
  const u = makeUnav('Patil is on leave whole day', 'dis-1');
  const out = solveDisruption(initial, [], u, 'dis-1', 'Patil whole day', []);
  assert.equal(out.status, 'resolved');
  assert.equal(out.validation.valid, true);
  assert.equal(out.changes.length, 2);

  const cls1 = out.nextSchedule.find((e) => e.id === 'cls-1')!;
  const cls3 = out.nextSchedule.find((e) => e.id === 'cls-3')!;
  assert.equal(cls1.faculty, 'Joshi');
  assert.equal(cls3.faculty, 'Deshmukh');
});

test('Validator catches clashes, Lab Rule violation, and outside-free-period misuse', () => {
  const badLab: TimetableEntry[] = createInitialTimetable().map((e) =>
    e.id === 'cls-2' ? { ...e, room: '303', roomType: 'classroom' } : e,
  );
  const vLab = validateTimetable(badLab, []);
  assert.equal(vLab.valid, false);
  assert.ok(vLab.clashes.some((c) => c.type === 'lab_rule'));

  const badDoubleBook: TimetableEntry[] = createInitialTimetable().map((e) =>
    e.id === 'cls-2' ? { ...e, faculty: 'Patil' } : e,
  );
  const vClash = validateTimetable(badDoubleBook, []);
  assert.equal(vClash.valid, false);
  assert.ok(vClash.clashes.some((c) => c.type === 'faculty_clash'));

  const badFreeSlot: TimetableEntry[] = createInitialTimetable().map((e) =>
    e.id === 'cls-4' ? { ...e, faculty: 'Patil' } : e,
  );
  const vPool = validateTimetable(badFreeSlot, []);
  assert.equal(vPool.valid, false);
  assert.ok(vPool.clashes.some((c) => c.type === 'outside_free_period'));
});

console.log(`\nAll ${passed} ClassRescue deterministic engine tests passed.`);

