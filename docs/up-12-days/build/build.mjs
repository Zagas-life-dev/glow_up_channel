// Build one day's gift pack in both tiers.
//
//   node docs/up-12-days/build/build.mjs prepare-kit
//
// Reads docs/up-12-days/<day>/manifest.json and writes
//   docs/up-12-days/dist/<day>-free/   + <day>-free.zip
//   docs/up-12-days/dist/<day>-paid/   + <day>-paid.zip
//
// PDFs: each src/*.html is printed by headless Chrome twice, once per tier.
// The tier is a class on <html> (tier-free / tier-paid) that brand.css uses to
// hide .paid-only or .free-only blocks, so one source holds both versions.
// DOCX and XLSX come from the day's own build scripts, which take the tier
// and an output folder as arguments.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const repo = path.resolve(root, '..', '..');
const require = createRequire(path.join(repo, 'latest-glowup-channel', 'package.json'));
const archiver = require('archiver');

const day = process.argv[2];
// Optional: only build items whose source/script contains this text, and skip the zips (quick previews).
const only = process.argv[3] || null;
if (!day) throw new Error('usage: node build.mjs <day>');
const dayDir = path.join(root, day);
const manifest = JSON.parse(fs.readFileSync(path.join(dayDir, 'manifest.json'), 'utf8'));
const config = JSON.parse(fs.readFileSync(path.join(here, 'config.json'), 'utf8'));
const brandCss = fs.readFileSync(path.join(here, 'brand.css'), 'utf8');
// v2 design system (UP landing language). A page opts in with class="design-v2" on <html>.
const brandCssV2 = fs.readFileSync(path.join(here, 'brand-v2.css'), 'utf8');

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PY = process.env.DOCX_PY || 'python';
const tmp = path.join(root, 'dist', '.tmp');
fs.mkdirSync(tmp, { recursive: true });

function fill(html, tier) {
  return html
    .replace('<html', `<html class="tier-${tier}"`)
    .replace('<head>', `<head><style>${html.includes('design-v2') ? brandCssV2 : brandCss}</style>`)
    .replace(/\{\{M:([\w-]+)\}\}/g, (_, v) => pathToFileURL(path.join(here, 'mascot', `up-mascot-${v}.png`)).href)
    .replaceAll('{{LOGO}}', pathToFileURL(path.join(here, 'up-logo-dark.png')).href)
    // Real hyperlinks, so phone readers can tap them. A placeholder Selar value stays plain text.
    .replaceAll('<a>{{UP}}</a>', '{{UP}}')
    .replaceAll('{{SELAR}}', config.selarUrl.startsWith('http')
      ? `<a href="${config.selarUrl}" style="color:inherit">${config.selarUrl.replace('https://', '').replace('http://', '')}</a>`
      : config.selarUrl)
    .replaceAll('{{UP}}', `<a href="https://${config.upUrl}" style="color:inherit;text-decoration:none">${config.upUrl}</a>`)
    .replaceAll('{{YEAR}}', String(config.copyrightYear))
    .replaceAll('{{TIER}}', tier === 'paid' ? 'Full version' : 'Free version');
}

function printPdf(src, tier, out) {
  const html = fill(fs.readFileSync(path.join(dayDir, 'src', src), 'utf8'), tier);
  const tmpHtml = path.join(tmp, `${path.basename(src, '.html')}-${tier}.html`);
  fs.writeFileSync(tmpHtml, html);
  execFileSync(CHROME, [
    '--headless=new', '--disable-gpu', '--no-pdf-header-footer',
    '--virtual-time-budget=8000', '--run-all-compositor-stages-before-draw',
    `--print-to-pdf=${out}`, pathToFileURL(tmpHtml).href,
  ], { stdio: 'ignore' });
  if (!fs.existsSync(out)) throw new Error(`Chrome produced no PDF for ${src}`);
}

function zipDir(dir, zipPath) {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(zipPath);
    const zip = archiver('zip', { zlib: { level: 9 } });
    output.on('close', resolve);
    zip.on('error', reject);
    zip.pipe(output);
    zip.directory(dir, path.basename(dir));
    zip.finalize();
  });
}

// "single": true = one full version only (no free/paid split), named without a tier suffix.
const tiers = manifest.single ? ['paid'] : ['free', 'paid'];
const nameFor = (tier) => (manifest.single ? manifest.zipName : `${manifest.zipName}-${tier}`);

for (const tier of tiers) {
  const outDir = path.join(root, 'dist', nameFor(tier));
  if (!only) fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  for (const item of manifest.items) {
    if (item.tiers && !item.tiers.includes(tier)) continue;
    if (only && !(item.src || item.script || item.docx).includes(only)) continue;
    const out = path.join(outDir, item.out);
    if (item.type === 'pdf') {
      printPdf(item.src, tier, out);
      // Optional post-step, e.g. fillable.py turns write-in boxes into PDF form fields.
      if (item.post) execFileSync(PY, ['-I', path.join(dayDir, item.post), out], { stdio: 'inherit' });
    }
    else if (item.type === 'docx2pdf') {
      // A supplied Word doc: source/<docx> -> src/<key>.html (v2 design) -> PDF.
      fs.mkdirSync(path.join(dayDir, 'src'), { recursive: true });
      execFileSync(PY, ['-I', path.join(here, 'docx2html.py'), path.join(dayDir, 'source', item.docx),
        path.join(dayDir, 'src', `${item.key}.html`), path.join(dayDir, item.config || 'docs.json'), item.key], { stdio: 'inherit' });
      printPdf(`${item.key}.html`, tier, out);
      if (item.post) execFileSync(PY, ['-I', path.join(dayDir, item.post), out], { stdio: 'inherit' });
    }
    else if (item.type === 'docx-recolor') execFileSync(PY, ['-I', path.join(here, 'recolor_docx.py'), path.join(dayDir, 'source', item.docx), out], { stdio: 'inherit' });
    else if (item.type === 'docx') execFileSync(PY, ['-I', path.join(dayDir, item.script), tier, out], { stdio: 'inherit' });
    else if (item.type === 'xlsx') execFileSync('node', [path.join(dayDir, item.script), tier, out], { stdio: 'inherit' });
    else throw new Error(`unknown item type ${item.type}`);
    console.log(`${tier}: ${item.out}`);
  }

  if (only) continue;
  const zipPath = path.join(root, 'dist', `${nameFor(tier)}.zip`);
  fs.rmSync(zipPath, { force: true });
  await zipDir(outDir, zipPath);
  console.log(`${tier}: ${path.relative(repo, zipPath)} (${(fs.statSync(zipPath).size / 1024).toFixed(0)} KB)`);
}
fs.rmSync(tmp, { recursive: true, force: true });
