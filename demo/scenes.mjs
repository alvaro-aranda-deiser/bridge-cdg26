import { ACCESS_URL, BRIDGE_URL } from './config.mjs';
import { bridgeFrame, hideCard, highlight, scrollBy, showCard, sleep, waitBridgeFrame } from './lib.mjs';

/**
 * The demo, scene by scene. `narration` is what the voice says; `run` drives the browser while it talks.
 * Each scene lasts at least as long as its narration (see record.mjs), so `run` only has to do the actions.
 */
export const scenes = [
  {
    id: 'title',
    narration: 'Bridge. Say the right thing, the way each person needs to hear it.',
    async run({ page }) {
      await showCard(page, { big: true, title: 'Bridge', lines: ['Say it the way they need to hear it'] });
    },
  },
  {
    id: 'problem',
    narration:
      'Every team has the same problem. The message is right, but it lands wrong. A direct colleague gets a long story. A careful one gets a vague request. Bridge helps you adapt each message to the person who will read it, using the DISC communication styles.',
    async run({ page }) {
      await showCard(page, {
        title: 'Same message. Different people.',
        lines: ['A direct colleague gets a long story.', 'A careful one gets a vague request.', 'Bridge adapts the message to the reader.'],
      });
    },
  },
  {
    id: 'people',
    narration:
      'This is Bridge, inside Jira. Every teammate has a communication profile: a score for each of the four DISC styles, Dominance, Influence, Steadiness and Conscientiousness. You see the predominant style, and how confident Bridge is. Bridge advises on how to communicate. It never ranks or scores people.',
    async run({ page }) {
      await hideCard(page);
      if (await page.getByText('Recommended for your team').first().isVisible().catch(() => false)) {
        await page.mouse.click(28, 28);
        await sleep(1000);
      }
      const frame = bridgeFrame(page);
      await highlight(frame.getByText('Predominant', { exact: true }).first(), 2600);
      await sleep(3000);
      await highlight(frame.getByText('Confidence', { exact: true }).first(), 2600);
    },
  },
  {
    id: 'alana-source',
    narration:
      'Let us open Alana. Her profile was built by the AI from the texts she writes at work. Bridge shows exactly where they come from, here twenty four Confluence pages, and how reliable the profile is: high confidence. The wheel shows her style at a glance.',
    async run({ page }) {
      const frame = bridgeFrame(page);
      await frame.locator('.person-name', { hasText: 'Alana Grant' }).click();
      await sleep(2500);
      await highlight(frame.getByRole('heading', { name: 'DISC profile' }).locator('..'), 3000);
      await sleep(3500);
      await highlight(frame.getByRole('heading', { name: 'What this profile is based on' }).locator('..'), 3500);
    },
  },
  {
    id: 'alana-advice',
    narration:
      'Now the part that matters: how to communicate with her. Her style is Conscientiousness. Bridge says what she values, what to do, and what to avoid. Be precise, give data and structure, leave time to verify. Do not be vague, and do not push for a quick decision. Advice you can apply to your next message in seconds.',
    async run({ page }) {
      const frame = bridgeFrame(page);
      await scrollBy(page, 330, 1800);
      await highlight(frame.locator('.style-pill').first(), 2600);
      await sleep(2800);
      await highlight(frame.locator('.do-title').first(), 3000);
      await sleep(3200);
      await highlight(frame.locator('.avoid-title').first(), 3000);
    },
  },
  {
    id: 'cassi',
    narration:
      'Not everyone has a single style. Cassi combines Influence and Dominance, so Bridge shows the advice for both. Her profile was set by hand, and when a profile is manual, the AI leaves it alone.',
    async run({ page }) {
      const frame = bridgeFrame(page);
      await scrollBy(page, -800, 800);
      await frame.locator('button', { hasText: /^\s*←?\s*People\s*$/ }).first().click();
      await sleep(1500);
      await frame.locator('.person-name', { hasText: 'Cassi Owens' }).click();
      await sleep(2500);
      await scrollBy(page, 250, 1400);
      await highlight(frame.locator('.style-pill').first(), 2500);
      await sleep(2500);
      await highlight(frame.locator('.style-pill').nth(1), 2500);
    },
  },
  {
    id: 'customers',
    narration:
      'Service agents get the same for customers, in the Customers tab. It starts in manual mode, ready for when there is customer data.',
    async run({ page }) {
      const frame = bridgeFrame(page);
      await scrollBy(page, -800, 800);
      await frame.getByRole('tab', { name: 'Customers' }).click();
      await sleep(2500);
    },
  },
  {
    id: 'progress',
    narration:
      'My progress shows how you adapt your messages over time, as simple counters. Bridge never stores the text you write.',
    async run({ page }) {
      const frame = bridgeFrame(page);
      await frame.getByRole('tab', { name: 'My progress' }).click();
      await sleep(2000);
    },
  },
  {
    id: 'coach',
    narration:
      'And you do not even need to open Bridge. Ask Bridge Coach, in Rovo, how to approach Cassi for a quick decision. It reads her profile and answers with advice for this exact situation.',
    async run({ page }) {
      await page.getByRole('button', { name: /Ask Rovo/ }).first().click();
      await sleep(2500);
      await page.mouse.click(1100, 87);
      await sleep(800);
      await page.getByPlaceholder('Search agents').fill('Bridge');
      await sleep(1500);
      await page.getByText('Bridge Coach', { exact: true }).filter({ visible: true }).first().click();
      await sleep(2500);
      const box = page.getByRole('textbox').last();
      await box.click();
      await page.keyboard.type('How should I ask Cassi Owens for a quick decision?', { delay: 45 });
      await sleep(400);
      await page.keyboard.press('Enter');
      await page.getByText(/Structure/).first().waitFor({ timeout: 90_000 });
      await sleep(3000);
    },
  },
  {
    id: 'settings',
    narration:
      'Now, how it is configured. In Settings, Bridge admins switch on AI analysis. Bridge reads only written text, through the Teamwork Graph, and never stores it. Admins choose which sources are read, and can run the analysis on demand.',
    async run({ page }) {
      await page.keyboard.press('Escape');
      await showCard(page, { title: 'Settings', lines: ['How Bridge is configured'] });
      await page.goto(BRIDGE_URL, { waitUntil: 'load' });
      const frame = await waitBridgeFrame(page);
      await frame.locator('.person-name').first().waitFor({ timeout: 60_000 });
      await hideCard(page);
      await frame.getByRole('tab', { name: 'Settings' }).click();
      await sleep(2500);
      await highlight(frame.getByRole('heading', { name: 'AI analysis' }).locator('..'), 3500);
      await sleep(3000);
      await scrollBy(page, 360, 1500);
      await frame.locator('summary', { hasText: 'How it works' }).click();
      await sleep(1500);
      await scrollBy(page, 400, 1800);
    },
  },
  {
    id: 'access',
    narration:
      'Access is a Jira admin page. Admins choose which Jira groups can administer Bridge, and which can use it. Out of the box it starts with sensible defaults, so Bridge works from the first minute.',
    async run({ page }) {
      await showCard(page, { title: 'Access', lines: ['A Jira admin page'] });
      await page.goto(ACCESS_URL, { waitUntil: 'load' });
      await sleep(4500);
      await hideCard(page);
    },
  },
  {
    id: 'closing',
    narration: 'Bridge. Adapt every message to the person who reads it.',
    async run({ page }) {
      await showCard(page, { big: true, title: 'Bridge', lines: ['Adapt every message to the person who reads it'] });
    },
  },
];
