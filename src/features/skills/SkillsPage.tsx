import { getCurriculum } from '../../content/loader';
import { Card, Pill } from '../../components/ui';
import { formatKoDate, deviceTimezone } from '../../domain/dates';
import { retentionStats, summarizeSkill, transferStats, type SkillStatus } from '../../domain/mastery';
import { useAppData } from '../../app/useAppData';

const STATUS_KO: Record<SkillStatus, string> = {
  not_started: '시작 전',
  practicing: '연습 중',
  confirmed: '도움 없이 확인',
  retained: '7일 후 다시 성공',
};
const TONE: Record<SkillStatus, 'muted' | 'neutral' | 'good' | 'info'> = { not_started: 'muted', practicing: 'neutral', confirmed: 'good', retained: 'info' };

export function SkillsPage() {
  const { data } = useAppData();
  if (!data) return <p aria-busy="true">불러오는 중…</p>;
  const c = getCurriculum();
  const tz = deviceTimezone();
  const cfg = c.gameConfig;
  const exposed = new Set(data.cards.map((x) => x.skillId));
  const summaries = c.skills.map((s) => ({ s, sum: summarizeSkill(s.id, data.attempts, c.ruleVersion, cfg, exposed.has(s.id)) }));
  const confirmed = summaries.filter((x) => x.sum.confirmed).length;
  const transfer = transferStats(data.attempts, c.ruleVersion);
  const retention = retentionStats(data.attempts, c.ruleVersion, cfg.retentionMinElapsedHoursFromLastExposure);
  const totalInconclusive = summaries.reduce((a, x) => a + x.sum.inconclusive, 0);
  const totalTech = summaries.reduce((a, x) => a + x.sum.technical, 0);
  const stamps = data.stamps;

  return (
    <div className="skills">
      <Card title="나의 회화 지도">
        <p className="small">
          앱 미션 안에서의 음성 응답 확인 기록이에요. 발음·문법 점수나 CEFR 등급이 아니고, 측정하지 않은 칸은 ‘아직 확인 전’이에요. 게임 XP와는 따로 계산해요.
        </p>
        <dl className="summary">
          <div>
            <dt>도움 없이 확인한 생활 행동</dt>
            <dd>
              {confirmed} / {c.skills.length}
            </dd>
          </div>
          <div>
            <dt>다른 조건에서 첫 응답 성공</dt>
            <dd>{transfer.firstTries ? `${transfer.firstTrySuccess} / ${transfer.firstTries}회` : '아직 확인 전'}</dd>
          </div>
          <div>
            <dt>7일 뒤 다시 성공</dt>
            <dd>{retention.tries ? `${retention.success} / ${retention.tries}회` : '아직 확인 전'}</dd>
          </div>
          <div>
            <dt>실전 스탬프</dt>
            <dd>{stamps.length ? `${stamps.length}개 (${[...new Set(stamps.map((s) => s.missionId))].join(', ')})` : '아직 없음'}</dd>
          </div>
          <div>
            <dt>측정 미완료 / 기술 오류</dt>
            <dd>
              {totalInconclusive}건 / {totalTech}건 <span className="small muted">(실패로 세지 않음)</span>
            </dd>
          </div>
        </dl>
      </Card>
      <Card title="행동별 기록">
        <ul className="skill-list">
          {summaries.map(({ s, sum }) => (
            <li key={s.id}>
              <div className="skill-head">
                <strong>{s.titleKo}</strong> <Pill tone={TONE[sum.status]}>{STATUS_KO[sum.status]}</Pill>
              </div>
              {sum.status === 'not_started' ? (
                <p className="small muted">아직 확인 전</p>
              ) : (
                <p className="small">
                  응답 {sum.totalAttempts}회 (음성 {sum.byMode.stt} · 텍스트 {sum.byMode.typed} · 자가확인 {sum.byMode.self_report}
                  {sum.byMode.demo ? ` · 데모 ${sum.byMode.demo}` : ''}) · 적격 음성 성공 {sum.eligibleSuccesses}회 / 서로 다른 변형 {sum.distinctEligibleVariants}개 · 미확인 {sum.inconclusive}회
                  {sum.lastEligibleAtUtc ? ` · 마지막 확인 ${formatKoDate(sum.lastEligibleAtUtc, tz)}` : ''}
                  {sum.otherRuleVersion ? ` · 이전 규칙 기록 ${sum.otherRuleVersion}건(재판정 안 함)` : ''}
                </p>
              )}
              {sum.status === 'practicing' ? (
                <p className="small muted">도움 없이 확인: 서로 다른 변형 2개를 24시간 이상 간격, 다른 날에 음성으로 첫 응답 성공하면 돼요.</p>
              ) : null}
            </li>
          ))}
        </ul>
        <p className="small muted">기록은 과거 수행의 증거이지 지금 능력의 보장은 아니에요. 오래 안 하면 기록은 그대로 두고 ‘다시 확인할 때예요’로 안내해요.</p>
      </Card>
    </div>
  );
}
