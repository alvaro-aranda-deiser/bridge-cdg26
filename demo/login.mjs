// Opens a browser with its own profile so you sign in to Atlassian once.
// Close the window yourself when Jira has loaded: the session stays in demo/.auth/profile (git-ignored).
import { chromium } from 'playwright';
import { CHROMIUM, PROFILE_DIR, SITE, VIEWPORT } from './config.mjs';

const context = await chromium.launchPersistentContext(PROFILE_DIR, {
  executablePath: CHROMIUM,
  headless: false,
  viewport: VIEWPORT,
});
const page = context.pages()[0] ?? (await context.newPage());
await page.goto(`${SITE}/jira/for-you`);
console.log('Sign in to Atlassian in the window. When Jira has loaded, CLOSE THE WINDOW.');
await new Promise((resolve) => context.on('close', resolve));
console.log('Window closed: the session is kept in the profile.');
