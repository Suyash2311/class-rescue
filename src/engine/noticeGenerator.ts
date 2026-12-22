import type { EntryResolution, UnfixableClass } from '../types/timetable.ts';
import {
  formatFaculty,
  formatFacultyMentions,
  formatRoomLabel,
} from './timeUtils.ts';

export function buildLocalNotice(
  changes: EntryResolution[],
  unfixableClasses: UnfixableClass[],
  disruptionSummary: string,
): string {
  if (changes.length === 0 && unfixableClasses.length > 0) {
    const lines = [
      '📢 *Timetable Alert — ClassRescue*',
      '',
      `Due to: ${formatFacultyMentions(disruptionSummary)}`,
      '',
      '⚠️ *Temporary Hold (No Alternate Slot/Lab Available):*',
    ];
    for (const u of unfixableClasses) {
      lines.push(
        `• *${u.className} — ${u.subject}* (${u.timeSlot}, ${formatRoomLabel(u.room)}): Pending coordinator review.`,
      );
    }
    lines.push('', 'Please await further instructions from the Timetable Coordinator.');
    return lines.join('\n');
  }

  if (changes.length === 0) {
    return `📢 *Timetable Update*\nNo scheduled classes are affected by "${formatFacultyMentions(disruptionSummary)}". All lectures will proceed as planned.`;
  }

  const lines: string[] = ['📢 *Timetable Update — Today*', ''];

  for (const c of changes) {
    const timeChanged = c.before.timeSlot !== c.after.timeSlot;
    const facultyChanged = c.before.faculty !== c.after.faculty;
    const roomChanged = c.before.room !== c.after.room;

    const details: string[] = [];
    if (timeChanged) {
      details.push(`Time: *${c.after.timeSlot}* (moved from ${c.before.timeSlot})`);
    } else {
      details.push(`Time: *${c.after.timeSlot}*`);
    }

    if (facultyChanged) {
      details.push(
        `Faculty: *${formatFaculty(c.after.faculty)}* (in place of ${formatFaculty(c.before.faculty)})`,
      );
    } else {
      details.push(`Faculty: ${formatFaculty(c.after.faculty)}`);
    }

    if (roomChanged) {
      details.push(`Venue: *${formatRoomLabel(c.after.room)}* (moved from ${formatRoomLabel(c.before.room)})`);
    } else {
      details.push(`Venue: ${formatRoomLabel(c.after.room)}`);
    }

    lines.push(`• *${c.className} — ${c.subject}*`);
    for (const d of details) {
      lines.push(`  ${d}`);
    }
    lines.push('');
  }

  lines.push('All other classes remain unchanged. Please be on time. 🙏');
  return lines.join('\n');
}

