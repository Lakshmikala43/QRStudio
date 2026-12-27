import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const OUT_ZIP = path.resolve(process.cwd(), 'qr-studio-extension-v1.0.0.zip');

if (!fs.existsSync(DIST_DIR)) {
  console.error('dist/ directory not found. Run npm run build first.');
  process.exit(1);
}

const manifestPath = path.join(DIST_DIR, 'manifest.json');
if (!fs.existsSync(manifestPath)) {
  console.error('dist/manifest.json not found!');
  process.exit(1);
}

const zip = new JSZip();

function addFolder(absDir, relDir = '') {
  const entries = fs.readdirSync(absDir, { withFileTypes: true });
  for (const entry of entries) {
    const absPath = path.join(absDir, entry.name);
    const relPath = relDir ? `${relDir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      addFolder(absPath, relPath);
    } else if (entry.isFile()) {
      zip.file(relPath, fs.readFileSync(absPath));
    }
  }
}

addFolder(DIST_DIR);

const buffer = await zip.generateAsync({
  type: 'nodebuffer',
  compression: 'DEFLATE',
  compressionOptions: { level: 9 },
});

fs.writeFileSync(OUT_ZIP, buffer);
console.log(`Packaged ${OUT_ZIP} (${(buffer.length / 1024).toFixed(1)} KB)`);

// List contents to verify clean MV3 root
const verify = await JSZip.loadAsync(buffer);
const files = Object.keys(verify.files).filter((f) => !verify.files[f].dir).sort();
console.log(`Archive contains ${files.length} files:`);
for (const f of files) {
  console.log(`  - ${f}`);
}
