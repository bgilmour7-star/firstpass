#!/usr/bin/env tsx
/**
 * Skill library helper.
 *
 *   npm run skills -- id tp|sk    print a new unused topic (tp_) or skill (sk_) id
 *
 * Ids are opaque and permanent (src/lib/skills/schema.ts). Paste the printed id into content/skills/library.json.
 */
import { randomInt } from 'node:crypto';
import { library } from '../src/lib/skills/library';

const ALPHABET = 'abcdefghjkmnpqrstvwxyz23456789';
const [cmd, kind] = process.argv.slice(2);
if (cmd !== 'id' || (kind !== 'tp' && kind !== 'sk')) {
  console.log('Usage: npm run skills -- id tp|sk');
  process.exit(1);
}
const used = new Set([...library.topics, ...library.skills].map((x) => x.id));
for (;;) {
  const id = `${kind}_${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`;
  if (!used.has(id)) {
    console.log(id);
    break;
  }
}
