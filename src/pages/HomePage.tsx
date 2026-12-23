import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, ensureGuest, type Course } from '../api.ts';
import type { LicenseType } from '../../shared/license/types.ts';

const LICENSE_LABEL: Record<LicenseType, string> = { KR_CLASS_1_ORDINARY: '1종 보통', KR_CLASS_2_ORDINARY: '2종 보통' };
const ZONE_ICON: Record<string, string> = { start: '🚦', prep: '🪑', signal: '🚥', intersection: '✚', local: '🏫', hazard: '🚑', review: '🔧', final: '📝' };

export function HomePage() {
  const [course, setCourse] = useState<Course | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    ensureGuest()
      .then(() => api.course())
      .then(setCourse)
      .catch(() => setError('서버에 연결하지 못했어요. 잠시 뒤 다시 열어 주세요.'));
  useEffect(() => {
    load();
  }, []);

  const chooseLicense = async (lt: LicenseType) => {
    await api.setLicenseType(lt);
    load();
  };

  const bank = course?.bank[0];
  return (
    <div className="home">
      <section className="hero card">
        <div className="hero-car" aria-hidden>
          <svg viewBox="0 0 120 70" width="120" height="70">
            <ellipse cx="60" cy="64" rx="46" ry="5" fill="#00000022" />
            <rect x="12" y="24" width="96" height="34" rx="16" fill="#ff8a65" />
            <rect x="30" y="8" width="60" height="26" rx="12" fill="#ffab91" />
            <circle cx="34" cy="40" r="8" fill="#fff" />
            <circle cx="86" cy="40" r="8" fill="#fff" />
            <circle cx="35" cy="41" r="3.5" fill="#37474f" />
            <circle cx="87" cy="41" r="3.5" fill="#37474f" />
            <path d="M52 48 q8 6 16 0" stroke="#37474f" strokeWidth="3" fill="none" strokeLinecap="round" />
            <circle cx="30" cy="60" r="8" fill="#455a64" />
            <circle cx="90" cy="60" r="8" fill="#455a64" />
          </svg>
        </div>
        <h1>부릉면허</h1>
        <p className="lead">귀여운 자동차로 도로를 달리며 운전면허 학과시험과 도로 규칙을 익혀요. 판단하고, 이유를 고르고, 조건이 바뀐 도로에서 다시 적용해요.</p>
        {course?.learner && (
          <div className="license-pick" role="group" aria-label="준비하는 면허">
            {(Object.keys(LICENSE_LABEL) as LicenseType[]).map((lt) => (
              <button key={lt} type="button" className={`pill${course.learner?.licenseType === lt ? ' on' : ''}`} aria-pressed={course.learner?.licenseType === lt} onClick={() => chooseLicense(lt)}>
                {LICENSE_LABEL[lt]}
              </button>
            ))}
          </div>
        )}
      </section>

      {error && (
        <p className="card warn" role="alert">
          {error}
        </p>
      )}

      {course && (
        <>
          <section aria-labelledby="map-title">
            <h2 id="map-title">120분 코스 지도</h2>
            <p className="muted small">학습 80분 + 평가 40분 설계안이에요. 지금은 일부 구간만 열려 있어요.</p>
            <ol className="course-map">
              {course.zones.map((z) => {
                const href =
                  z.status === 'playable' ? `/play/zone/${z.id}` : z.status === 'review' ? '/play/review' : z.status === 'assessment' ? '/exam' : null;
                const body = (
                  <>
                    <span className="zone-icon" aria-hidden>
                      {ZONE_ICON[z.id] ?? '•'}
                    </span>
                    <span className="zone-main">
                      <span className="zone-title">
                        {z.title} <span className="zone-time">{z.window}</span>
                      </span>
                      <span className="zone-sum">{z.summary}</span>
                      {z.status === 'playable' && (
                        <span className="zone-meta">
                          장면 {z.completedCount}/{z.scenarioCount}
                        </span>
                      )}
                    </span>
                    <span className={`zone-badge ${z.status}`}>{z.status === 'coming_soon' ? '준비 중' : z.status === 'review' ? '복습' : z.status === 'assessment' ? '평가' : '열림'}</span>
                  </>
                );
                return (
                  <li key={z.id} className={`zone ${z.status}`}>
                    {href ? (
                      <Link to={href} className="zone-link" data-testid={`zone-${z.id}`}>
                        {body}
                      </Link>
                    ) : (
                      <div className="zone-link disabled" aria-disabled="true">
                        {body}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>

          {bank && (
            <section className="card bank-card">
              <h2>공식 문항 연습</h2>
              <p>
                <span className="badge official">{bank.label}</span>
              </p>
              <p className="small">
                한국도로교통공단이 공개한 학과시험 문제은행 {bank.total}문항 중 {bank.usable}문항을 풀 수 있어요.
                {bank.mediaPending > 0 && ` 그림·영상을 아직 옮기지 못한 ${bank.mediaPending}문항은 '미디어 준비 중'이라 빠져 있어요.`}
              </p>
              <Link className="btn primary" to="/play/bank" data-testid="bank-practice">
                공식 문항 10개 풀기
              </Link>
            </section>
          )}

          <section className="card">
            <h2>최종 평가</h2>
            <p className="small">
              <strong>실전 모의고사 🔒</strong> {course.exam.official.reason}
            </p>
            <p className="small">
              대신 공식 문제은행 문항 {course.exam.practice.questionCount}개, {Math.round(course.exam.practice.durationSeconds / 60)}분 제한의 <strong>연습 평가</strong>를 볼 수 있어요. 결과는 실제 시험 점수가 아니라 “연습 정답률”로 보여요.
            </p>
            <Link className="btn" to="/exam">
              연습 평가 보러 가기
            </Link>
          </section>

          <footer className="small muted foot">
            <p>
              도로 장면은 직접 만든 <strong>{course.contentPack.label}</strong>이에요. 숙련도와 정답률은 이 앱 안의 학습 기록이고, 실제 시험 결과를 예측하거나 운전 능력을 증명하지 않아요.
            </p>
            <p>
              <Link to="/about">자료 출처와 안내</Link>
            </p>
          </footer>
        </>
      )}
    </div>
  );
}
