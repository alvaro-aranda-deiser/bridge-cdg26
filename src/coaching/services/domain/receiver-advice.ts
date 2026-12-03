import type { DiscColor } from '../../../profile/services/domain/disc';
import type { SuggestionType } from './suggestion-type';

/** What to adjust in a message depending on the receiver's predominant colour. Advice about the message, not the person. */
export const RECEIVER_ADVICE: Record<DiscColor, Record<SuggestionType, string>> = {
  D: {
    STRUCTURE: 'Open with the conclusion or the decision you need, then give only the support that matters.',
    TONE: 'Be direct and confident; skip pleasantries beyond a short greeting.',
    LENGTH: 'Keep it short: a few lines, or bullet points if there are several items.',
    DETAIL: 'Give the key facts and a recommendation; offer the rest on request.',
    CALL_TO_ACTION: 'State exactly what you need and by when.',
  },
  I: {
    STRUCTURE: 'Start with the goal or the people it helps, then the details.',
    TONE: 'Be warm and positive, and acknowledge their ideas or input.',
    LENGTH: 'Medium length with a conversational flow; avoid dense blocks of text.',
    DETAIL: 'Keep details light and link to the full information instead of pasting it.',
    CALL_TO_ACTION: 'Invite them to react or discuss it, and make the next step feel collaborative.',
  },
  S: {
    STRUCTURE: 'Give context first: why this is happening and how it affects the team, then the request.',
    TONE: 'Be calm and supportive; show you value the working relationship.',
    LENGTH: 'Take the space to explain, in short and clear paragraphs.',
    DETAIL: 'Say what stays the same as well as what changes, and avoid surprises.',
    CALL_TO_ACTION: 'Ask for their input without pressure and leave room to respond.',
  },
  C: {
    STRUCTURE: 'Use numbered steps or clear sections, with the reasoning before the ask.',
    TONE: 'Be factual and precise; avoid exaggeration and vague wording.',
    LENGTH: 'Be complete rather than brief; do not drop requirements to save space.',
    DETAIL: 'Include data, links, acceptance criteria and sources so they can verify it.',
    CALL_TO_ACTION: 'Say exactly what is needed, in what format, and invite questions on the details.',
  },
};
