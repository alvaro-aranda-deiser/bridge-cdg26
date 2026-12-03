import { ALL_TRAITS, type DiscColor, TRAITS_BY_COLOR, type TraitKey, type TraitScores } from './disc';

/** How to write to someone whose predominant colour is X. Advice, never a judgement of the person. */
export interface ColorGuidance {
  readonly summary: string;
  readonly dos: readonly string[];
  readonly donts: readonly string[];
}

export const GUIDANCE: Record<DiscColor, ColorGuidance> = {
  D: {
    summary: 'Wants the point and the decision. Values speed and clear ownership.',
    dos: [
      'Lead with the conclusion or the decision you need.',
      'Keep it short and say what you expect and by when.',
      'Offer options with a recommendation instead of open questions.',
    ],
    donts: [
      'Do not bury the request under background or small talk.',
      'Do not hedge or leave the next step unclear.',
      'Do not take a direct reply as a sign of disinterest.',
    ],
  },
  I: {
    summary: 'Responds to energy, people and the big picture. Values recognition and momentum.',
    dos: [
      'Open warmly and connect the request to the people or the goal it affects.',
      'Share the vision first and the details after.',
      'Acknowledge their ideas and contributions explicitly.',
    ],
    donts: [
      'Do not send a wall of dry detail with no human context.',
      'Do not ignore their suggestions or reply with a bare instruction.',
      'Do not make the tone cold or purely transactional.',
    ],
  },
  S: {
    summary: 'Values stability, collaboration and being given time. Dislikes abrupt change.',
    dos: [
      'Give context for why something changes and how it affects the team.',
      'Be patient and allow time to respond; ask for input rather than demanding it.',
      'Use a calm, supportive tone and confirm what stays the same.',
    ],
    donts: [
      'Do not spring sudden changes or last-minute deadlines on them.',
      'Do not pressure for an immediate answer in public.',
      'Do not read their silence as agreement.',
    ],
  },
  C: {
    summary: 'Wants accuracy, evidence and a clear process. Values being right over being fast.',
    dos: [
      'Be precise: include data, links, acceptance criteria and the reasoning.',
      'Structure the message with numbered steps or clear sections.',
      'Give them time to verify and invite questions on the details.',
    ],
    donts: [
      'Do not make claims without evidence or leave requirements vague.',
      'Do not push for a quick decision with incomplete information.',
      'Do not take critical questions as resistance.',
    ],
  },
};

export interface GuidanceEntry extends ColorGuidance {
  readonly color: DiscColor;
}

export function guidanceFor(predominant: readonly DiscColor[]): GuidanceEntry[] {
  return predominant.map((color) => ({ color, ...GUIDANCE[color] }));
}

const PRESET_PRIMARY: readonly number[] = [9, 8, 9];
const PRESET_OTHER = 3;

/** Example profile that makes `color` clearly predominant: quick way to fill demo and test people. */
export function presetTraits(color: DiscColor): TraitScores {
  const traits = Object.fromEntries(ALL_TRAITS.map((trait) => [trait, PRESET_OTHER])) as TraitScores;
  TRAITS_BY_COLOR[color].forEach((trait: TraitKey, index) => {
    traits[trait] = PRESET_PRIMARY[index] ?? PRESET_OTHER;
  });
  return traits;
}

