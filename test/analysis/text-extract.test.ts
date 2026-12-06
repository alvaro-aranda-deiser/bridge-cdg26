import { describe, expect, it } from 'vitest';
import { htmlToText, plainText, sinceDuration } from '../../src/analysis/services/domain/text-extract';

describe('sinceDuration', () => {
  const now = new Date('2026-12-10T12:00:00Z');

  it('looks very far back when nothing was read before', () => {
    expect(sinceDuration(undefined, now)).toBe('P3650D');
  });

  it('asks for a little more than the days since the last walk', () => {
    expect(sinceDuration(new Date('2026-12-09T12:00:00Z'), now)).toBe('P2D');
    expect(sinceDuration(new Date('2026-12-10T11:00:00Z'), now)).toBe('P2D');
  });
});

describe('plainText', () => {
  it('returns plain text as it is', () => {
    expect(plainText('  Hello there  ')).toBe('Hello there');
  });

  it('reads the text of an Atlassian document', () => {
    const doc = JSON.stringify({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'First' }, { type: 'text', text: 'line' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'Second' }] },
      ],
    });

    expect(plainText(doc)).toBe('First line Second');
  });

  it('falls back to the raw text when it only looks like JSON', () => {
    expect(plainText('{not json')).toBe('{not json');
  });
});

describe('htmlToText', () => {
  it('strips tags and keeps paragraphs on separate lines', () => {
    expect(htmlToText('<h1>Title</h1><p>One <strong>bold</strong> idea.</p><p>Another.</p>')).toBe(
      'Title\nOne bold idea.\nAnother.',
    );
  });

  it('decodes common entities', () => {
    expect(htmlToText('<p>Fish &amp; chips&nbsp;&lt;3 &#233;</p>')).toBe('Fish & chips <3 é');
  });

  it('drops code macros and CDATA, which are not how the person writes', () => {
    const html =
      '<p>Before</p><ac:structured-macro ac:name="code"><ac:plain-text-body><![CDATA[const x = 1;]]></ac:plain-text-body></ac:structured-macro><p>After</p>';

    expect(htmlToText(html)).toBe('Before\nAfter');
  });

  it('returns an empty string for a body with no text', () => {
    expect(htmlToText('<p> </p><br/>')).toBe('');
  });
});
