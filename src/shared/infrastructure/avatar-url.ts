/**
 * Jira hands out 48 px avatars, which look soft on the big profile picture. Atlassian only serves some sizes (128
 * and 256 work; others, like 192, answer with a grey placeholder), so this is one of those.
 */
const SHARP_SIZE = 128;

/**
 * The same avatar at a larger size. Atlassian avatars carry their size as the last path segment and Gravatar takes
 * an `s` parameter; any other address is returned as it came.
 */
export function sharpAvatarUrl(url: string | undefined): string | undefined {
  if (!url) return url;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  if (parsed.hostname.endsWith('atl-paas.net') && /\/\d+$/.test(parsed.pathname)) {
    parsed.pathname = parsed.pathname.replace(/\/\d+$/, `/${SHARP_SIZE}`);
    return parsed.toString();
  }
  if (parsed.hostname.endsWith('gravatar.com')) {
    parsed.searchParams.set('s', String(SHARP_SIZE));
    return parsed.toString();
  }
  return url;
}
