import { VIEWPORT } from './config.mjs';

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The Custom UI lives in an iframe served from atlassian-dev.net. */
export function bridgeFrame(page) {
  const frame = page.frames().find((candidate) => candidate.url().includes('atlassian-dev.net'));
  if (!frame) throw new Error('The Bridge frame is not loaded');
  return frame;
}

/** Waits for the Bridge iframe to exist (it appears a moment after the Jira page loads). */
export async function waitBridgeFrame(page, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      return bridgeFrame(page);
    } catch {
      await sleep(500);
    }
  }
  throw new Error('The Bridge frame never loaded');
}

const CARD_STYLE = `
  position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;
  gap:28px;background:radial-gradient(circle at 30% 20%,#1f3a8a 0%,#111827 60%);color:#fff;text-align:center;
  font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;transition:opacity .7s ease;padding:0 120px;`;

/** Source of the code that paints a full-screen card; it also runs on every new document (see `showCard`). */
const PAINT = `(card) => {
  const paint = () => {
    if (!document.body) return requestAnimationFrame(paint);
    let el = document.getElementById('bridge-card');
    if (!el) { el = document.createElement('div'); el.id = 'bridge-card'; document.body.append(el); }
    el.setAttribute('style', ${JSON.stringify(CARD_STYLE)});
    el.innerHTML = '<div style="font-size:' + (card.big ? 96 : 56) + 'px;font-weight:700;letter-spacing:-1px;line-height:1.15">' + card.title + '</div>'
      + (card.lines || []).map((line) => '<div style="font-size:30px;opacity:.9;max-width:1000px;line-height:1.35">' + line + '</div>').join('');
    el.style.opacity = '1';
  };
  paint();
}`;

export async function installCards(page) {
  await page.addInitScript(`(() => {
    const raw = sessionStorage.getItem('bridgeCard');
    if (raw) (${PAINT})(JSON.parse(raw));
  })()`);
}

/** A full-screen title card laid over whatever the page is loading underneath, kept across navigations. */
export async function showCard(page, card) {
  await page.evaluate(`sessionStorage.setItem('bridgeCard', ${JSON.stringify(JSON.stringify(card))})`);
  await page.evaluate(`(${PAINT})(${JSON.stringify(card)})`);
}

export async function hideCard(page) {
  await page.evaluate(`sessionStorage.removeItem('bridgeCard'); const el = document.getElementById('bridge-card'); if (el) { el.style.opacity = '0'; setTimeout(() => el.remove(), 800); }`);
  await sleep(800);
}

/** Wheel the page down (negative: up) in small steps so the video shows a smooth scroll. */
export async function scrollBy(page, pixels, ms = 1500) {
  const steps = Math.max(1, Math.round(ms / 50));
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2);
  for (let i = 0; i < steps; i += 1) {
    await page.mouse.wheel(0, pixels / steps);
    await sleep(ms / steps);
  }
}

/** Pulses an outline around an element inside the Bridge frame so the viewer knows where to look. */
export async function highlight(locator, ms = 2200) {
  await locator.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {});
  await locator.evaluate((el, duration) => {
    const previous = el.style.cssText;
    el.style.transition = 'box-shadow .4s ease, outline-color .4s ease';
    el.style.outline = '3px solid #2563eb';
    el.style.outlineOffset = '4px';
    el.style.borderRadius = el.style.borderRadius || '8px';
    el.style.boxShadow = '0 0 0 8px rgba(37,99,235,.18)';
    setTimeout(() => { el.style.cssText = previous; }, duration);
  }, ms, { timeout: 4000 }).catch(() => console.warn('highlight: element not found'));
}
