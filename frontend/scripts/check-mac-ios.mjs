// Read-only preflight. No install, sudo, signing, project generation or deployment.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

if (process.argv.includes('--help')) {
  console.log('Depuis frontend : node scripts/check-mac-ios.mjs');
  console.log('Controle macOS, Xcode, runtimes iOS et versions Node/Capacitor. Aucune modification.');
  process.exit(0);
}
if (process.platform !== 'darwin') {
  console.error('Controle reserve au Mac. Aucun prerequis macOS/iOS valide depuis ce poste.');
  process.exit(2);
}
const frontend = fileURLToPath(new URL('../', import.meta.url));
const report = { checkedAt: new Date().toISOString(), mode: 'read-only', checks: [], warnings: [] };
function check(name, passed, detail) { report.checks.push({ name, passed, detail }); }
function run(file, args) {
  try { return execFileSync(file, args, { encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'pipe'] }).trim(); }
  catch { return null; }
}
const wanted = readFileSync(resolve(frontend, '../.node-version'), 'utf8').trim();
check('Node', process.versions.node === wanted, `requis=${wanted}, actuel=${process.versions.node}`);
const model = run('/usr/sbin/sysctl', ['-n', 'hw.model']);
const macOS = run('/usr/bin/sw_vers', ['-productVersion']);
const arch = run('/usr/bin/uname', ['-m']);
const memory = Number(run('/usr/sbin/sysctl', ['-n', 'hw.memsize']));
const [major, minor] = (macOS ?? '').split('.').map(Number);
check('macOS minimum pour Xcode 26.0', major > 15 || (major === 15 && minor >= 6), macOS ?? 'indisponible');
check('Modele et architecture lus', !!model && !!arch, `${model ?? '?'} / ${arch ?? '?'}`);
if (memory && memory <= 8 * 1024 ** 3) report.warnings.push('8 Go de RAM ou moins : utiliser un seul simulateur ; performances a mesurer, pas un blocage de compatibilite.');
const selected = run('/usr/bin/xcode-select', ['-p']);
check('Xcode complet selectionne', !!selected && selected.endsWith('/Contents/Developer'), selected ?? 'indisponible');
const xcode = run('/usr/bin/xcodebuild', ['-version']);
const version = xcode?.match(/^Xcode (\d+(?:\.\d+)*)/m)?.[1];
check('Xcode 26 minimum accessible', !!version && Number(version.split('.')[0]) >= 26, version ?? 'indisponible ou premiere ouverture/licence non terminee');
if (major === 15 && version) {
  const [xMajor, xMinor = 0] = version.split('.').map(Number);
  check('Compatibilite Xcode avec Sequoia documentee', xMajor === 26 && xMinor <= 3,
    'Sous Sequoia, utiliser une version Xcode 26.0 a 26.3 suivant la matrice Apple ; recontroler avant de changer.');
}
const runtimeText = run('/usr/bin/xcrun', ['simctl', 'list', 'runtimes', '--json']);
let runtimes = [];
try { runtimes = JSON.parse(runtimeText ?? '{}').runtimes ?? []; } catch {}
const ios = runtimes.filter(r => r.isAvailable && r.identifier?.includes('.iOS-'));
check('Runtime simulateur iOS disponible', ios.length > 0, ios.map(r => `${r.name} (${r.version})`).join(', ') || 'aucun runtime disponible');
for (const [name, versionWanted] of Object.entries({ '@capacitor/core': '8.6.0', '@capacitor/cli': '8.6.0', '@capacitor/ios': '8.6.0', '@capacitor/push-notifications': '8.1.3' })) {
  let actual;
  try { actual = JSON.parse(readFileSync(resolve(frontend, 'node_modules', name, 'package.json'), 'utf8')).version; } catch {}
  check(name, actual === versionWanted, actual ? `requis=${versionWanted}, actuel=${actual}` : 'absent : npm ci depuis frontend');
}
const config = JSON.parse(readFileSync(resolve(frontend, 'capacitor.config.json'), 'utf8'));
check('Identifiant natif et assets embarques', config.appId === 'be.bbmf.club' && !config.server?.url && config.webDir === 'dist/mobile/browser', 'be.bbmf.club ; aucun server.url attendu');
report.warnings.push(existsSync(resolve(frontend, 'ios')) ? 'Projet ios present : inspecter ses modifications avant sync.' : 'Projet ios absent : le generer ensuite sur le Mac avec npm run mobile:ios.');
report.warnings.push('La configuration mobile actuelle cible Render. Verifier la cible et le compte de test avant toute ecriture.');
report.warnings.push('Ce controle ne valide ni signature, ni acces APNs, ni reception push, ni sessions natives.');
report.passed = report.checks.every(c => c.passed);
console.log(JSON.stringify(report, null, 2));
process.exitCode = report.passed ? 0 : 1;
