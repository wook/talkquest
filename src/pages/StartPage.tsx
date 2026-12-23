import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ApiError, api, ensureGuest, type DiagnosisQuestion, type DiagnosisResult } from '../api.ts';
import type { LicenseType } from '../../shared/license/types.ts';
import { Choices } from '../components/Choices.tsx';
import { ConditionText, SignalText } from '../components/SignalText.tsx';
import { signalSegments } from '../../shared/license/signalTone.ts';

const LICENSE_LABEL: Record<LicenseType, string> = { KR_CLASS_1_ORDINARY: '1종 보통', KR_CLASS_2_ORDINARY: '2종 보통' };
const ZONE_TITLE: Record<string, string> = { start: '출발과 진단', prep: '운전 준비 마을', signal: '신호 거리', intersection: '교차로 마을', local: '생활 도로', hazard: '위험 예측 코스' };

type Step = 'license' | 'controls' | 'diagnosis' | 'result';

/** 출발과 진단 (guide §5, 0-5분): 면허 선택 → 기본 조작 → 6문항 초기 오개념 진단 → 추천 시작 구간 */
export function StartPage() {
  const [step, setStep] = useState<Step>('license');
  const [license, setLicense] = useState<LicenseType | null>(null);
  const [questions, setQuestions] = useState<DiagnosisQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [unsure, setUnsure] = useState<Record<string, boolean>>({});
  const [idx, setIdx] = useState(0);
  const [result, setResult] = useState<DiagnosisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    ensureGuest()
      .then(() => Promise.all([api.me(), api.diagnosis()]))
      .then(([me, d]) => {
        setLicense(me.licenseType);
        setQuestions(d.questions);
        if (d.result) setResult(d.result);
      })
      .catch(() => setError('서버에 연결하지 못했어요.'));
  }, []);

  const pickLicense = async (lt: LicenseType) => {
    setLicense(lt);
    await api.setLicenseType(lt).catch(() => {});
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const certainty = Object.fromEntries(questions.map((q) => [q.id, unsure[q.id] ? 'unsure' : 'sure'])) as Record<string, 'sure' | 'unsure'>;
      setResult(await api.submitDiagnosis(answers, certainty));
      setStep('result');
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(e instanceof ApiError && e.message !== e.code ? e.message : '진단을 저장하지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  const q = questions[idx];
  return (
    <div className="start-page">
      <div className="play-head">
        <Link to="/" className="back">
          ← 지도
        </Link>
        <h1>출발과 진단</h1>
      </div>
      <ol className="steps" aria-label="진행 단계">
        {(['license', 'controls', 'diagnosis', 'result'] as Step[]).map((s, i) => (
          <li key={s} className={step === s ? 'on' : ''} aria-current={step === s ? 'step' : undefined}>
            {i + 1}. {s === 'license' ? '면허 선택' : s === 'controls' ? '기본 조작' : s === 'diagnosis' ? '진단 6문항' : '추천'}
          </li>
        ))}
      </ol>
      {error && (
        <p className="card warn" role="alert">
          {error}
        </p>
      )}

      {step === 'license' && (
        <section className="card" data-testid="start-license">
          <h2>어떤 면허를 준비하나요?</h2>
          <p className="small">두 면허의 학과시험은 같은 문제은행에서 40문항이 나오고, 합격 기준만 달라요 (1종 보통 70점, 2종 보통 60점).</p>
          <div className="license-pick" role="group" aria-label="준비하는 면허">
            {(Object.keys(LICENSE_LABEL) as LicenseType[]).map((lt) => (
              <button key={lt} type="button" className={`pill${license === lt ? ' on' : ''}`} aria-pressed={license === lt} onClick={() => pickLicense(lt)}>
                {LICENSE_LABEL[lt]}
              </button>
            ))}
          </div>
          <button type="button" className="btn primary wide" disabled={!license} onClick={() => setStep('controls')}>
            다음: 기본 조작
          </button>
        </section>
      )}

      {step === 'controls' && (
        <section className="card" data-testid="start-controls">
          <h2>이렇게 진행해요</h2>
          <ol className="howto">
            <li>
              <strong>멈춘 장면을 봐요.</strong> 도로 그림과 함께 <em>지금 보이는 조건</em>이 글로 나와요. 색이 잘 안 보이면 글을 읽으면 돼요.
            </li>
            <li>
              <strong>행동을 골라요.</strong> “지금 가장 먼저 할 행동”을 하나 골라요.
            </li>
            <li>
              <strong>이유를 골라요.</strong> 그 행동을 고른 조건을 골라요. 확신이 없으면 “잘 모르겠어요”를 눌러요. 그런 답은 연습 기록으로만 남아요.
            </li>
            <li>
              <strong>결과를 봐요.</strong> 내 판단대로 차가 움직이고, 근거 조문과 놓친 조건을 보여줘요. “조건이 바뀐 장면으로 재도전”으로 같은 원칙을 다시 적용해요.
            </li>
          </ol>
          <p className="small muted">PC에서는 숫자 1~5로 보기를 고르고 Enter로 넘어가요. 설정에서 큰 글자·움직임 줄이기를 켤 수 있어요.</p>
          <div className="row">
            <button type="button" className="btn primary" onClick={() => setStep('diagnosis')} data-testid="to-diagnosis">
              다음: 진단 6문항
            </button>
            <Link className="btn" to="/play/zone/start">
              튜토리얼 장면 먼저 해보기
            </Link>
          </div>
        </section>
      )}

      {step === 'diagnosis' && q && (
        <section className="question card" data-testid="diagnosis" aria-live="polite">
          <p className="step">
            진단 {idx + 1}/{questions.length} · 점수가 아니라 학습 순서를 정하는 데 써요
          </p>
          {q.conditionLines.length > 0 && (
            <ul className="bank-conditions small">
              {(q.conditionParts ?? q.conditionLines.map(signalSegments)).map((l, i) => (
                <li key={i}>
                  <ConditionText line={l} />
                </li>
              ))}
            </ul>
          )}
          <h3 className="prompt">{q.prompt}</h3>
          <Choices name={q.prompt} choices={q.choices} required={1} selected={answers[q.id] ? [answers[q.id]!] : []} onChange={(ids) => setAnswers({ ...answers, [q.id]: ids[0] ?? '' })} keyboard />
          <label className="toggle small">
            <input type="checkbox" checked={!!unsure[q.id]} onChange={(e) => setUnsure({ ...unsure, [q.id]: e.target.checked })} /> 잘 모르겠어요
          </label>
          <div className="row">
            {idx > 0 && (
              <button type="button" className="btn" onClick={() => setIdx(idx - 1)}>
                이전
              </button>
            )}
            {idx < questions.length - 1 ? (
              <button type="button" className="btn primary" disabled={!answers[q.id]} onClick={() => setIdx(idx + 1)}>
                다음
              </button>
            ) : (
              <button type="button" className="btn primary" disabled={!answers[q.id] || busy || questions.some((x) => !answers[x.id])} onClick={submit} data-testid="diagnosis-submit">
                진단 마치기
              </button>
            )}
          </div>
        </section>
      )}

      {(step === 'result' || (step !== 'diagnosis' && step !== 'license' && step !== 'controls')) && result && (
        <DiagnosisSummary result={result} questions={questions} />
      )}
      {step === 'license' && result && (
        <p className="small muted">
          이미 진단을 마쳤어요 ({result.correct}/{result.total}). 다시 하면 새 결과로 추천 순서가 바뀌어요.{' '}
          <Link to={`/play/zone/${result.recommendedZoneId}`}>추천 구간으로 바로 가기</Link>
        </p>
      )}
    </div>
  );
}

function DiagnosisSummary({ result, questions }: { result: DiagnosisResult; questions: DiagnosisQuestion[] }) {
  return (
    <section className="card" data-testid="diagnosis-result">
      <h2>진단 결과</h2>
      <p>
        6문항 중 {result.correct}개를 맞혔어요. <span className="small muted">{result.note}</span>
      </p>
      {result.weakConcepts.length > 0 ? (
        <>
          <p className="small">먼저 다시 볼 개념 (추천 순서를 앞당겨요):</p>
          <ul className="mastery-chips">
            {result.weakConcepts.map((c) => (
              <li key={c.id} className="chip recheck">
                {c.title}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="small">헷갈리는 개념이 드러나지 않았어요. 코스 순서대로 진행해요.</p>
      )}
      <details className="small">
        <summary>문항별 해설 보기</summary>
        <ol>
          {result.items.map((it) => {
            const q = questions.find((x) => x.id === it.id);
            return (
              <li key={it.id}>
                {it.correct ? '✓' : '✕'} {q?.prompt}
                <br />
                <span className="muted">정답: {q?.choices.find((c) => c.id === it.correctChoiceId)?.text}</span>
                <br />
                <SignalText text={it.explanation} />
              </li>
            );
          })}
        </ol>
      </details>
      <div className="row">
        <Link className="btn primary" to={`/play/zone/${result.recommendedZoneId}`} data-testid="start-recommended">
          추천: {ZONE_TITLE[result.recommendedZoneId] ?? '코스'}부터
        </Link>
        <Link className="btn" to="/play/zone/start">
          튜토리얼 장면
        </Link>
      </div>
    </section>
  );
}
