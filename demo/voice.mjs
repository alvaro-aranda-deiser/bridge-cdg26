// Turns each scene's narration into audio with the macOS `say` voice and measures how long it lasts.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { OUT_DIR, VOICE, VOICE_RATE } from './config.mjs';
import { scenes } from './scenes.mjs';

const dir = `${OUT_DIR}/audio`;
mkdirSync(dir, { recursive: true });
const durations = {};
for (const [index, scene] of scenes.entries()) {
  const file = `${dir}/${String(index).padStart(2, '0')}-${scene.id}.aiff`;
  execFileSync('say', ['-v', VOICE, '-r', String(VOICE_RATE), '-o', file, scene.narration]);
  const seconds = Number(
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim(),
  );
  durations[scene.id] = { file, seconds };
  console.log(`${scene.id.padEnd(14)} ${seconds.toFixed(1)}s`);
}
writeFileSync(`${OUT_DIR}/durations.json`, JSON.stringify(durations, null, 2));
const total = Object.values(durations).reduce((sum, d) => sum + d.seconds, 0);
console.log(`Narration total: ${Math.floor(total / 60)} min ${Math.round(total % 60)} s`);
