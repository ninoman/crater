// The Stacks go/no-go on your own backup (ROADMAP "Stacks" step 1, decisions §36).
// Usage: pnpm eval:stacks [<backup.json[.gz]>] [--tags <crater-tags.json>] [--groups purchase-sessions]
// Tags are the ground truth by default; --groups purchase-sessions uses your buying sessions
// (purchases days apart) instead, for collections with few tags. A full backup carries them; if yours has none, pass a tags file
// (popup → Data → Export tags). With no backup it runs on the synthetic one.
// Prints aggregate numbers only. Keep backups out of git: see .gitignore (backups/).

import './env';
import { readFileSync } from 'node:fs';
import { CraterDb, importTags } from '../../src/db';
import { parseTagBackup } from '../../src/shared/tagBackup';
import { loadBackup } from './pipeline';
import { AT, runStacksEval, type StackMethod } from './stacksPipeline';
import { syntheticBackup } from './syntheticBackup';

const LABELS: Record<StackMethod, string> = {
  commonGround: 'Stack, Common ground',
  lately: 'Stack, Lately',
  bestSingle: 'Best single-release Also bought',
  meanSingle: 'Mean single-release Also bought',
  forYou: 'For you',
};

const args = process.argv.slice(2);
const tagsAt = args.indexOf('--tags');
const tagsPath = tagsAt === -1 ? undefined : args[tagsAt + 1];
const groupsAt = args.indexOf('--groups');
const source = groupsAt === -1 ? 'tags' : args[groupsAt + 1];
if (source !== 'tags' && source !== 'purchase-sessions') {
  throw new Error(`--groups takes tags or purchase-sessions, not ${source}.`);
}
// A flag's value isn't the backup path; an absent flag (index -1) takes nothing.
const flagValues = new Set([tagsAt, groupsAt].filter((at) => at !== -1).map((at) => at + 1));
const path = args.find((arg, i) => !arg.startsWith('--') && !flagValues.has(i));

const db = new CraterDb(`eval-${crypto.randomUUID()}`);
await db.open();
console.error(path ? `Loading ${path} ...` : 'No backup given: using the synthetic one.');
await loadBackup(db, path ? new Blob([readFileSync(path)]) : await syntheticBackup());
if (tagsPath) {
  const backup = parseTagBackup(JSON.parse(readFileSync(tagsPath, 'utf8')));
  if (!backup) throw new Error(`${tagsPath} isn't a Crater tags file.`);
  const me = await db.me.get('self');
  console.error('Tags imported:', await importTags(db, backup, me?.fanId ?? null));
}
const result = await runStacksEval(db, (message) => console.error(message), source);
console.log(
  `${result.groups} ${source === 'tags' ? 'tags' : 'buying sessions'}, mean stack size ${result.meanReleases.toFixed(1)} releases`,
);
for (const [method, label] of Object.entries(LABELS)) {
  const recall = result.recall[method as StackMethod];
  console.log(`${label.padEnd(34)} recall@${AT} ${recall.toFixed(3)}`);
}
