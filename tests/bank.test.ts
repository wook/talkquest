import { describe, expect, it } from 'vitest';
import { detectNegation, detectRequiredCount, validateBankItem, isUsable, validateBank, finalizeBank } from '../shared/license/bank.ts';
import type { BankItem } from '../shared/license/types.ts';
import { bank } from './helpers.ts';

const item = (o: Partial<BankItem>): BankItem => ({
  id: 'x', revision: 1, origin: 'official', sourceId: 'S', sourceItemNo: 1, sourceFamilyId: 'official:1', mediaKind: 'text', mediaStatus: 'ready',
  prompt: '다음 중 맞는 것은?', choices: [1, 2, 3, 4].map((n) => ({ id: String(n), text: `보기 ${n}` })), requiredSelectionCount: 1, negation: false,
  correctChoiceIds: ['2'], explanation: '해설', conceptIds: [], licenseTypes: ['KR_CLASS_1_ORDINARY'], extraction: 'auto_checked', issues: [], label: '공식', ...o,
});

describe('question-bank detectors', () => {
  it('reads the requested answer count from the asking clause', () => {
    expect(detectRequiredCount('운전방법으로 맞는 것 2가지는?')).toBe(2);
    expect(detectRequiredCount('지정차로를 위반한 차량 2대는?')).toBe(2);
    expect(detectRequiredCount('설명으로 틀린 것 2개는?')).toBe(2);
    expect(detectRequiredCount('가장 올바른 운전방법 2가지로 맞는 것은?')).toBe(2);
    // "안전한 대처" must not be read as "한 대"
    expect(detectRequiredCount('지진이 발생할 경우 안전한 대처 요령 2가지는?')).toBe(2);
    expect(detectRequiredCount('안전한 대처 방법은?')).toBe(1);
  });
  it('flags negative prompts (않은/아닌 것/틀린/잘못된/거리가 먼)', () => {
    expect(detectNegation('설명으로 옳지 않은 것은?')).toBe(true);
    expect(detectNegation('가장 거리가 먼 것은?')).toBe(true);
    expect(detectNegation('잘못 연결된 2가지는?')).toBe(true);
    expect(detectNegation('보도를 횡단하는 방법을 위반한 경우 범칙금은?')).toBe(false);
    expect(detectNegation('맞는 것은?')).toBe(false);
  });
  it('validateBankItem catches answer-count, unknown answer, negation flag and duplicate choice ids', () => {
    expect(validateBankItem(item({ prompt: '맞는 것 2가지는?', requiredSelectionCount: 2 }))).toContain('answer_count_mismatch:answers=1,required=2');
    expect(validateBankItem(item({ correctChoiceIds: ['9'] }))).toContain('answer_not_in_choices');
    expect(validateBankItem(item({ prompt: '틀린 것은?', negation: false }))).toContain('negation_flag_mismatch');
    expect(validateBankItem(item({ choices: [{ id: '1', text: 'a' }, { id: '1', text: 'b' }], correctChoiceIds: ['1'] }))).toContain('duplicate_choice_id');
  });
  it('media-pending items are never usable (no text-only conversion)', () => {
    expect(isUsable(item({ mediaKind: 'photo', mediaStatus: 'pending', issues: [] }))).toBe(false);
    expect(isUsable(item({}))).toBe(true);
  });
});

describe('imported KoROAD bank (2026-11-30 시행)', () => {
  const b = bank();
  it('has the full item count, source metadata and rights status', () => {
    expect(b.items.length).toBe(1136);
    expect(b.source.effectiveFrom).toBe('2026-11-30');
    expect(b.source.rightsStatus).toBe('public_download_unverified_commercial');
    expect(b.source.url).toContain('bbscttSn=1955');
  });
  it('validates cleanly except the documented flagged items', () => {
    const { report, itemIssues } = validateBank(b);
    expect(report.usable).toBeGreaterThanOrEqual(1090);
    const video = b.items.filter((i) => i.mediaKind === 'video');
    // 966~1000: the video board items; never usable as text
    expect(video.map((i) => i.sourceItemNo)).toEqual(Array.from({ length: 35 }, (_, k) => 966 + k));
    for (const v of video) expect(v.mediaStatus).toBe('pending');
    expect([...itemIssues.keys()].filter((id) => !video.some((v) => v.id === id)).length).toBeLessThanOrEqual(10);
    for (const i of b.items) if (i.mediaKind !== 'text' && i.mediaStatus === 'ready') expect(i.mediaFile).toMatch(/^media\/bank\/q\d{4}\.webp$/);
  });
  it('stored flags equal what the validator computes (no drift)', () => {
    const again = finalizeBank(b);
    again.items.forEach((i, k) => {
      expect(i.requiredSelectionCount).toBe(b.items[k]!.requiredSelectionCount);
      expect(i.negation).toBe(b.items[k]!.negation);
    });
  });
  it('every multi-answer item asks for that many answers', () => {
    for (const i of b.items.filter((x) => x.issues.length === 0)) expect(i.correctChoiceIds.length).toBe(i.requiredSelectionCount);
  });
});
