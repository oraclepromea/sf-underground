#!/usr/bin/env node
// SF Underground QA gate entry point.
// Usage: node tests/qa/run-all.mjs [--only=A,B,C,D,E,F]
// Opens index.html from file:// in headless Chromium (software GL), runs checks A-F and writes:
//   tests/qa/REPORT.md   one PASS/FAIL report with evidence
//   tests/qa/report.json the same report as JSON
//   screenshots/qa/*.jpg fixed screenshots for visual review
// Exit code 0 only when every check passes.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ROOT, makeReport, summarize, launchBrowser, SHOT_DIR, setIndexUrl } from './lib/harness.mjs';
import { prepareInstrumentedBuild, cleanupInstrumentedBuild } from './lib/instrument.mjs';
import { runBoot } from './checks/boot.mjs';
import { runWorld } from './checks/world.mjs';
import { runDrive } from './checks/drive.mjs';
import { runHud } from './checks/hud.mjs';
import { runVisual } from './checks/visual.mjs';

const args = process.argv.slice(2);
const onlyArg = args.find((a) => a.startsWith('--only='));
const only = onlyArg ? new Set(onlyArg.slice('--only='.length).toUpperCase().split(',').map((s) => s.trim()).filter(Boolean)) : null;
const want = (letter) => !only || only.has(letter);
const git = (a) => { try { return execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim(); } catch (e) { return 'unknown'; } };
const commit = git(['rev-parse', '--short', 'HEAD']);
const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
const started = new Date();

console.log(`SF Underground QA gate | branch ${branch} | commit ${commit}`);
console.log(`repo ${ROOT}`);
if (only) console.log(`only: ${[...only].join(', ')}`);

const report = makeReport();
const cache = {};
const perf = {};
let browser;
let probe;
try {
  // Test-only read-only hooks are compiled into a temporary copy of src/ and game.js; repo source stays unchanged.
  console.log('Building instrumented test bundle in a temporary folder...');
  probe = await prepareInstrumentedBuild();
  setIndexUrl(pathToFileURL(probe.indexUrl).href);
  browser = await launchBrowser();
  let cars = [];
  if (want('A')) { console.log('\n=== A. Boot ==='); cars = (await runBoot(browser, report))?.cars || []; }
  if (want('C')) { console.log('\n=== C. World sanity ==='); await runWorld(browser, report, cache); }
  if (want('B')) { console.log('\n=== B. Driving invariants + progress ==='); await runDrive(browser, report, cache, cars); }
  if (want('D')) { console.log('\n=== D. HUD / UI layout ==='); await runHud(browser, report); }
  if (want('E') || want('F')) { console.log('\n=== E. Screenshots / F. Performance ==='); await runVisual(browser, report, cache, perf); }
} catch (e) {
  report.add('GATE', 'FAIL', 'QA gate completed', `gate stopped with an error: ${e.message}`, [String(e.stack || e)]);
} finally {
  if (browser) await browser.close().catch(() => {});
  cleanupInstrumentedBuild(probe);
}

const sum = summarize(report.checks);
const ended = new Date();
const md = [];
md.push('# SF Underground QA gate report', '');
md.push(`- Branch: \`${branch}\``, `- Commit: \`${commit}\``, `- Run: ${started.toISOString()} to ${ended.toISOString()} (${((ended - started) / 1000).toFixed(0)} s)`, `- Result: **${sum.pass} PASS / ${sum.fail} FAIL / ${sum.skip} SKIP** (${sum.total} checks)`, '');
md.push('## Summary table', '', '| ID | Result | Check | Evidence summary |', '| --- | --- | --- | --- |');
for (const c of report.checks) md.push(`| ${c.id} | **${c.status}** | ${c.title.replace(/\|/g, '/')} | ${c.detail.replace(/\|/g, '/')} |`);
md.push('', '## Evidence', '');
for (const c of report.checks) {
  md.push(`### ${c.id} ${c.status} - ${c.title}`, '', c.detail, '');
  for (const e of c.evidence) md.push(`- ${e}`);
  if (c.shots.length) md.push('', 'Screenshots: ' + c.shots.map((s) => `[${s}](${path.relative(path.join(ROOT, 'tests', 'qa'), path.join(ROOT, s)).split(path.sep).join('/')})`).join(', '));
  md.push('');
}
const shotFiles = fs.existsSync(SHOT_DIR) ? fs.readdirSync(SHOT_DIR).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort() : [];
md.push('## Screenshots', '', ...shotFiles.map((f) => `- [screenshots/qa/${f}](../../screenshots/qa/${f})`), '', 'Owner bad frames belong in `screenshots/qa-regress/`; none were available to source.', '');
md.push('## Notes', '', '- The gate opens `index.html` from `file://`; no server, no Vite.', '- A check fails only by its listed rule; visual quality of screenshots is for the human reviewer.', '');
fs.mkdirSync(SHOT_DIR, { recursive: true });
fs.writeFileSync(path.join(ROOT, 'tests', 'qa', 'REPORT.md'), md.join('\n'));
fs.writeFileSync(path.join(ROOT, 'tests', 'qa', 'report.json'), JSON.stringify({ branch, commit, started: started.toISOString(), ended: ended.toISOString(), summary: sum, checks: report.checks }, null, 2) + '\n');
fs.writeFileSync(path.join(SHOT_DIR, 'report.txt'), md.join('\n'));

console.log('\n================ SUMMARY ================');
const w = Math.max(...report.checks.map((c) => c.title.length), 40);
for (const c of report.checks) console.log(`${c.id.padEnd(5)} ${c.status}  ${c.title.padEnd(w)}  ${c.detail.slice(0, 110)}`);
console.log('-'.repeat(60));
console.log(`TOTAL ${sum.total}  PASS ${sum.pass}  FAIL ${sum.fail}  SKIP ${sum.skip}`);
console.log(`report: tests/qa/REPORT.md  screenshots: screenshots/qa/`);
process.exit(sum.fail ? 1 : 0);
