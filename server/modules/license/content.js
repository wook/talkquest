// Loads the content pack (자체 예시 장면) and the official question bank, validates them with the
// shared TS validators (Node type stripping), and builds the indexes the service uses.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { validatePack, toPublicScenario } from '../../../shared/license/validate.ts';
import { conditionLines } from '../../../shared/license/rules.ts';
import { isUsable, validateBank, OFFICIAL_BANK_LABEL, extraConceptTags } from '../../../shared/license/bank.ts';

const ROOT = new URL('../../../content/license/', import.meta.url).pathname;

/** The ContentPack shipped in the repo (used when no admin-published pack exists in the database). */
export function readFilePack(root = ROOT) {
  return JSON.parse(readFileSync(join(root, 'packs', 'dev-example-v1.json'), 'utf8'));
}

/**
 * @param {{ root?: string, basePath?: string, pack?: any }} [opts] pack: a published ContentPack (admin §16) replacing the file pack
 */
export function loadContent({ root = ROOT, basePath = '/games/license/', pack: given } = {}) {
  const pack = given ?? readFilePack(root);
  const v = validatePack(pack);
  if (v.errors.length) throw new Error(`content pack invalid: ${v.errors.slice(0, 5).join('; ')}`);
  const scenarios = pack.scenarios.filter((s) => s.status === 'published');
  const scenarioById = new Map(scenarios.map((s) => [s.id, s]));
  const publicScenario = new Map(scenarios.map((s) => [s.id, toPublicScenario(s, conditionLines(s.roadState))]));

  const banks = [];
  const bankDir = join(root, 'bank');
  if (existsSync(bankDir)) for (const f of readdirSync(bankDir).filter((n) => n.endsWith('.json'))) banks.push(JSON.parse(readFileSync(join(bankDir, f), 'utf8')));
  const bankItems = [];
  const bankReports = [];
  for (const bank of banks) {
    const { report, itemIssues } = validateBank(bank);
    bankReports.push({ id: bank.id, source: bank.source, report });
    for (const item of bank.items) {
      const issues = itemIssues.get(item.id) ?? [];
      const conceptIds = [...new Set([...item.conceptIds, ...extraConceptTags(item)])];
      bankItems.push({ ...item, conceptIds, issues, usable: isUsable(item, issues) });
    }
  }
  const usableBank = bankItems.filter((i) => i.usable);
  const bankById = new Map(bankItems.map((i) => [i.id, i]));
  const toPublicBank = (i) => ({
    id: i.id,
    revision: i.revision,
    origin: i.origin,
    label: i.label || OFFICIAL_BANK_LABEL,
    sourceItemNo: i.sourceItemNo,
    mediaKind: i.mediaKind,
    mediaUrl: i.mediaFile ? `${basePath}${i.mediaFile}` : null,
    conditions: i.conditions ?? [],
    prompt: i.prompt,
    choices: i.choices.map((c) => ({ id: c.id, text: c.text })),
    requiredSelectionCount: i.requiredSelectionCount,
    negation: i.negation,
    conceptIds: i.conceptIds,
  });

  const bankSummary = bankReports.map((b) => ({
    id: b.id,
    label: OFFICIAL_BANK_LABEL,
    title: b.source.title,
    url: b.source.url,
    effectiveFrom: b.source.effectiveFrom,
    retrievedAt: b.source.retrievedAt,
    rightsStatus: b.source.rightsStatus,
    total: b.report.total,
    usable: b.report.usable,
    mediaPending: b.report.mediaPending,
    byMedia: b.report.byMedia,
    // 동영상 문항: PDF 에 영상이 없어 '영상 문항 준비 중' (학습·연습 평가에서 빠짐, 텍스트로 바꾸지 않음)
    videoPending: bankItems.filter((i) => i.mediaKind === 'video' && !i.usable).map((i) => i.sourceItemNo).sort((x, y) => x - y),
  }));

  const conceptById = new Map(pack.concepts.map((c) => [c.id, c]));
  return {
    source: given ? 'published' : 'file',
    pack,
    version: pack.version,
    stats: v.stats,
    scenarios,
    scenarioById,
    publicScenario,
    conceptById,
    bankItems,
    usableBank,
    bankById,
    toPublicBank,
    bankSummary,
    sourceById: new Map([...pack.sources, ...banks.map((b) => b.source)].map((s) => [s.id, s])),
  };
}
