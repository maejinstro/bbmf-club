import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

const requiredNode = readFileSync(new URL('./.node-version', import.meta.url), 'utf8').trim();
console.log(`Node.js effective: ${process.version}; required: v${requiredNode}`);
if (process.versions.node !== requiredNode) {
  throw new Error(`Set NODE_VERSION=${requiredNode} before building on Render.`);
}

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
for (const directory of ['frontend', 'backend']) {
  const cwd = fileURLToPath(new URL(`./${directory}/`, import.meta.url));
  for (const args of [['ci', '--include=dev'], ['run', 'build']]) {
    const result = spawnSync(npm, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
}
