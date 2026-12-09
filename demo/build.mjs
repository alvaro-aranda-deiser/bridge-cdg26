// Mixes the recording with the narration: each voice clip starts at the moment its scene began.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { OUT_DIR } from './config.mjs';

const offsets = JSON.parse(readFileSync(`${OUT_DIR}/offsets.json`, 'utf8'));
const durations = JSON.parse(readFileSync(`${OUT_DIR}/durations.json`, 'utf8'));
const ids = Object.keys(offsets);
const first = offsets[ids[0]].offsetMs;

const inputs = ['-ss', (first / 1000).toFixed(3), '-i', `${OUT_DIR}/raw.webm`];
const filters = [];
ids.forEach((id, i) => {
  inputs.push('-i', durations[id].file);
  const delay = Math.round(offsets[id].offsetMs - first + offsets[id].leadMs);
  filters.push(`[${i + 1}:a]adelay=${delay}|${delay}[a${i}]`);
});
filters.push(`${ids.map((_, i) => `[a${i}]`).join('')}amix=inputs=${ids.length}:normalize=0[aout]`);

execFileSync(
  'ffmpeg',
  ['-y', ...inputs, '-filter_complex', filters.join(';'), '-map', '0:v', '-map', '[aout]',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-r', '30', '-c:a', 'aac', '-b:a', '160k', '-shortest',
    `${OUT_DIR}/bridge-demo.mp4`],
  { stdio: 'inherit' },
);
console.log('Built out/bridge-demo.mp4');
