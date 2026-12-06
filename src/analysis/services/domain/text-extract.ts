/** Pure helpers that turn what the Graph returns into plain text, and a date into the Graph's lookback format. */

const DAY_MS = 86_400_000;
const FAR_PAST = 'P3650D';

/** The Graph's `since` is an ISO-8601 duration back from now, not a date. Day granularity, one day of margin. */
export function sinceDuration(since: Date | undefined, now: Date): string {
  if (!since) return FAR_PAST;
  const days = Math.max(1, Math.ceil((now.getTime() - since.getTime()) / DAY_MS) + 1);
  return `P${days}D`;
}

/** Comment bodies may come as plain text or as an Atlassian document (JSON): this returns the text either way. */
export function plainText(content: string): string {
  const trimmed = content.trim();
  if (!trimmed.startsWith('{')) return trimmed;
  try {
    const parts: string[] = [];
    const walk = (node: unknown): void => {
      if (!node || typeof node !== 'object') return;
      const record = node as { text?: unknown; content?: unknown };
      if (typeof record.text === 'string') parts.push(record.text);
      if (Array.isArray(record.content)) record.content.forEach(walk);
    };
    walk(JSON.parse(trimmed));
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  } catch {
    return trimmed;
  }
}

const ENTITIES: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/**
 * Plain text of a Confluence storage-format body (XHTML with macros). Code and preformatted macros are dropped:
 * they are not how the person writes. Headings and paragraphs become separate lines of text.
 */
export function htmlToText(html: string): string {
  return html
    .replace(/<ac:structured-macro[^>]*ac:name="(?:code|noformat)"[\s\S]*?<\/ac:structured-macro>/gi, ' ')
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, ' ')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|li|h[1-6]|tr|div|blockquote)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&([a-z]+);/gi, (match, name: string) => ENTITIES[name.toLowerCase()] ?? match)
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();
}
