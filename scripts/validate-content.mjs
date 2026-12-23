// npm run content:validate — content pack (자체 예시) + question bank checks. Exit 1 on errors.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { validatePack } from '../shared/license/validate.ts';
import { validateBank, finalizeBank } from '../shared/license/bank.ts';

const root = new URL('../content/license/', import.meta.url).pathname;
let failed = false;
const pack = JSON.parse(readFileSync(root + 'packs/dev-example-v1.json', 'utf8'));
const v = validatePack(pack);
console.log('pack', pack.version, JSON.stringify(v.stats));
for (const w of v.warnings) console.warn('  warn:', w);
for (const e of v.errors) {
  console.error('  error:', e);
  failed = true;
}
if (existsSync(root + 'bank')) {
  for (const f of readdirSync(root + 'bank').filter((n) => n.endsWith('.json'))) {
    const bank = JSON.parse(readFileSync(root + 'bank/' + f, 'utf8'));
    const { report, itemIssues } = validateBank(bank);
    console.log('bank', f, JSON.stringify(report));
    // stored flags must match what the shared validator computes now (no hand-edited drift)
    const again = finalizeBank(bank);
    const drift = again.items.filter((i, k) => JSON.stringify(i.issues) !== JSON.stringify(bank.items[k].issues) || i.requiredSelectionCount !== bank.items[k].requiredSelectionCount || i.negation !== bank.items[k].negation);
    if (drift.length) {
      console.error(`  error: ${drift.length} bank items differ from validator output — run npm run bank:finalize`);
      failed = true;
    }
    if (bank.source.rightsStatus !== 'public_download_unverified_commercial' && bank.source.rightsStatus !== 'fact_reference_only') console.warn('  warn: unexpected rightsStatus');
    if (report.usable < 40) console.warn('  warn: fewer than 40 usable items — 연습 평가 will be unavailable');
    void itemIssues;
  }
}
process.exit(failed ? 1 : 0);
