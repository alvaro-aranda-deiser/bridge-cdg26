import type { DiscColor } from './disc';

/** How to communicate with someone whose predominant colour is X. Advice, never a judgement of the person. */
export interface ColorGuidance {
  /** One short paragraph. `**double asterisks**` mark what the screen shows in bold; nothing else is markup. */
  readonly summary: string;
  readonly dos: readonly string[];
  readonly donts: readonly string[];
}

export const GUIDANCE: Record<DiscColor, ColorGuidance> = {
  D: {
    summary: 'Wants **the point and the decision**. Values **speed** and **clear ownership**.',
    dos: [
      'Lead with the conclusion or the decision you need.',
      'Keep it short and say what you expect and by when.',
      'Offer options with a recommendation instead of open questions.',
    ],
    donts: [
      'Burying the request under background or small talk.',
      'Hedging or leaving the next step unclear.',
      'Taking a direct reply as a sign of disinterest.',
    ],
  },
  I: {
    summary: 'Responds to **energy, people and the big picture**. Values **recognition** and **momentum**.',
    dos: [
      'Open warmly and connect the request to the people or the goal it affects.',
      'Share the vision first and the details after.',
      'Acknowledge their ideas and contributions explicitly.',
    ],
    donts: [
      'Sending a wall of dry detail with no human context.',
      'Ignoring their suggestions or replying with a bare instruction.',
      'Making the tone cold or purely transactional.',
    ],
  },
  S: {
    summary: 'Values **stability, collaboration** and **being given time**. Dislikes **abrupt change**.',
    dos: [
      'Give context for why something changes and how it affects the team.',
      'Be patient and allow time to respond; ask for input rather than demanding it.',
      'Use a calm, supportive tone and confirm what stays the same.',
    ],
    donts: [
      'Springing sudden changes or last-minute deadlines on them.',
      'Pressuring for an immediate answer in public.',
      'Reading their silence as agreement.',
    ],
  },
  C: {
    summary: 'Wants **accuracy, evidence** and **a clear process**. Values **being right** over being fast.',
    dos: [
      'Be precise: include data, links, acceptance criteria and the reasoning.',
      'Structure the message with numbered steps or clear sections.',
      'Give them time to verify and invite questions on the details.',
    ],
    donts: [
      'Making claims without evidence or leaving requirements vague.',
      'Pushing for a quick decision with incomplete information.',
      'Taking critical questions as resistance.',
    ],
  },
};

export interface GuidanceEntry extends ColorGuidance {
  readonly color: DiscColor;
}

export function guidanceFor(predominant: readonly DiscColor[]): GuidanceEntry[] {
  return predominant.map((color) => ({ color, ...GUIDANCE[color] }));
}
