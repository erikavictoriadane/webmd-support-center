import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const manifestCandidates = [
  path.join(rootDir, 'support-center/assets/dist/.vite/manifest.json'),
  path.join(rootDir, 'support-center/assets/dist/manifest.json'),
];
const adminManifestCandidates = [
  path.join(rootDir, 'support-center/assets/admin/dist/.vite/manifest.json'),
  path.join(rootDir, 'support-center/assets/admin/dist/manifest.json'),
];

const hasManifest = manifestCandidates.some((candidate) => fs.existsSync(candidate));
const hasAdminManifest = adminManifestCandidates.some((candidate) => fs.existsSync(candidate));
if (!hasManifest || !hasAdminManifest) {
  console.error('Error: Built Vite manifests not found. Run `npm run build:all` first.');
  process.exit(1);
}

const outDir = path.join(rootDir, 'dist');
const zipPath = path.join(outDir, 'support-center.zip');

fs.mkdirSync(outDir, { recursive: true });
if (fs.existsSync(zipPath)) {
  fs.unlinkSync(zipPath);
}

execFileSync(
  'zip',
  ['-r', zipPath, 'support-center', '-x', '*.DS_Store', '*__MACOSX*', '*.map'],
  { cwd: rootDir, stdio: 'inherit' }
);

const stats = fs.statSync(zipPath);
console.log(`Packaged ${zipPath} (${(stats.size / 1024).toFixed(1)} KB)`);
