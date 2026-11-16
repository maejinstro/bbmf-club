// Native XCTest runner, restricted to this project's loopback fixture environment.
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync, chmodSync, openSync, closeSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import dotenv from 'dotenv';

const root = fileURLToPath(new URL('../../', import.meta.url));
const only = process.argv.slice(2).map(argument => {
  if (!/^--only=test[A-Za-z0-9]+$/.test(argument)) throw new Error('Argument attendu : --only=testNomDuScenario');
  return `-only-testing:AppUITests/IOSClosureUITests/${argument.slice('--only='.length)}`;
});
const env = dotenv.parse(readFileSync(resolve(root, 'backend/.env')));
if (env.DB_DATABASE !== 'club_local_20261109' || !['127.0.0.1','localhost','::1'].includes(env.DB_HOST)) {
  throw new Error('La recette exige la base fictive sur loopback.');
}
if (env.PUSH_NOTIFICATIONS_ENABLED === 'true' || env.ZEPTOMAIL_API_KEY) {
  throw new Error('Désactiver les fournisseurs externes pour cette recette locale.');
}
const credentials = JSON.parse(readFileSync(resolve(root, 'local/comptes-ios-qa.json'), 'utf8'));
if (!credentials.password || !credentials.accounts?.every(([name]) => /^ios(coach|staff|hybrid|player)$/.test(name))) {
  throw new Error('Comptes fictifs iOS indisponibles.');
}
const developer = process.env.DEVELOPER_DIR || '/Applications/Xcode.app/Contents/Developer';
if (!existsSync(resolve(developer, 'usr/bin/xcodebuild'))) throw new Error('Xcode complet requis ; définir DEVELOPER_DIR.');
const processEnv = { ...process.env, DEVELOPER_DIR: developer };
const devices = JSON.parse(execFileSync('/usr/bin/xcrun', ['simctl','list','devices','available','--json'], {env:processEnv,encoding:'utf8'}));
const booted = Object.values(devices.devices).flat().filter(device => device.state === 'Booted' && device.name.startsWith('iPhone'));
const device = process.env.IOS_QA_SIMULATOR
  ? booted.find(item => item.udid === process.env.IOS_QA_SIMULATOR)
  : booted.length === 1 ? booted[0] : undefined;
if (!device) throw new Error('Démarrer un seul iPhone simulé, ou choisir IOS_QA_SIMULATOR parmi les appareils démarrés.');

const assets = resolve(root, 'frontend/ios/App/App/public');
const javascript = readdirSync(assets).filter(name=>name.endsWith('.js')).map(name=>readFileSync(resolve(assets,name),'utf8')).join('\n');
if (!javascript.includes('https://127.0.0.1:9443/api/v1') || javascript.includes('bbmf-club.onrender.com')) {
  throw new Error('Assets non isolés : exécuter npm run mobile:ios:preview depuis frontend.');
}
const privateRoot = resolve(root, 'local/ios-xctest');
mkdirSync(privateRoot,{recursive:true,mode:0o700});
const tokenPath = resolve(privateRoot,'control-token');
if (!existsSync(tokenPath)) writeFileSync(tokenPath,randomBytes(32).toString('hex'),{mode:0o600});
const token = readFileSync(tokenPath,'utf8');
const run = resolve(privateRoot,`run-${new Date().toISOString().replace(/[:.]/g,'-')}`);
mkdirSync(run,{mode:0o700});
const faultPath = resolve(root,'local/ios-network.json');
function online() { writeFileSync(faultPath,JSON.stringify({mode:'online'})); }
function execute(args, logName) {
  const logPath=resolve(run,logName),fd=openSync(logPath,'w',0o600);
  let result;
  try { result=spawnSync('/usr/bin/xcodebuild',args,{cwd:root,env:processEnv,stdio:['ignore',fd,fd]}); }
  finally { closeSync(fd); }
  if (result.error || result.status !== 0) throw new Error(`Xcode a échoué ; consulter ${logPath}`);
}
function absoluteTestRoot(value, products) {
  if (typeof value === 'string') return value.replaceAll('__TESTROOT__',products);
  if (Array.isArray(value)) return value.map(item=>absoluteTestRoot(item,products));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,absoluteTestRoot(item,products)]));
  return value;
}
try {
  online();
  console.log('Compilation XCTest pour le seul simulateur démarré.');
  execute(['-quiet','-jobs','2','-project','frontend/ios/App/App.xcodeproj','-scheme','AppClosure',
    '-configuration','Debug','-destination',`platform=iOS Simulator,id=${device.udid}`,
    '-derivedDataPath','tmp/xcode-derived-data','ONLY_ACTIVE_ARCH=YES','COMPILER_INDEX_STORE_ENABLE=NO',
    'CODE_SIGNING_ALLOWED=NO','build-for-testing'],'build.log');
  const products=resolve(root,'tmp/xcode-derived-data/Build/Products');
  const plans=readdirSync(products).filter(name=>name.startsWith('AppClosure_')&&name.endsWith('.xctestrun'));
  if (plans.length !== 1) throw new Error('Plusieurs plans XCTest : conserver celui du simulateur courant dans les produits de build.');
  const raw=JSON.parse(execFileSync('/usr/bin/plutil',['-convert','json','-o','-',resolve(products,plans[0])],{encoding:'utf8'}));
  const plan=absoluteTestRoot(raw,products);
  if (!plan.AppUITests) throw new Error('Cible AppUITests absente du plan généré.');
  Object.assign(plan.AppUITests.EnvironmentVariables,{IOS_QA_PASSWORD:credentials.password,IOS_QA_CONTROL_TOKEN:token});
  Object.assign(plan.AppUITests,{TestLanguage:'fr',TestRegion:'BE',TestTimeoutsEnabled:true,
    DefaultTestExecutionTimeAllowance:180,MaximumTestExecutionTimeAllowance:300,
    SystemAttachmentLifetime:'keepNever',UserAttachmentLifetime:'keepAlways'});
  const planPath=resolve(run,'closure.xctestrun');
  writeFileSync(planPath,execFileSync('/usr/bin/plutil',['-convert','xml1','-o','-','-'],{input:JSON.stringify(plan)}),{mode:0o600});
  chmodSync(planPath,0o600);
  console.log('Exécution des parcours natifs, rôles, réseau et rotations.');
  execute(['test-without-building','-xctestrun',planPath,'-destination',`platform=iOS Simulator,id=${device.udid}`,
    '-parallel-testing-enabled','NO','-resultBundlePath',resolve(run,'results.xcresult'),...only],'tests.log');
  console.log(`Suite native réussie. Résultats privés : ${run}`);
} finally { online(); }
