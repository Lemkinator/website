// Run manually, not part of the build: sets MEDIA_VIEWS in src/lib/stats.ts to
// the current YouTube view counts and prints every changed value. Needs yt-dlp
// on the PATH, no login or API key.
//   npm run views            update the file
//   npm run views -- --dry   print the changes only
import { execFile } from 'node:child_process';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';

const run = promisify(execFile);
const statsFile = 'src/lib/stats.ts';
const mediaDir = 'src/content/media/en';
const processes = 4;

// 5403 -> '5000 +': rounded down to the first digit.
function label(views) {
  const unit = 10 ** (String(views).length - 1);
  return `${Math.floor(views / unit) * unit} +`;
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

const idsBySlug = {};
for (const file of (await readdir(mediaDir)).filter((name) => name.endsWith('.mdx')).sort()) {
  const text = await readFile(`${mediaDir}/${file}`, 'utf8');
  const ids = [...text.matchAll(/<YouTube\s[^>]*?id="([\w-]+)"/g)].map((match) => match[1]);
  if (ids.length) idsBySlug[file.replace(/\.mdx$/, '')] = ids;
}

const ids = Object.values(idsBySlug).flat();
const shares = Array.from({ length: processes }, (_, n) => ids.filter((_, index) => index % processes === n)).filter(
  (share) => share.length,
);
const views = Object.assign({}, ...(await Promise.all(shares.map(viewCounts))));

const stats = await readFile(statsFile, 'utf8');
const block = stats.match(/(export const MEDIA_VIEWS[^{]*\{\n)([\s\S]*?)(\};)/);
if (!block) throw new Error(`MEDIA_VIEWS not found in ${statsFile}`);
const current = Object.fromEntries(
  [...block[2].matchAll(/^\s*'?([\w-]+)'?: '([^']*)',$/gm)].map((match) => [match[1], match[2]]),
);

const next = { ...current };
for (const [slug, ids] of Object.entries(idsBySlug)) {
  // An entry with a trailer embeds two videos; the card shows the most watched one.
  const count = Math.max(...ids.map((id) => views[id]));
  // A card without a count looks better than one with '0 +'.
  if (count === 0) {
    console.log(`  ${slug.padEnd(28)} no views yet, left out`);
    continue;
  }
  next[slug] = label(count);
  const before = current[slug] ?? '(none)';
  const mark = next[slug] === current[slug] ? ' ' : '*';
  console.log(`${mark} ${slug.padEnd(28)} ${String(count).padStart(6)} views  ${before} -> ${next[slug]}`);
}

const lines = Object.keys(next)
  .sort()
  .map((slug) => `  ${/^[a-z]\w*$/i.test(slug) ? slug : `'${slug}'`}: '${next[slug]}',\n`)
  .join('');
const updated = stats.replace(block[0], () => block[1] + lines + block[3]);
if (updated === stats) console.log('nothing to change');
else if (process.argv.includes('--dry')) console.log('dry run, nothing written');
else {
  await writeFile(statsFile, updated);
  console.log(`wrote ${statsFile}`);
}
