import { describe, expect, it } from 'vitest';
import { sharpAvatarUrl } from '../../src/shared/infrastructure/avatar-url';

const ATLASSIAN = 'https://avatar-management--avatars.us-west-2.prod.public.atl-paas.net/557058:abc/0bb42c10-8bf0/48';
const GRAVATAR =
  'https://secure.gravatar.com/avatar/d61912f2948b7b346ff176d695dc7bd5?d=https%3A%2F%2Favatar-management--avatars.us-west-2.prod.public.atl-paas.net%2Finitials%2FBP-3.png';

describe('sharpAvatarUrl', () => {
  it('asks Atlassian avatars for a larger size', () => {
    expect(sharpAvatarUrl(ATLASSIAN)).toBe(ATLASSIAN.replace(/\/48$/, '/128'));
  });

  it('asks Gravatar for a larger size and keeps its fallback image', () => {
    const url = new URL(sharpAvatarUrl(GRAVATAR)!);
    expect(url.searchParams.get('s')).toBe('128');
    expect(url.searchParams.get('d')).toContain('initials');
  });

  it('leaves any other address untouched', () => {
    expect(sharpAvatarUrl('https://example.com/me.png')).toBe('https://example.com/me.png');
    expect(sharpAvatarUrl('not a url')).toBe('not a url');
  });

  it('passes through a missing avatar', () => {
    expect(sharpAvatarUrl(undefined)).toBeUndefined();
  });
});
