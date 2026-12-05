// Git release flow shared by the scripts: require a clean tree, pull the latest, apply changes,
// bump version.json, commit, tag and push.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERSION_FILE = path.join(ROOT, 'version.json');
const VERSION_PATH_IN_REPO = 'version.json';
const BUMP_KINDS = ['major', 'minor', 'patch'];

// Runs git in the repo root and returns trimmed stdout; throws an Error that carries git's own message.
function git(args) {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch (error) {
    const detail = (error.stderr || error.stdout || error.message).toString().trim();
    throw Error('git ' + args.join(' ') + ' failed: ' + detail);
  }
}

// Same as git() but returns null instead of throwing.
function gitOrNull(args) {
  try {
    return git(args);
  } catch {
    return null;
  }
}

// Current version string stored in version.json.
export function readVersion() {
  return JSON.parse(fs.readFileSync(VERSION_FILE, 'utf8')).version;
}

// Next version string after bumping `current` by 'major' | 'minor' | 'patch'.
export function nextVersion(current, kind) {
  const [major, minor, patch] = current.split('.').map(Number);
  if (kind === 'major') {
    return [major + 1, 0, 0].join('.');
  }
  if (kind === 'minor') {
    return [major, minor + 1, 0].join('.');
  }
  return [major, minor, patch + 1].join('.');
}

// Bump kind requested in the command-line flags (patch when none is given).
export function bumpKindFromArgs(args) {
  return BUMP_KINDS.find((kind) => args.includes('--' + kind)) ?? 'patch';
}

// Throws when the repo cannot be released from: no branch, or a merge/rebase/cherry-pick/revert in progress.
function assertRepoIsReady() {
  const gitDir = path.resolve(ROOT, git(['rev-parse', '--git-dir']));
  const busyMarkers = ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply'];
  const busyMarker = busyMarkers.find((marker) => fs.existsSync(path.join(gitDir, marker)));
  if (busyMarker) {
    throw Error('a git operation is in progress (' + busyMarker + '); finish or abort it first');
  }
  if (git(['ls-files', '--unmerged'])) {
    throw Error('there are unmerged files; resolve them first');
  }
  if (!gitOrNull(['symbolic-ref', '--short', 'HEAD'])) {
    throw Error('HEAD is detached; check out a branch first');
  }
}

// Throws when anything is uncommitted (staged, unstaged or untracked), listing what is pending.
function assertTreeIsClean() {
  const pending = git(['status', '--porcelain', '--untracked-files=all']);
  if (pending) {
    throw Error('there are uncommitted changes; commit or stash them first, then run the import again:\n' + pending);
  }
}

// Commits ahead/behind the upstream branch, or null when the branch has no upstream.
function upstreamDistance() {
  const counts = gitOrNull(['rev-list', '--left-right', '--count', 'HEAD...@{u}']);
  if (counts === null) {
    return null;
  }
  const [ahead, behind] = counts.split(/\s+/).map(Number);
  return { ahead, behind };
}

// Pulls the latest from the upstream (fast-forward only); throws if local and remote diverged.
function pullLatest() {
  const distance = upstreamDistance();
  if (!distance) {
    return;
  }
  if (distance.behind > 0 && distance.ahead > 0) {
    throw Error('local and remote branches diverged (' + distance.ahead + ' ahead, ' + distance.behind + ' behind); pull or rebase first');
  }
  if (distance.behind > 0) {
    git(['merge', '--ff-only', '@{u}']);
    console.log('Pulled ' + distance.behind + ' commit(s) from the remote.');
  }
  if (distance.ahead > 0) {
    console.log('Note: ' + distance.ahead + ' local commit(s) not yet pushed will be pushed too.');
  }
}

// Throws when the tag exists locally or on the remote.
function assertTagIsFree(tagName, shouldPush) {
  if (gitOrNull(['rev-parse', '-q', '--verify', 'refs/tags/' + tagName])) {
    throw Error('tag ' + tagName + ' already exists locally');
  }
  if (shouldPush && git(['ls-remote', '--tags', 'origin', 'refs/tags/' + tagName])) {
    throw Error('tag ' + tagName + ' already exists on the remote');
  }
}

// Writes the new version into version.json, keeping its one-line format.
function writeVersion(version) {
  fs.writeFileSync(VERSION_FILE, JSON.stringify({ version }) + '\n');
}

// Pushes the branch and the tag in one atomic request, so GitHub never gets one without the other.
function pushRelease(branchName, tagName) {
  git(['push', '--atomic', 'origin', 'HEAD:refs/heads/' + branchName, 'refs/tags/' + tagName]);
}

// Runs the whole flow. `applyChanges()` runs on the clean, up-to-date tree, writes its files and returns
// { files: [repo-relative paths], summary: [lines for the commit body] } (an empty `files` means nothing changed).
// Returns { version, tagName, pushed } or null when there was nothing to release.
export function releaseWithChanges({ applyChanges, bumpKind, shouldPush, commitTitle }) {
  assertRepoIsReady();
  assertTreeIsClean();
  const branchName = git(['symbolic-ref', '--short', 'HEAD']);
  if (shouldPush) {
    git(['remote', 'get-url', 'origin']);
    git(['fetch', '--quiet', 'origin']);
  }
  pullLatest();
  const version = nextVersion(readVersion(), bumpKind);
  const tagName = 'v' + version;
  assertTagIsFree(tagName, shouldPush);
  let hasCommitted = false;
  try {
    const { files, summary } = applyChanges();
    if (!files.length) {
      return null;
    }
    writeVersion(version);
    git(['add', '--', ...files, VERSION_PATH_IN_REPO]);
    git(['commit', '-m', commitTitle + ' (' + tagName + ')', '-m', summary.join('\n')]);
    hasCommitted = true;
    git(['tag', '-a', tagName, '-m', 'Version ' + version]);
    if (shouldPush) {
      pushRelease(branchName, tagName);
    }
    return { version, tagName, pushed: shouldPush };
  } catch (error) {
    if (hasCommitted) {
      console.error('\nThe changes are committed locally but the release did not finish.');
      console.error('Check `git log -1` and `git tag`; once fixed, push with: git push origin HEAD --follow-tags');
    } else {
      // The tree was clean before, so this only discards what the import wrote.
      git(['reset', '--hard', 'HEAD']);
    }
    throw error;
  }
}
