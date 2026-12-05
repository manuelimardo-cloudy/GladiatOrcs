// Commits js/game/bot_profiles.js when some class profile changed, naming those classes in the message.
//   node sim/bots_commit.mjs [--push]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROFILES_FILE = 'js/game/bot_profiles.js';
const shouldPush = process.argv.includes('--push');

// Runs git in the repo root and returns its stdout.
function git(...gitArgs) {
  return execFileSync('git', gitArgs, { cwd: ROOT, encoding: 'utf8' });
}

// Maps wire id -> JSON of its profile, from the text of bot_profiles.js.
function readProfiles(fileText) {
  const profiles = {};
  for (const line of fileText.split('\n')) {
    const match = line.match(/^\s*(\d+):(\{.*\}),?\s*$/);
    if (match) {
      profiles[match[1]] = match[2];
    }
  }
  return profiles;
}

let committedText = '';
try {
  committedText = git('show', 'HEAD:' + PROFILES_FILE);
} catch (error) {
  committedText = '';
}
const before = readProfiles(committedText);
const after = readProfiles(fs.readFileSync(path.join(ROOT, PROFILES_FILE), 'utf8'));

// Classes that gained or changed a profile (unlearned classes are not in the file).
const learnedClasses = Object.keys(after).filter((wireId) => after[wireId] !== before[wireId]);
if (learnedClasses.length === 0) {
  console.log('No class profile changed: nothing to commit.');
  process.exit(0);
}

const summary = learnedClasses.map((wireId) => {
  const profile = JSON.parse(after[wireId]);
  return `${wireId} (${profile.rounds} rounds)`;
});
const message = `bots: learned profiles for classes ${summary.join(', ')}`;
git('add', PROFILES_FILE);
git('commit', '-m', message + '\n\nCo-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>', '--', PROFILES_FILE);
console.log('Committed: ' + message);
if (shouldPush) {
  git('push');
  console.log('Pushed.');
}
