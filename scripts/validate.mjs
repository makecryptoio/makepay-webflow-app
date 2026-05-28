import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.cwd();

const requiredFiles = [
  'README.md',
  'package.json',
  'webflow-app.json',
  'src/server/app.js',
  'src/server/makepay.js',
  'src/designer/index.html',
  'src/designer/main.js',
  'src/designer/embed.js',
  'src/designer/styles.css',
  'test/makepay.test.js',
  'docs/SETUP.md',
  'docs/ROADMAP.md',
  'docs/REPOSITORY_PROTECTION.md',
  'SECURITY.md',
  'CONTRIBUTING.md',
  '.github/workflows/validate.yml',
  '.github/dependabot.yml',
];

const forbidden = [
  new RegExp('Jo' + 'zef', 'i'),
  new RegExp('orange' + 'btc', 'i'),
  new RegExp('vcp' + '_[A-Za-z0-9]+'),
  new RegExp('sbp' + '_[A-Za-z0-9]+'),
  new RegExp('Payments' + '2025'),
];

function walk(dir) {
  const entries = [];
  for (const name of readdirSync(dir)) {
    if (['.git', 'node_modules', 'dist'].includes(name)) {
      continue;
    }
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) {
      entries.push(...walk(path));
    } else {
      entries.push(path);
    }
  }
  return entries;
}

for (const file of requiredFiles) {
  if (!existsSync(join(root, file))) {
    throw new Error(`Missing required file: ${file}`);
  }
}

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
if (pkg.name !== '@makepay/webflow-app') {
  throw new Error('Unexpected package name.');
}

const app = JSON.parse(readFileSync(join(root, 'webflow-app.json'), 'utf8'));
if (app.type !== 'designer_extension') {
  throw new Error('Webflow app blueprint must describe a Designer Extension.');
}

const server = readFileSync(join(root, 'src/server/makepay.js'), 'utf8');
for (const needle of ['X-MakeCrypto-Key-Id', 'X-MakeCrypto-Key-Secret', 'verifyWebhookSignature']) {
  if (!server.includes(needle)) {
    throw new Error(`Server helper is missing ${needle}`);
  }
}

for (const path of walk(root)) {
  const rel = relative(root, path);
  if (/\.(png|jpg|jpeg|gif|webp|zip|tar|gz)$/i.test(rel)) {
    continue;
  }
  const content = readFileSync(path, 'utf8');
  for (const pattern of forbidden) {
    if (pattern.test(content)) {
      throw new Error(`Forbidden identifier or secret-like value found in ${rel}`);
    }
  }
}

console.log('MakePay Webflow app validation passed.');

