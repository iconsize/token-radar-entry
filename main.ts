// Token Radar, model radar-2 (Node 22, standard library only).
//
// The program reads the sealed snapshot from /input/snapshot.json (or --input <file|dir>),
// scores every rankable pre-token protocol with the model in lib/model.ts, writes the ranked
// board to /output/board.json, and copies this repository's dashboard/ and screenshots/ to
// /output. Last, it writes /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library.
//
// The dashboard is a static page, no framework and no network: dashboard/index.html,
// dashboard/app.css and dashboard/app.js read /output/data.js, which this program writes from
// the same board. The board covers the whole watchlist plus every other rankable pre-token
// protocol in the snapshot, and the page recomputes each row from the same figures.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, categoryBreakdown, categoryLeaders, chainBreakdown, dataScript, describeSummary, fastestGrowers, parseSnapshot, summarizeBoard, watchlistCoverage } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

/** The scorer's own caps: the text cap shapes the bytes, the rest refuse. */
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** --name <value> out of the arguments, or the fallback. */
function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

const inputArg = arg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input\n`);
  process.exit(2);
}
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate refuses: ${issue}\n`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(out, 'data.js'), dataScript(radar));

/** Copy one directory's regular files into `to`, skipping names that start with a dot. */
function copyFiles(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    copied.push(name);
  }
  return copied;
}

const dashboardFiles = copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
const shots = copyFiles(join(here, 'screenshots'), join(out, 'screenshots'));
if (shots.length < 3) {
  process.stderr.write(`token radar: screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view\n`);
  process.exit(1);
}
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) {
    process.stderr.write(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
    process.exit(1);
  }
}

// The dossier is written last: the scorer rebuilds it from this /output and compares bytes.
writeFileSync(join(out, 'dossier.json'), buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: { max_files: 400, max_bytes: 4_194_304 } }));

const top = board[0]!;
const highConfidence = board.filter((r) => r.confidence === 'high').length;
process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)\n` +
    `token radar: top row ${top.slug} at $${top.implied_value_usd.toLocaleString('en-US')}, ${highConfidence} of ${board.length} rows high confidence\n` +
    `token radar: wrote ${join(out, 'board.json')}, ${join(out, 'data.js')}, ${join(out, 'dashboard')} (${dashboardFiles.length} files), ${join(out, 'screenshots')} (${shots.length} images) and ${join(out, 'dossier.json')}\n`,
);

// The run log's diagnostics: the board's aggregates, its fastest growers and its shape by
// category and by chain. These lines are only printed; the board and the dashboard's data
// are written above and never change for them.
const summary = summarizeBoard(board, snapshot);
for (const line of describeSummary(summary)) process.stdout.write(`${line}\n`);
const coverage = watchlistCoverage(board, snapshot);
process.stdout.write(
  `board diagnostics: watchlist coverage ${coverage.covered.length} of ${snapshot.watchlist.length} slugs` +
    (coverage.missing.length > 0 ? `, missing ${coverage.missing.join(', ')}\n` : ', none missing\n'),
);
const growers = fastestGrowers(board, 5);
process.stdout.write(
  `board diagnostics: fastest growers ${growers.map((g) => `${g.slug} ${g.change_7d === null ? 'n/a' : `+${g.change_7d.toFixed(1)}%`}`).join(', ')}\n`,
);
for (const share of categoryBreakdown(board).slice(0, 5)) {
  process.stdout.write(
    `board diagnostics: category ${share.category}: ${share.rows} rows, $${Math.round(share.tvl_usd / 1e6)}M TVL, $${Math.round(share.implied_usd / 1e6)}M implied\n`,
  );
}
for (const share of chainBreakdown(board).slice(0, 5)) {
  process.stdout.write(
    `board diagnostics: chain ${share.chain}: ${share.rows} rows, $${Math.round(share.implied_usd / 1e6)}M implied\n`,
  );
}
for (const leader of categoryLeaders(board).slice(0, 5)) {
  process.stdout.write(
    `board diagnostics: category leader ${leader.category}: ${leader.name} at rank ${leader.rank}, $${Math.round(leader.implied_usd / 1e6)}M implied\n`,
  );
}
