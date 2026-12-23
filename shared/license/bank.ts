import type { BankItem, QuestionBank } from './types.ts';

/**
 * Question-bank pipeline helpers (guide §3-4).
 * Extraction output is always a DRAFT. These checks decide whether an item can be used:
 *   - answer count must equal the count the prompt asks for ("2가지", "모두 고르시오" …)
 *   - negative prompts (틀린 것 / 아닌 것 / 잘못된 것 …) are flagged so the UI emphasises them
 *   - choice ids unique, answers ⊂ choices, no duplicate prompts, media extracted or 미디어 준비 중
 */

export const OFFICIAL_BANK_LABEL = '공식 문제은행 (2026-11-30 시행)';
export const OWN_LABEL = '자체 예시';

/** The asking clause: the text just before the last "?" (official prompts can end with "(단, …)" notes). */
export function finalClause(prompt: string): string {
  const q = prompt.lastIndexOf('?');
  const body = q >= 0 ? prompt.slice(0, q) : prompt;
  return body.slice(-28);
}

const NEGATION = /(틀린|않은|않는|잘못\s*(된|연결|짝)|거리가\s*먼|부적절한|못한|아닌\s*것)/;

/** Prompt asks for the wrong / not-applicable option (틀린 것, 옳지 않은 것, 거리가 먼 것 …). */
export function detectNegation(prompt: string): boolean {
  return NEGATION.test(finalClause(prompt));
}

const COUNT_WORDS: Record<string, number> = { 두: 2, 세: 3 };

/** How many answers the prompt asks for ("2가지는?", "2개는?", "차량 2대는?"). Defaults to 1. */
export function detectRequiredCount(prompt: string): number {
  // "안전한 대처" must not read as "한 대": the count stands alone and the unit ends the noun phrase
  const all = [...finalClause(prompt).matchAll(/(?:^|[\s(])([0-9]+|두|세)\s*(가지|개|대)(?=[는은를을이가만로,)]|\s|$)/g)];
  const m = all[all.length - 1];
  if (!m) return 1;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : (COUNT_WORDS[m[1]!] ?? 1);
}

export function validateBankItem(item: BankItem): string[] {
  const issues: string[] = [...(item.parseIssues ?? [])];
  const ids = item.choices.map((c) => c.id);
  if (new Set(ids).size !== ids.length) issues.push('duplicate_choice_id');
  if (item.choices.length < 2) issues.push('too_few_choices');
  if (item.choices.some((c) => !c.text.trim())) issues.push('empty_choice_text');
  if (!item.prompt.trim()) issues.push('empty_prompt');
  if (item.correctChoiceIds.length === 0) issues.push('missing_answer');
  if (item.correctChoiceIds.some((id) => !ids.includes(id))) issues.push('answer_not_in_choices');
  const asked = detectRequiredCount(item.prompt);
  if (item.requiredSelectionCount !== asked) issues.push(`required_count_mismatch:prompt=${asked},item=${item.requiredSelectionCount}`);
  if (item.correctChoiceIds.length !== item.requiredSelectionCount) issues.push(`answer_count_mismatch:answers=${item.correctChoiceIds.length},required=${item.requiredSelectionCount}`);
  if (detectNegation(item.prompt) !== item.negation) issues.push('negation_flag_mismatch');
  if (item.mediaKind !== 'text' && item.mediaStatus === 'ready' && !item.mediaFile) issues.push('media_ready_without_file');
  if (item.mediaKind === 'text' && item.mediaFile) issues.push('text_item_with_media');
  if (!item.explanation.trim()) issues.push('missing_explanation');
  return [...new Set(issues)];
}

export interface BankReport {
  total: number;
  usable: number;
  mediaPending: number;
  withIssues: number;
  duplicatePrompts: string[];
  byMedia: Record<string, number>;
}

export function validateBank(bank: QuestionBank): { report: BankReport; itemIssues: Map<string, string[]> } {
  const itemIssues = new Map<string, string[]>();
  const seenIds = new Set<string>();
  const seenPrompts = new Map<string, string>();
  const duplicatePrompts: string[] = [];
  const byMedia: Record<string, number> = {};
  for (const item of bank.items) {
    const issues = validateBankItem(item);
    if (seenIds.has(item.id)) issues.push('duplicate_item_id');
    seenIds.add(item.id);
    const key = normalizePrompt(item.prompt) + '|' + item.choices.map((c) => normalizePrompt(c.text)).join('|');
    if (seenPrompts.has(key) && item.mediaKind === 'text') {
      issues.push(`duplicate_of:${seenPrompts.get(key)}`);
      duplicatePrompts.push(item.id);
    } else seenPrompts.set(key, item.id);
    byMedia[item.mediaKind] = (byMedia[item.mediaKind] ?? 0) + 1;
    if (issues.length) itemIssues.set(item.id, issues);
  }
  const usable = bank.items.filter((i) => isUsable(i, itemIssues.get(i.id) ?? [])).length;
  return {
    report: {
      total: bank.items.length,
      usable,
      mediaPending: bank.items.filter((i) => i.mediaStatus === 'pending').length,
      withIssues: itemIssues.size,
      duplicatePrompts,
      byMedia,
    },
    itemIssues,
  };
}

/** Usable in learning AND assessments: validated, media ready. 미디어 준비 중 items are never converted to text-only. */
export function isUsable(item: BankItem, issues: string[] = item.issues): boolean {
  return issues.filter((i) => !INFO_ONLY.has(i.split(':')[0]!)).length === 0 && item.mediaStatus === 'ready' && item.extraction !== 'draft_extracted';
}

/** Issues that are recorded for the review list but do not block use (the item itself is complete). */
const INFO_ONLY = new Set<string>([]);

/**
 * Applies the shared detectors to raw importer output: required count, negation flag, issues,
 * and extraction status (auto_checked when nothing is flagged, otherwise stays draft_extracted).
 * Media-pending items are not "issues" of the text; they stay excluded through mediaStatus.
 */
export function finalizeBank(bank: QuestionBank): QuestionBank {
  const items = bank.items.map((raw) => {
    const item: BankItem = { ...raw, requiredSelectionCount: detectRequiredCount(raw.prompt), negation: detectNegation(raw.prompt) };
    return item;
  });
  const { itemIssues } = validateBank({ ...bank, items });
  return {
    ...bank,
    items: items.map((i) => {
      const issues = itemIssues.get(i.id) ?? [];
      const blocking = issues.filter((x) => !['video_not_in_pdf', 'media_not_found_in_pdf', 'image_mapping_ambiguous'].includes(x.split(':')[0]!));
      return { ...i, issues, extraction: i.extraction === 'human_checked' ? 'human_checked' : blocking.length ? 'draft_extracted' : 'auto_checked' };
    }),
  };
}

export function normalizePrompt(t: string): string {
  return t.replace(/\s+/g, ' ').replace(/[“”"']/g, '').trim();
}

/**
 * Extra concept tags added at load time (additive; stored conceptIds are never rewritten).
 * Links 이론 도감 cards to official items whose keyword tags did not exist at import time.
 */
const EXTRA_TAGS: [string, RegExp][] = [
  ['stop_sign', /일시정지\s*표지|규제표지\s*227/],
  ['seatbelt_phone', /안전띠|유아보호용|휴대용\s*전화|휴대전화|영상표시장치/],
];
export function extraConceptTags(item: Pick<BankItem, 'prompt' | 'explanation' | 'choices'>): string[] {
  const text = `${item.prompt} ${item.choices.map((c) => c.text).join(' ')} ${item.explanation}`;
  return EXTRA_TAGS.filter(([, re]) => re.test(text)).map(([id]) => id);
}
