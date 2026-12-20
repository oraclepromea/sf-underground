#!/usr/bin/env node
// push-via-github-api.mjs - upload files to a GitHub branch with the REST API.
//
// Use this when git push does not work in the sandbox (no git credentials).
// It needs only Node 18+ (global fetch) and a GitHub token in the environment.
// It never commits to the default branch: you must name the target branch and
// it only creates that branch when you pass --base.
//
// Usage:
//   GITHUB_TOKEN=... node scripts/push-via-github-api.mjs \
//     --branch assets/sounds --base main \
//     --message "assets/sounds: add {name}" \
//     public/sounds/manifest.json public/sounds/CREDITS.md public/sounds/fx
//
// Options:
//   --repo owner/name   GitHub repository (default: oraclepromea/sf-underground)
//   --branch name       Target branch. Required. Never defaults to main.
//   --base ref          If --branch does not exist, create it from this ref
//                       (for example main). Without --base a missing branch is
//                       an error.
//   --message text      Commit message. {path} and {name} (file name without
//                       folder) are replaced. Default: "add {path}".
//   --token-env NAME    Environment variable that holds the token
//                       (default: GITHUB_TOKEN).
//   --dry-run           List what would be uploaded, then stop.
//   --help              Show this text.
//
// Arguments after the options are files or folders. Folders are walked
// recursively. Files are uploaded smallest first, one commit per file.
// A file that GitHub rejects with 413 (too large for one API call) is
// reported as failed and the script continues with the rest.
// Exit code: 0 when all files are uploaded, 1 when any file fails.

import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, join, relative, sep } from 'node:path';

const API = 'https://api.github.com';

function usage(code) {
  const text = `Usage: GITHUB_TOKEN=... node scripts/push-via-github-api.mjs --branch <name> [--base <ref>] [--repo owner/name] [--message <text>] [--dry-run] <files or folders...>

Uploads each file to a branch with the GitHub contents API (one commit per file).
Options: --repo, --branch (required), --base, --message ("{path}" and "{name}" are filled in), --token-env, --dry-run, --help.
See the header of this file, or the README, for details.`;
  if (code === 0) console.log(text);
  else console.error(text);
  process.exit(code);
}

function parseArgs(argv) {
  const opts = {
    repo: 'oraclepromea/sf-underground',
    branch: '',
    base: '',
    message: 'add {path}',
    tokenEnv: 'GITHUB_TOKEN',
    dryRun: false,
    inputs: [],
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) usage(1);
      return argv[++i];
    };
    if (a === '--help' || a === '-h') usage(0);
    else if (a === '--repo') opts.repo = next();
    else if (a === '--branch') opts.branch = next();
    else if (a === '--base') opts.base = next();
    else if (a === '--message') opts.message = next();
    else if (a === '--token-env') opts.tokenEnv = next();
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a.startsWith('--')) {
      console.error(`Unknown option: ${a}`);
      usage(1);
    } else opts.inputs.push(a);
  }
  if (!opts.branch) {
    console.error('Missing --branch (the target branch is required).');
    usage(1);
  }
  if (opts.inputs.length === 0) {
    console.error('No files or folders given.');
    usage(1);
  }
  return opts;
}

async function walk(input, out) {
  const info = await stat(input);
  if (info.isDirectory()) {
    const entries = await readdir(input, { withFileTypes: true });
    for (const e of entries) await walk(join(input, e.name), out);
  } else if (info.isFile()) {
    out.push({ local: input, repoPath: relative('.', input).split(sep).join('/'), size: info.size });
  }
}

function encodePath(p) {
  return p.split('/').map(encodeURIComponent).join('/');
}

function fillMessage(template, repoPath) {
  return template
    .replaceAll('{path}', repoPath)
    .replaceAll('{name}', basename(repoPath));
}

function createClient(token) {
  return async function api(method, path, body) {
    const res = await fetch(API + path, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'sf-underground-push-via-github-api',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = null;
    const text = await res.text();
    if (text) {
      try { data = JSON.parse(text); } catch { data = text; }
    }
    return { status: res.status, ok: res.ok, data };
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const token = process.env[opts.tokenEnv];
  if (!token && !opts.dryRun) {
    console.error(`No token found in $${opts.tokenEnv}. Set it to a GitHub token with "Contents: read and write" on ${opts.repo}.`);
    process.exit(1);
  }
  if (!/^[^/\s]+\/[^/\s]+$/.test(opts.repo)) {
    console.error('--repo must look like owner/name');
    process.exit(1);
  }

  const files = [];
  for (const input of opts.inputs) await walk(input, files);
  files.sort((a, b) => a.size - b.size || a.repoPath.localeCompare(b.repoPath));
  if (files.length === 0) {
    console.error('No files found.');
    process.exit(1);
  }

  console.log(`${files.length} file(s) -> ${opts.repo}@${opts.branch}`);
  if (opts.dryRun) {
    for (const f of files) console.log(`  ${String(f.size).padStart(9)}  ${f.repoPath}`);
    return;
  }

  const api = createClient(token);

  // Make sure the branch exists. Create it from --base only; never from the default branch silently.
  const ref = await api('GET', `/repos/${opts.repo}/git/ref/heads/${encodePath(opts.branch)}`);
  if (ref.status === 404) {
    if (!opts.base) {
      console.error(`Branch "${opts.branch}" does not exist. Pass --base <ref> (for example --base main) to create it.`);
      process.exit(1);
    }
    const baseRef = await api('GET', `/repos/${opts.repo}/git/ref/heads/${encodePath(opts.base)}`);
    if (!baseRef.ok) {
      console.error(`Cannot read --base "${opts.base}": ${baseRef.status} ${JSON.stringify(baseRef.data?.message ?? baseRef.data)}`);
      process.exit(1);
    }
    const created = await api('POST', `/repos/${opts.repo}/git/refs`, {
      ref: `refs/heads/${opts.branch}`,
      sha: baseRef.data.object.sha,
    });
    if (created.ok) {
      console.log(`Created branch ${opts.branch} from ${opts.base} (${baseRef.data.object.sha.slice(0, 7)}).`);
    } else if (created.status === 422) {
      console.log(`Branch ${opts.branch} already exists (created by another caller).`);
    } else {
      console.error(`Cannot create branch "${opts.branch}": ${created.status} ${JSON.stringify(created.data?.message ?? created.data)}`);
      process.exit(1);
    }
  } else if (!ref.ok) {
    console.error(`Cannot read branch "${opts.branch}": ${ref.status} ${JSON.stringify(ref.data?.message ?? ref.data)}`);
    process.exit(1);
  }

  const failed = [];
  let done = 0;
  for (const f of files) {
    const pathInRepo = encodePath(f.repoPath);
    const bytes = await readFile(f.local);
    const content = bytes.toString('base64');

    // Fetch the current blob sha when the file already exists on the branch.
    const existing = await api('GET', `/repos/${opts.repo}/contents/${pathInRepo}?ref=${encodeURIComponent(opts.branch)}`);
    let sha;
    if (existing.status === 200) {
      if (Array.isArray(existing.data)) {
        failed.push({ path: f.repoPath, reason: 'a folder exists at this path on the branch' });
        console.error(`FAIL ${f.repoPath}: a folder exists at this path`);
        continue;
      }
      sha = existing.data.sha;
    } else if (existing.status !== 404) {
      failed.push({ path: f.repoPath, reason: `GET ${existing.status} ${existing.data?.message ?? ''}`.trim() });
      console.error(`FAIL ${f.repoPath}: GET ${existing.status} ${existing.data?.message ?? ''}`);
      continue;
    }

    const put = await api('PUT', `/repos/${opts.repo}/contents/${pathInRepo}`, {
      message: fillMessage(opts.message, f.repoPath),
      content,
      branch: opts.branch,
      ...(sha ? { sha } : {}),
    });
    if (put.ok) {
      done++;
      console.log(`ok   ${f.repoPath} (${f.size} bytes) -> ${String(put.data?.commit?.sha ?? '').slice(0, 7)}`);
    } else if (put.status === 413) {
      failed.push({ path: f.repoPath, size: f.size, reason: 'HTTP 413: file is too large for one API call' });
      console.error(`FAIL ${f.repoPath} (${f.size} bytes): HTTP 413, too large for one API call`);
    } else {
      failed.push({ path: f.repoPath, size: f.size, reason: `HTTP ${put.status}: ${put.data?.message ?? ''}`.trim() });
      console.error(`FAIL ${f.repoPath} (${f.size} bytes): HTTP ${put.status} ${put.data?.message ?? ''}`);
    }
  }

  console.log(`\nDone: ${done} uploaded, ${failed.length} failed.`);
  if (failed.length) {
    for (const x of failed) console.log(`  failed: ${x.path}${x.size ? ` (${x.size} bytes)` : ''} - ${x.reason}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
