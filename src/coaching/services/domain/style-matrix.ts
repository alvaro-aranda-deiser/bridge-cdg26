import { COLORS, type DiscColor } from '../../../profile/services/domain/disc';

export type StyleFit = 'aligned' | 'adapt' | 'clash';

export interface StyleEntry {
  readonly fit: StyleFit;
  /** Where the two styles tend to rub, phrased as a tendency and not as a fault. */
  readonly tension: string;
  /** What the author can do about it. */
  readonly tip: string;
}

/** Colours sit in a circle D–I–S–C: the same colour is aligned, neighbours adapt a little, opposites clash. */
export function styleFit(author: DiscColor, receiver: DiscColor): StyleFit {
  const distance = Math.abs(COLORS.indexOf(author) - COLORS.indexOf(receiver));
  const circular = Math.min(distance, COLORS.length - distance);
  return circular === 0 ? 'aligned' : circular === 1 ? 'adapt' : 'clash';
}

type Pair = readonly [tension: string, tip: string];

const PAIRS: Record<DiscColor, Record<DiscColor, Pair>> = {
  D: {
    D: ['Two direct styles move fast but can read as blunt or competitive.', 'Say what you agree on before the ask, and leave room for their call.'],
    I: ['A short, task-first message can feel cold to someone who values connection.', 'Add one line of warmth or recognition before the request.'],
    S: ['Speed and pressure can feel abrupt to someone who needs time and context.', 'Slow down: explain the why, give time, and avoid public pressure.'],
    C: ['Pushing for a quick decision can clash with their need to check the facts.', 'Share the data up front and agree a realistic time to decide.'],
  },
  I: {
    D: ['An enthusiastic, story-first message can feel long to someone who wants the point.', 'Put the ask in the first line and move the story to the end.'],
    I: ['Two enthusiastic styles energise each other but can lose the detail.', 'Close with a short written summary of what was agreed.'],
    S: ['Big, fast ideas can feel unsettling to someone who values stability.', 'Pair the idea with what stays stable and a clear first step.'],
    C: ['Enthusiasm without evidence can feel unreliable to someone who wants accuracy.', 'Back each claim with a number, a link or an example.'],
  },
  S: {
    D: ['A gentle, indirect message can leave a direct reader unsure what you need.', 'Say the request plainly in the first lines, then add context.'],
    I: ['A measured message can feel flat to someone who responds to energy.', 'Show more enthusiasm and make it conversational.'],
    S: ['Two steady styles keep harmony but can avoid hard topics for too long.', 'Name the difficult point kindly and set a date to revisit it.'],
    C: ['Relationship-first wording can feel imprecise to someone who wants clear facts.', 'Keep the warmth but add specifics: who, what, by when, and how it is checked.'],
  },
  C: {
    D: ['A long, detailed message can lose a reader who wants the headline.', 'Lead with the conclusion and link the supporting detail.'],
    I: ['A dense, factual message can feel impersonal to someone who values connection.', 'Open with a human line and shorten the detail.'],
    S: ['Precise, critical wording can feel harsh to someone who values harmony.', 'Frame feedback as shared improvement and acknowledge what works.'],
    C: ['Two careful styles are thorough but can stall waiting for perfect information.', 'Agree what is good enough to decide and by when.'],
  },
};

export const STYLE_MATRIX: Record<DiscColor, Record<DiscColor, StyleEntry>> = Object.fromEntries(
  COLORS.map((author) => [
    author,
    Object.fromEntries(
      COLORS.map((receiver) => {
        const [tension, tip] = PAIRS[author][receiver];
        return [receiver, { fit: styleFit(author, receiver), tension, tip }];
      }),
    ),
  ]),
) as Record<DiscColor, Record<DiscColor, StyleEntry>>;
