// Applies the shared validator to the importer output (content/license/bank/*.json):
// requiredSelectionCount + negation from the prompt, issues, extraction status. Prints a summary.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { finalizeBank, validateBank } from '../shared/license/bank.ts';

const dir = new URL('../content/license/bank/', import.meta.url).pathname;
for (const f of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
  const path = join(dir, f);
  const bank = finalizeBank(JSON.parse(readFileSync(path, 'utf8')));
  writeFileSync(path, JSON.stringify(bank, null, 1) + '\n');
  const { report } = validateBank(bank);
  console.log(f, JSON.stringify(report));
}
