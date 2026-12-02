#!/usr/bin/env tsx
/**
 * Skill library helper.
 *
 *   npm run skills -- id tp|sk|th|ph    print a new unused topic (tp_), skill (sk_), theme (th_) or phase (ph_) id
 *
 * Ids are opaque and permanent (src/lib/skills/schema.ts). Paste the printed id into content/skills/library.json.
 */
import { randomInt } from 'node:crypto';
import { library } from '../src/lib/skills/library';
import { themes } from '../src/lib/skills/themes';

const ALPHABET = 'abcdefghjkmnpqrstvwxyz23456789';
const [cmd, kind] = process.argv.slice(2);
if (cmd !== 'id' || !['tp', 'sk', 'th', 'ph'].includes(kind ?? '')) {
  console.log('Usage: npm run skills -- id tp|sk|th|ph');
  process.exit(1);
}
const used = new Set([...library.topics, ...library.skills, ...themes.themes, ...themes.phases].map((x) => x.id));
for (;;) {
  const id = `${kind}_${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`;
  if (!used.has(id)) {
    console.log(id);
    break;
  }
}
