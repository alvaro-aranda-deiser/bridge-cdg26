// Generates the demo "My progress" history of three authors as SQL (consultation counters only, never message text).
// Usage: node seed/progress-demo.mjs   (prints JSON with the statements; the story covers the competition: 1 Oct to 14 Dec 2026)
const PEOPLE = {
  alvaro: { id: '557058:f65c0e7e-29b8-4353-a08c-9bdc81cc0f17', color: 'D' },
  laura: { id: '5a0eaf9bd09a296d42deec9d', color: 'I' },
  fede: { id: '5aa64154cefee4375d8a682a', color: 'D' },
  elena: { id: '712020:9b3652b0-3000-43e5-b171-77e4e642b708', color: 'C' },
  ada: { id: '60ad31159e21bd0071e67bfa', color: 'C' },
  alana: { id: '60ad2d2a06bf0c006a42fa84', color: 'C' },
  cassi: { id: '60ad32ec411c2200684cd355', color: 'I' },
};
const PREFERRED = {
  D: ['LENGTH', 'CALL_TO_ACTION', 'STRUCTURE', 'TONE', 'DETAIL'],
  I: ['TONE', 'STRUCTURE', 'CALL_TO_ACTION', 'LENGTH', 'DETAIL'],
  C: ['DETAIL', 'STRUCTURE', 'CALL_TO_ACTION', 'TONE', 'LENGTH'],
};
// Suggestions per message at the start, in the middle and at the end of the period, and who each author writes to.
const AUTHORS = [
  { key: 'laura', seed: 7, levels: [4.2, 2.2, 0.3], receivers: ['elena', 'fede', 'cassi', 'ada', 'alana'], streakTo: 'alana' },
  { key: 'alvaro', seed: 11, levels: [3.8, 2.8, 1.8], receivers: ['elena', 'fede', 'cassi', 'ada', 'alana', 'elena'] },
  { key: 'fede', seed: 23, levels: [3.0, 1.4, 1.0], receivers: ['alana', 'cassi', 'elena', 'alvaro', 'ada'] },
];
const FIRST = Date.UTC(2026, 9, 2, 9); // 2 Oct 2026
const LAST = Date.UTC(2026, 11, 13, 17); // 13 Dec 2026
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

const pad = (n) => String(n).padStart(2, '0');
const sqlTime = (ms) => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:00.000`;
};

const consultations = [];
const suggestions = [];
for (const author of AUTHORS) {
  let seed = author.seed;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const rows = [];
  let i = 0;
  for (let at = FIRST; at <= LAST; at += Math.round((1 + rnd() * 2) * DAY), i += 1) {
    const t = (at - FIRST) / (LAST - FIRST);
    const [a, b, c] = author.levels;
    const level = t < 0.5 ? a + (b - a) * (t / 0.5) : b + (c - b) * ((t - 0.5) / 0.5);
    const count = Math.max(0, Math.min(5, Math.round(level + (rnd() - 0.5) * 1.6)));
    rows.push({ at: at + Math.round(rnd() * 8) * HOUR, receiver: PEOPLE[author.receivers[i % author.receivers.length]], count });
  }
  if (author.streakTo) {
    // The last three messages to this person needed no changes: the congratulation on the screen.
    for (const hoursBefore of [60, 34, 6]) rows.push({ at: LAST + DAY - hoursBefore * HOUR, receiver: PEOPLE[author.streakTo], count: 0 });
  }
  rows.forEach((row, index) => {
    const id = `demo-pg-${author.key}-${pad(index + 1)}`;
    consultations.push(`('${id}', '${PEOPLE[author.key].id}', '${row.receiver.id}', '${row.receiver.color}', ${row.count}, '${sqlTime(row.at)}')`);
    for (const type of PREFERRED[row.receiver.color].slice(0, row.count)) suggestions.push(`('${id}', '${type}')`);
  });
}
console.log(
  JSON.stringify({
    clear: [
      `DELETE FROM consultation_suggestion WHERE consultation_id LIKE 'demo-progress-%' OR consultation_id LIKE 'demo-pg-%'`,
      `DELETE FROM consultation WHERE id LIKE 'demo-progress-%' OR id LIKE 'demo-pg-%'`,
    ],
    consultations: `INSERT INTO consultation (id, author_account_id, receiver_account_id, receiver_color, suggestion_count, created_at) VALUES ${consultations.join(', ')}`,
    suggestions: `INSERT INTO consultation_suggestion (consultation_id, suggestion_type) VALUES ${suggestions.join(', ')}`,
    messages: consultations.length,
  }),
);
