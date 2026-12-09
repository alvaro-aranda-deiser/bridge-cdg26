import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = dirname(fileURLToPath(import.meta.url));
export const PROFILE_DIR = join(HERE, '.auth', 'profile');
export const OUT_DIR = join(HERE, 'out');

/** Chromium already cached by Playwright, so nothing has to be downloaded. */
export const CHROMIUM = join(
  homedir(),
  'Library/Caches/ms-playwright/chromium-1179/chrome-mac/Chromium.app/Contents/MacOS/Chromium',
);

export const SITE = 'https://one-atlas-aklz.atlassian.net';
const APP = 'e71a6bd9-4561-4704-9589-3ef2958c9131';
const ENV = '4bfd8501-26b7-462b-a2eb-c4a62403dd25';
export const BRIDGE_URL = `${SITE}/jira/apps/${APP}/${ENV}`;
export const ACCESS_URL = `${SITE}/jira/settings/apps/${APP}/${ENV}`;
export const VIEWPORT = { width: 1440, height: 900 };
export const VOICE = 'Daniel';
/** Words per minute for `say`: a little slower than the default so a demo is easy to follow. */
export const VOICE_RATE = 170;
