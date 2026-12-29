import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runCommitIdentity } from './commit-identity.mjs';
import { runEvidenceCheck, scanText, parseUnifiedDiff } from './evidence-check.mjs';

// Check concrete locators, not generic instructions about a technology.
export function operationalRules(line) {
  const rules = [];
  if (/\b(?:ssh|scp|rsync)\s+(?:-\S+\s+)*[\w.-]+@[\w.-]+|\b[\w-]+\.(?:lan|internal|localdomain)\b/i.test(line)) rules.push('internal-endpoint');
  if (/(?:[a-z]:[\\/]|\/(?:home|root|Users|mnt|media|srv|var\/lib)\/)[^\s`"'<>]*(?:\.ssh[\\/]|\.env\b|\.dump\b|\.pgpass\b|\.gnupg[\\/]|[\\/](?:backups?|recovery|credentials)(?:[\\/]|\b))/i.test(line)) rules.push('operational-path');
  if (/\b(?:admin(?:istrator)?|recovery|console|backup)[ _-]+(?:login|account|user(?:name)?|host|key file|recipient|fingerprint)\s*[:=]\s*["']?[a-z0-9][\w.-]{2,}/i.test(line)) rules.push('operational-identity');
  for (const location of line.matchAll(/\b(?:production|prod|staging|dev)\b/gi)) {
    const start = location.index + location[0].length;
    if (/^.{0,55}\b(?:recovery console|break[- ]glass|forced command|private key|restore passphrase|backup mount|login route)\b/i.test(line.slice(start, start + 80))) {
      rules.push('recovery-detail');
      break;
    }
  }
  if (/(?:~|\$HOME|%USERPROFILE%)[\\/]\.(?:ssh|gnupg|aws)[\\/]|\/(?:mnt|srv|media|home|root|var\/lib)\/(?:backups?|recovery|credentials)\//i.test(line)) rules.push('operational-path');
  return rules;
}

export function checkPublication(base, tip, description, cwd = process.cwd()) {
  const git = (...args) => execFileSync('git', ['--no-replace-objects', ...args], {
    cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (![base, tip].every(id => /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(id)) || !description.trim()) throw new Error('Full revisions and proposal required');
  if (git('merge-base', base, tip).trim() !== base || base === tip) throw new Error('Refresh the proposal base');
  const range = base + '..' + tip;
  const quiet = { cwd, log: () => {} };
  const refused = new Set();
  if (runCommitIdentity(['--range', range], quiet)) refused.add('identity');
  if (runEvidenceCheck(['--range', range], quiet).exitCode !== 0) refused.add('evidence');
  const messages = git('log', '--format=%B', range);
  const patch = git('log', '-p', '--diff-merges=first-parent', '--no-ext-diff', '--no-textconv', '--no-color', '-U0', '--format=', range);
  for (const { path, text } of parseUnifiedDiff(patch)) {
    for (const rule of operationalRules(path)) refused.add(rule);
    for (const rule of operationalRules(text)) refused.add(rule);
  }
  for (const body of [messages, description]) {
    for (const hit of scanText('<publication>', body)) refused.add(hit.rule);
    for (const line of body.split('\n')) for (const rule of operationalRules(line)) refused.add(rule);
  }
  return [...refused];
}

if (process.argv[1] && realpathSync.native(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [base, tip, proposal] = process.argv.slice(2);
    const problems = checkPublication(base, tip, readFileSync(proposal, 'utf8'));
    console.log(problems.length ? 'Refused ' + problems.join(', ') : 'Publication checks passed');
    process.exitCode = problems.length ? 1 : 0;
  } catch {
    console.error('Publication check incomplete. Verify revisions, policy, Git and private proposal input.');
    process.exitCode = 2;
  }
}
