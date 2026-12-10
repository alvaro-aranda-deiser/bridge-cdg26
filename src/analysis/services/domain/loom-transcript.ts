/** Turns the transcript of a Loom video into the text of one person. Pure: no platform code. */

/** One transcribed phrase, as the Teamwork Graph gives it. `speakerName` is null on a video that is not a meeting. */
export interface LoomPhrase {
  readonly speakerName?: string | null;
  readonly ts?: number;
  readonly value?: string | null;
}

/**
 * What the owner said in a video, or an empty string when it cannot be trusted to be only theirs. A video where
 * several speakers are named is dropped whole: the Graph names speakers by display name, not account, so there is no
 * safe way to tell whose phrases are whose, and another person's words must never end up in someone's profile.
 */
export function ownTranscriptText(phrases: readonly LoomPhrase[] | null | undefined): string {
  if (!phrases || phrases.length === 0) return '';
  const speakers = new Set(phrases.map((phrase) => phrase.speakerName?.trim()).filter((name): name is string => !!name));
  if (speakers.size > 1) return '';
  return [...phrases]
    .sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0))
    .map((phrase) => (phrase.value ?? '').trim())
    .filter(Boolean)
    .join(' ');
}
