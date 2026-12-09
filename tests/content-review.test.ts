import { describe, expect, it } from 'vitest';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { getCurriculum, orderedMissions } from '../src/content/loader';
import { validateCurriculum } from '../src/content/validate';

/** docs/CONTENT_REVIEW.md is generated from the seed. `npm run content:review` rewrites it. */
function render(): string {
  const c = getCurriculum();
  const { warnings } = validateCurriculum(c);
  const esc = (s: string) => s.replace(/\|/g, '\\|');
  const out: string[] = [];
  out.push('# 영어 표현 검수표 (CONTENT_REVIEW)', '');
  out.push(`- 콘텐츠 ${c.contentVersion} · 판정 규칙 ${c.ruleVersion} · seed status: \`${c.status}\``);
  out.push('- **상태: 전문가 검수 전.** 아래 표는 seed에서 자동 생성했다. 검수자가 확인하기 전에는 어떤 행도 “검수 완료”로 바꾸지 않는다.');
  out.push('- 확인(checkpoint) 변형은 첫 제출 전 답을 화면에 보여주지 않지만, 모든 콘텐츠는 브라우저에 내려받아진다. 이는 학습용 비노출이지 공인 시험 보안이 아니다.');
  out.push('- 검수 관점: 자연스러움, 왕초보 난도, 허용 표현 누락(→ 지금은 “확인하지 못했어요”로 처리됨), knownMismatches가 정말 다른 의미인지, NPC 대사와 조건 일치.', '');
  out.push('## 자동 검증 경고', '');
  out.push(warnings.length ? warnings.map((w) => `- ${w}`).join('\n') : '- 없음');
  out.push('');
  for (const m of orderedMissions()) {
    out.push(`## ${m.id} Lv${m.level} ${m.titleKo} (${m.kind === 'gate' ? '관문' : '일반'})`, '');
    if (m.newFrames.length) out.push(`새 문형: ${m.newFrames.map((f) => `\`${f}\``).join(', ')}  `);
    if (m.vocabulary.length) out.push(`어휘: ${m.vocabulary.map((v) => `${v.en}(${v.ko})`).join(', ')}`);
    out.push('');
    out.push('| 변형 | 턴 | NPC | 목표 | 예문 | 허용 표현 | 알려진 불일치 | 검수 상태 |');
    out.push('|---|---|---|---|---|---|---|---|');
    for (const v of m.variants) {
      for (const t of v.turns) {
        out.push(`| ${v.id} (${v.pool === 'learning' ? '학습' : '확인'}) | ${t.id} | ${esc(t.npcTextEn)} | ${esc(t.goalKo)} | ${esc(t.modelAnswerEn)} | ${esc(t.matcher.accepted.join(' / '))} | ${esc(t.matcher.knownMismatches.join(' / '))} | 전문가 검수 전 |`);
      }
    }
    out.push('');
  }
  return out.join('\n');
}

describe('CONTENT_REVIEW.md', () => {
  it('is up to date with the seed (run `npm run content:review` to regenerate)', () => {
    const path = 'docs/CONTENT_REVIEW.md';
    const text = render();
    if (process.env.UPDATE_CONTENT_REVIEW === '1' || !existsSync(path)) writeFileSync(path, text);
    expect(readFileSync(path, 'utf8')).toBe(text);
    expect(text).not.toMatch(/\| 검수 완료 \|/);
  });
});
