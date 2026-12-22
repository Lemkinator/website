// Run manually, not part of the build: updates APP_DOWNLOADS and MEDIA_VIEWS in
// src/lib/stats.ts and prints every old and new value. Needs yt-dlp on the PATH,
// no login or API key.
//   npm run stats            update the file
//   npm run stats -- --dry   print the changes only
import { execFile } from 'node:child_process';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';

const run = promisify(execFile);
const statsFile = 'src/lib/stats.ts';
const processes = 4;

// 5403 -> '5000 +': rounded down to the first digit.
function label(count) {
  const unit = 10 ** (String(count).length - 1);
  return `${Math.floor(count / unit) * unit} +`;
}

// 17128 -> '17K +'
function downloadLabel(count) {
  return count >= 10000 ? `${Math.floor(count / 1000)}K +` : label(count);
}

// '15K +' -> 15000
function labelValue(text = '0') {
  const [, digits, thousands] = text.match(/^(\d+)(K?)/);
  return Number(digits) * (thousands ? 1000 : 1);
}

async function readEntries(dir) {
  const files = (await readdir(dir)).filter((name) => name.endsWith('.mdx')).sort();
  return Promise.all(files.map(async (file) => [file.replace(/\.mdx$/, ''), await readFile(`${dir}/${file}`, 'utf8')]));
}

async function viewCounts(ids) {
  const { stdout } = await run('yt-dlp', [
    '--ignore-config',
    '--skip-download',
    '--print',
    '%(id)s %(view_count)d',
    ...ids.map((id) => `https://www.youtube.com/watch?v=${id}`),
  ]);
  const counts = Object.fromEntries(
    stdout
      .trim()
      .split(/\r?\n/)
      .map((line) => line.split(' '))
      .map(([id, views]) => [id, Number(views)]),
  );
  const missing = ids.filter((id) => !Number.isInteger(counts[id]));
  if (missing.length) throw new Error(`no view count for ${missing.join(', ')}`);
  return counts;
}

async function mediaViews() {
  const idsBySlug = {};
  for (const [slug, text] of await readEntries('src/content/media/en')) {
    const ids = [...text.matchAll(/<YouTube\s[^>]*?id="([\w-]+)"/g)].map((match) => match[1]);
    if (ids.length) idsBySlug[slug] = ids;
  }
  const ids = Object.values(idsBySlug).flat();
  const shares = Array.from({ length: processes }, (_, n) => ids.filter((_, index) => index % processes === n)).filter(
    (share) => share.length,
  );
  const views = Object.assign({}, ...(await Promise.all(shares.map(viewCounts))));
  // An entry with a trailer embeds two videos; the card shows the most watched one.
  return Object.fromEntries(
    Object.entries(idsBySlug).map(([slug, ids]) => [slug, Math.max(...ids.map((id) => views[id]))]),
  );
}

async function appDownloads() {
  const counts = {};
  await Promise.all(
    (await readEntries('src/content/apps/en')).map(async ([slug, text]) => {
      const id = text.match(/^playStoreUrl:.*[?&]id=([\w.]+)/m)?.[1];
      if (!id) return;
      const response = await fetch(`https://play.google.com/store/apps/details?id=${id}&hl=en&gl=US`);
      // The page shows '10K+' but its data holds ["10,000+",10000,17128,"10K+"].
      const count = (await response.text()).match(/\["[\d,]+\+",\d+,(\d+),"/)?.[1];
      if (!count) throw new Error(`${id}: no install count (HTTP ${response.status})`);
      counts[slug] = Number(count);
    }),
  );
  return counts;
}

// Returns the file text with the counts in the object `name`; `choose` picks the new label.
function update(text, name, counts, choose) {
  const block = text.match(new RegExp(`(export const ${name}[^{]*\\{\\n)([\\s\\S]*?)(\\};)`));
  if (!block) throw new Error(`${name} not found in ${statsFile}`);
  const values = Object.fromEntries(
    [...block[2].matchAll(/^\s*'?([\w-]+)'?: '([^']*)',$/gm)].map((match) => [match[1], match[2]]),
  );
  console.log(name);
  for (const [slug, count] of Object.entries(counts).sort()) {
    const before = values[slug];
    const after = choose(count, before);
    if (after) values[slug] = after;
    console.log(
      `${after === before ? ' ' : '*'} ${slug.padEnd(28)} ${String(count).padStart(6)}  ` +
        `${before ?? '(none)'} -> ${after ?? '(none)'}`,
    );
  }
  const lines = Object.keys(values)
    .sort()
    .map((slug) => `  ${/^[a-z]\w*$/i.test(slug) ? slug : `'${slug}'`}: '${values[slug]}',\n`)
    .join('');
  return text.replace(block[0], () => block[1] + lines + block[3]);
}

const [downloads, views] = await Promise.all([appDownloads(), mediaViews()]);
const stats = await readFile(statsFile, 'utf8');
// Install counts are cumulative, so a value never drops.
let updated = update(stats, 'APP_DOWNLOADS', downloads, (count, before) =>
  labelValue(downloadLabel(count)) > labelValue(before) ? downloadLabel(count) : before,
);
// A card without a count looks better than one with '0 +'.
updated = update(updated, 'MEDIA_VIEWS', views, (count, before) => (count ? label(count) : before));

if (updated === stats) console.log('nothing to change');
else if (process.argv.includes('--dry')) console.log('dry run, nothing written');
else {
  await writeFile(statsFile, updated);
  console.log(`wrote ${statsFile}`);
}
