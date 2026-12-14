// Generates demo DISC profiles for the JSM customers of the dev site, as if the AI had analysed them in automatic
// mode: traits, how many texts of each source stand behind them, and the history of what the AI changed.
// Counters and traits only: no text is stored, same as the real analysis. Rows use ids that start with "demo-".
// Usage: node seed/customers-demo.mjs > customers-demo.sql   (dates are relative to NOW(), so the story ends "today")
const PREFIX = 'qm:d7e37f7b-f3b5-46ae-b0df-5a41a03f0048:';
const COLORS = ['D', 'I', 'S', 'C'];
const TRAITS = {
  D: ['direct', 'decisive', 'resultsOriented'],
  I: ['enthusiastic', 'sociable', 'persuasive'],
  S: ['patient', 'collaborative', 'consistent'],
  C: ['analytical', 'precise', 'systematic'],
};
const START = { D: 50, I: 50, S: 50, C: 50 };

// Colour scores add up to 200. `steps` are [share of the way from the average profile, days ago]. Texts per source.
const CUSTOMERS = [
  { id: '8ef1859b-91d3-4460-8240-65936ac9b6f2', name: 'Alison Swift', scores: { D: 38, I: 80, S: 44, C: 38 }, steps: [[0.5, 40], [0.85, 19], [1, 3]], texts: { 'jsm-comments': 22, 'loom-transcripts': 6, 'jira-comments': 6 } },
  { id: '88775588-d9f1-41c7-bc92-a99cfdb750f0', name: 'Bruce Banner', scores: { D: 84, I: 46, S: 30, C: 40 }, steps: [[0.45, 44], [0.8, 22], [1, 2]], texts: { 'jsm-comments': 40, 'jira-comments': 12 } },
  { id: '9b8b050e-cd39-4685-ad4a-58d5db748bda', name: 'Cindy Chiu', scores: { D: 32, I: 48, S: 78, C: 42 }, steps: [[0.55, 35], [0.9, 14], [1, 4]], texts: { 'jsm-comments': 23, 'loom-transcripts': 4 } },
  { id: '94a9a850-9a9e-48e2-94f0-0e1d1fc96b53', name: 'Duncan Idaho', scores: { D: 36, I: 34, S: 44, C: 86 }, steps: [[0.4, 46], [0.8, 25], [1, 5]], texts: { 'jsm-comments': 36, 'jira-comments': 5 } },
  { id: '17a4a604-38b4-4ca8-bda5-c5fe710d66e5', name: 'Gob Bluth', scores: { D: 48, I: 76, S: 34, C: 42 }, steps: [[0.7, 21], [1, 6]], texts: { 'jsm-comments': 14, 'loom-transcripts': 4 } },
  { id: '363483ff-9191-4f75-abb1-1357682b021f', name: 'Jack Daniel', scores: { D: 70, I: 64, S: 30, C: 36 }, steps: [[0.75, 18], [1, 7]], texts: { 'jsm-comments': 15 } },
  { id: 'e7b77c14-6ba1-47ef-8571-cbdf6515c323', name: 'Tyrion Lannister', scores: { D: 62, I: 30, S: 36, C: 72 }, steps: [[0.5, 38], [0.85, 17], [1, 3]], texts: { 'jsm-comments': 24, 'jira-comments': 7 } },
  { id: '2eddc649-ec81-435f-8cd0-cc1732f33f6c', name: 'Kenneth Rogers', scores: { D: 34, I: 42, S: 70, C: 54 }, steps: [[1, 2]], texts: { 'jsm-comments': 7 } },
  { id: '3b2d2056-f603-476a-886b-5067f918de24', name: 'Peter Mayhew', scores: { D: 40, I: 36, S: 48, C: 76 }, steps: [[1, 1]], texts: { 'jsm-comments': 5 } },
];

const REASONS = {
  D: { up: ['Short, direct messages that state what is needed and by when.', 'Pushes for a decision and a clear date.', 'Focuses on the result and skips the background.'], down: ['Asks for guidance and waits rather than pushing for a decision.', 'Leaves the outcome open and defers the call.'] },
  I: { up: ['Friendly, expressive tone and enthusiasm for the outcome.', 'Chatty and personable, shares ideas freely.', 'Persuades with energy and stories, not figures.'], down: ['Reserved and factual, with little small talk.', 'Keeps a neutral tone and sticks to the point.'] },
  S: { up: ['Patient with delays and appreciates being kept informed calmly.', 'Asks how a change affects the team before agreeing.', 'Steady and consistent, prefers no sudden changes.'], down: ['Presses for quick answers and dislikes waiting.', 'Comfortable with abrupt changes of plan.'] },
  C: { up: ['Asks for details, logs and steps before agreeing to anything.', 'Careful and precise, checks facts and wording.', 'Reasons with data and wants a clear, ordered plan.'], down: ['Content with a summary and rarely asks for supporting detail.', 'Moves ahead without checking every detail.'] },
};

let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (list) => list[Math.floor(rnd() * list.length)];

/** Splits a colour score into its three traits (1 to 33 each), with a fixed uneven shape per person and colour. */
function split(score, shape) {
  const base = Math.floor(score / 3);
  const traits = [base + shape[0], base + shape[1], base + shape[2]];
  traits[1] += score - traits.reduce((a, b) => a + b, 0);
  if (traits.some((t) => t < 1 || t > 33)) throw new Error(`Trait out of range for score ${score}: ${traits}`);
  return traits;
}

const q = (value) => `'${String(value).replace(/'/g, "''")}'`;
const hours = (days) => `DATE_SUB(NOW(3), INTERVAL ${Math.round(days * 24 - rnd() * 6)} HOUR)`;
const sum = (list) => list.reduce((a, b) => a + b, 0);

const profiles = [];
const sources = [];
const changes = [];
let changeNumber = 0;

for (const customer of CUSTOMERS) {
  const key = `customer:${PREFIX}${customer.id}`;
  const shapes = Object.fromEntries(
    COLORS.map((c) => {
      const lean = Math.round(rnd() * 6) - 3;
      return [c, [lean, 0, -lean]];
    }),
  );
  const at = (share) =>
    Object.fromEntries(
      COLORS.flatMap((c) => {
        const score = Math.round(START[c] + (customer.scores[c] - START[c]) * share);
        return split(score, shapes[c]).map((points, index) => [TRAITS[c][index], points]);
      }),
    );
  const colourTotal = (traits, c) => sum(TRAITS[c].map((trait) => traits[trait]));

  let previous = at(0);
  let lastDays = 0;
  for (const [share, daysAgo] of customer.steps) {
    const current = at(share);
    for (const c of COLORS) {
      const direction = colourTotal(current, c) >= colourTotal(previous, c) ? 'up' : 'down';
      for (const trait of TRAITS[c]) {
        if (current[trait] === previous[trait]) continue;
        changeNumber += 1;
        const id = `demo-cust-chg-${String(changeNumber).padStart(3, '0')}`;
        changes.push(`(${q(id)}, ${q(key)}, ${q(trait)}, ${previous[trait]}, ${current[trait]}, 'ai', NULL, ${q(pick(REASONS[c][direction]))}, ${hours(daysAgo)})`);
      }
    }
    previous = current;
    lastDays = daysAgo;
  }
  const total = sum(Object.values(customer.texts));
  if (sum(Object.values(previous)) !== 200) throw new Error(`${customer.name} does not add up to 200`);
  profiles.push(`(${q(key)}, 'customer', ${q(JSON.stringify(previous))}, 0, ${total}, DATE_SUB(NOW(3), INTERVAL ${Math.round(lastDays * 24)} HOUR), ${total}, NULL)`);
  for (const [sourceId, texts] of Object.entries(customer.texts)) {
    sources.push(`(${q(key)}, ${q(sourceId)}, ${texts}, ${texts})`);
  }
}

const statements = [
  `INSERT INTO profile (subject_id, kind, traits, manually_adjusted, texts_read, updated_at, texts_weight, ai_traits) VALUES\n${profiles.join(',\n')}\nON DUPLICATE KEY UPDATE traits = VALUES(traits), manually_adjusted = 0, texts_read = VALUES(texts_read), updated_at = VALUES(updated_at), texts_weight = VALUES(texts_weight), ai_traits = NULL;`,
  `INSERT INTO profile_source_text (subject_id, source_id, texts, weight) VALUES\n${sources.join(',\n')}\nON DUPLICATE KEY UPDATE texts = VALUES(texts), weight = VALUES(weight);`,
  ...Array.from(
    { length: Math.ceil(changes.length / 40) },
    (_, i) =>
      `INSERT INTO profile_change (id, subject_id, trait, from_value, to_value, author_type, author_account_id, reason, changed_at) VALUES\n${changes.slice(i * 40, i * 40 + 40).join(',\n')}\nON DUPLICATE KEY UPDATE reason = VALUES(reason);`,
  ),
];
console.log(process.argv.includes('--json') ? JSON.stringify(statements) : statements.join('\n\n'));
