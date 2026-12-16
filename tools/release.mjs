// npm run release [major|minor|patch]: runs every test, lists the files to save offline, and bumps the version.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const run = (c) => execSync(c, { stdio: 'inherit' });
const step = { major: 0, minor: 1, patch: 2 }[process.argv[2] || 'patch'];
run('node tools/update-precache.mjs');
run('npm run test:unit');
run('npx playwright test');
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const v = pkg.version.split('.').map(Number).map((n, i) => (i === step ? n + 1 : i > step ? 0 : n)).join('.');
pkg.version = v;
writeFileSync('package.json', `${JSON.stringify(pkg, null, 2)}\n`);
writeFileSync('sw.js', readFileSync('sw.js', 'utf8').replace(/CACHE_VERSION = '[^']+'/, `CACHE_VERSION = '${v}'`));
console.log(`Version ${v} is ready. Commit and push to publish.`);
