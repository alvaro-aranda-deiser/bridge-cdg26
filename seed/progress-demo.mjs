// Generates the demo "My progress" history of one author as SQL (consultation counters only, never message text).
// Usage: node seed/progress-demo.mjs > demo-data.sql   (times are relative to NOW(), so the story always ends "today")
const AUTHOR = '5a0eaf9bd09a296d42deec9d'; // Laura Barreales Rubio (dev site)
const RECEIVERS = {
  elena: { id: '712020:9b3652b0-3000-43e5-b171-77e4e642b708', color: 'C' },
  ada: { id: '60ad31159e21bd0071e67bfa', color: 'C' },
  alana: { id: '60ad2d2a06bf0c006a42fa84', color: 'C' },
  fede: { id: '5aa64154cefee4375d8a682a', color: 'D' },
  cassi: { id: '60ad32ec411c2200684cd355', color: 'I' },
};
const PREFERRED = {
  D: ['LENGTH', 'CALL_TO_ACTION', 'STRUCTURE', 'TONE', 'DETAIL'],
  I: ['TONE', 'STRUCTURE', 'CALL_TO_ACTION', 'LENGTH', 'DETAIL'],
  C: ['DETAIL', 'STRUCTURE', 'CALL_TO_ACTION', 'TONE', 'LENGTH'],
};
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const rows = [];
const START_DAYS = 68;
// One message every ~2 days; the help needed falls from about 4 suggestions to about 1 and the receivers rotate.
const order = ['elena', 'fede', 'cassi', 'ada', 'elena', 'fede', 'alana', 'cassi', 'elena', 'ada'];
for (let day = START_DAYS, i = 0; day >= 4; day -= 1 + Math.round(rnd() * 2), i += 1) {
  const t = 1 - day / START_DAYS;
  const receiver = RECEIVERS[order[i % order.length]];
  const count = Math.max(0, Math.min(5, Math.round(4.2 - 3.6 * t + (rnd() - 0.5) * 1.6)));
  rows.push({ hoursAgo: day * 24 - Math.round(rnd() * 8), receiver, count });
}
// The last three messages to Alana needed no changes: "Nice work" on the screen.
for (const hoursAgo of [60, 34, 6]) rows.push({ hoursAgo, receiver: RECEIVERS.alana, count: 0 });

const ids = rows.map((_, index) => `demo-progress-${String(index + 1).padStart(3, '0')}`);
const consultations = rows.map(
  (row, index) =>
    `('${ids[index]}', '${AUTHOR}', '${row.receiver.id}', '${row.receiver.color}', ${row.count}, DATE_SUB(NOW(3), INTERVAL ${row.hoursAgo} HOUR))`,
);
const suggestions = rows.flatMap((row, index) =>
  PREFERRED[row.receiver.color].slice(0, row.count).map((type) => `('${ids[index]}', '${type}')`),
);
console.log(
  JSON.stringify({
    consultations: `INSERT IGNORE INTO consultation (id, author_account_id, receiver_account_id, receiver_color, suggestion_count, created_at) VALUES ${consultations.join(', ')}`,
    suggestions: `INSERT IGNORE INTO consultation_suggestion (consultation_id, suggestion_type) VALUES ${suggestions.join(', ')}`,
    messages: rows.length,
  }),
);
