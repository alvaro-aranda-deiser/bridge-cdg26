// Drives the browser through every scene and records it. Narration lengths come from `npm run voice`.
//   DRY=1 node record.mjs   -> quick rehearsal: no video, no waiting for the voice, one screenshot per scene
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { BRIDGE_URL, CHROMIUM, OUT_DIR, PROFILE_DIR, VIEWPORT } from './config.mjs';
import { installCards, sleep, waitBridgeFrame } from './lib.mjs';
import { scenes } from './scenes.mjs';

const dry = process.env.DRY === '1';
const LEAD_MS = 400;
const TAIL_MS = 900;
const durations = JSON.parse(readFileSync(`${OUT_DIR}/durations.json`, 'utf8'));
mkdirSync(`${OUT_DIR}/video`, { recursive: true });
mkdirSync(`${OUT_DIR}/shots`, { recursive: true });

const context = await chromium.launchPersistentContext(PROFILE_DIR, {
  executablePath: CHROMIUM,
  headless: true,
  viewport: VIEWPORT,
  deviceScaleFactor: 1,
  ...(dry ? {} : { recordVideo: { dir: `${OUT_DIR}/video`, size: VIEWPORT } }),
});
for (const stale of context.pages()) await stale.close();

const pageStart = Date.now();
const page = await context.newPage();
await installCards(page);
await page.goto(BRIDGE_URL, { waitUntil: 'load' });
await (await waitBridgeFrame(page)).locator('.person-name').first().waitFor({ timeout: 60_000 });
await page.getByRole('button', { name: 'Only necessary' }).click({ timeout: 2000 }).catch(() => {});
await sleep(500);

const offsets = {};
try {
  for (const [index, scene] of scenes.entries()) {
    const startedAt = Date.now();
    offsets[scene.id] = { index, offsetMs: startedAt - pageStart, leadMs: LEAD_MS };
    console.log(`▶ ${scene.id}`);
    const minimum = dry ? 0 : LEAD_MS + durations[scene.id].seconds * 1000 + TAIL_MS;
    await Promise.all([scene.run({ page }), sleep(minimum)]);
    if (dry) await page.screenshot({ path: `${OUT_DIR}/shots/${String(index).padStart(2, '0')}-${scene.id}.png` });
  }
} catch (error) {
  await page.screenshot({ path: `${OUT_DIR}/shots/FAILED.png` }).catch(() => {});
  console.error('Scene failed:', error.message.split('\n')[0]);
  await context.close();
  process.exit(1);
}

const video = page.video();
await context.close();
if (video) {
  renameSync(await video.path(), `${OUT_DIR}/raw.webm`);
  writeFileSync(`${OUT_DIR}/offsets.json`, JSON.stringify(offsets, null, 2));
  console.log('Recorded out/raw.webm');
} else {
  console.log('Rehearsal finished: see out/shots');
}
