import { describe, expect, it } from 'vitest';
import { WEIGHT_COMMENT, WEIGHT_LOOM_TRANSCRIPT } from '../../src/analysis/services/domain/analysis';
import { ownTranscriptText } from '../../src/analysis/services/domain/loom-transcript';

describe('Loom transcript weight', () => {
  it('counts a video the person recorded as much as a comment: it is natural, unrehearsed speech', () => {
    expect(WEIGHT_LOOM_TRANSCRIPT).toBe(WEIGHT_COMMENT);
  });
});

describe('ownTranscriptText', () => {
  it('joins the phrases of a video nobody is named in: it is the owner talking', () => {
    const phrases = [
      { speakerName: null, ts: 0, value: ' Hi team, ' },
      { speakerName: null, ts: 12, value: 'quick update on the release.' },
    ];
    expect(ownTranscriptText(phrases)).toBe('Hi team, quick update on the release.');
  });

  it('keeps a video where a single speaker is named', () => {
    expect(ownTranscriptText([{ speakerName: 'Ada', ts: 0, value: 'Hello' }, { speakerName: 'Ada', ts: 3, value: 'again' }])).toBe('Hello again');
  });

  it('drops a video with several speakers: the words of others must not become the owner\'s profile', () => {
    expect(ownTranscriptText([{ speakerName: 'Ada', ts: 0, value: 'Hello' }, { speakerName: 'Bob', ts: 3, value: 'Hi' }])).toBe('');
  });

  it('ignores empty phrases and gives nothing when there is no transcript', () => {
    expect(ownTranscriptText([{ speakerName: null, ts: 0, value: '   ' }])).toBe('');
    expect(ownTranscriptText([])).toBe('');
    expect(ownTranscriptText(null)).toBe('');
    expect(ownTranscriptText(undefined)).toBe('');
  });

  it('puts the phrases in the order they were said', () => {
    expect(ownTranscriptText([{ ts: 9, value: 'second' }, { ts: 1, value: 'first' }])).toBe('first second');
  });
});
