import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const platform = process.argv[2];
const checkOnly = process.argv.includes('--check');
function run(script, args) {
  const result = spawnSync(process.execPath, [resolve(root, script), ...args],
    { cwd: root, stdio: 'inherit', windowsHide: true });
  if (result.error || result.status !== 0) throw new Error(`Commande echouee : ${script}`);
}
try {
  if (!['android', 'ios'].includes(platform)) throw new Error('Plateforme attendue : android ou ios.');
  const wanted = readFileSync(resolve(root, '../.node-version'), 'utf8').trim();
  if (process.versions.node !== wanted) throw new Error(`Node ${wanted} requis.`);
  const config = JSON.parse(readFileSync(resolve(root, 'capacitor.config.json'), 'utf8'));
  if (config.server?.url) throw new Error('Le paquet doit embarquer les fichiers web, sans server.url.');
  const core = JSON.parse(readFileSync(resolve(root, 'node_modules/@capacitor/core/package.json'), 'utf8'));
  const nativePackage = resolve(root, `node_modules/@capacitor/${platform}/package.json`);
  if (!existsSync(nativePackage)) throw new Error(`Installer @capacitor/${platform}@${core.version} avant de preparer cette plateforme.`);
  const native = JSON.parse(readFileSync(nativePackage, 'utf8'));
  const cli = JSON.parse(readFileSync(resolve(root, 'node_modules/@capacitor/cli/package.json'), 'utf8'));
  if (native.version !== core.version || cli.version !== core.version) throw new Error('Versions Capacitor core/cli/plateforme differentes.');
  if (platform === 'ios' && process.platform !== 'darwin') throw new Error('Executer la preparation iOS sur le Mac avec Xcode.');
  const cliScript = `node_modules/@capacitor/cli/${typeof cli.bin === 'string' ? cli.bin : cli.bin.cap}`;
  if (!existsSync(resolve(root, cliScript))) throw new Error('CLI Capacitor introuvable.');
  if (checkOnly) {
    console.log(`Prerequis JavaScript ${platform} valides ; outils natifs et authentification non verifies.`);
    process.exit(0);
  }
  run('node_modules/@angular/cli/bin/ng.js', ['build', '--configuration', 'production,mobile']);
  if (!existsSync(resolve(root, config.webDir, 'index.html'))) throw new Error('Bundle mobile introuvable.');
  if (!existsSync(resolve(root, platform))) run(cliScript, ['add', platform]);
  run(cliScript, ['sync', platform]);
  console.log(`Projet ${platform} prepare. Compiler et tester dans ${platform === 'ios' ? 'Xcode' : 'Android Studio'}. Aucune session native ni notification validee.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
