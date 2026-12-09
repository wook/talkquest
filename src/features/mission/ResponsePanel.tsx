import { useEffect, useId, useState } from 'react';
import { Button } from '../../components/ui';
import { recognitionErrorKo, speechPhaseLabelKo } from '../../domain/speech-machine';
import { useSettings } from '../../app/settings';
import { sttSubmission, type SubmissionInput } from './judge';
import type { useVoice } from './useVoice';

type Voice = ReturnType<typeof useVoice>;

/**
 * Speak (explicit tap) -> confirm/edit recognised sentence -> submit, or type an answer.
 * Normal voice input is ALWAYS confirmed by the learner before submission.
 */
export function ResponsePanel({
  voice,
  disabled,
  onSubmit,
  onTechnical,
  resetKey,
}: {
  voice: Voice;
  disabled?: boolean;
  onSubmit: (s: SubmissionInput) => void;
  onTechnical: (code: string) => void;
  resetKey: string;
}) {
  const { settings, update } = useSettings();
  const [text, setText] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [original, setOriginal] = useState<string | null>(null);
  const [showIntro, setShowIntro] = useState(false);
  const [mode, setMode] = useState<'voice' | 'text'>(voice.sttAvailable ? 'voice' : 'text');
  const inputId = useId();
  const confirmId = useId();
  const phase = voice.state.phase;

  useEffect(() => {
    setText('');
    setConfirmText('');
    setOriginal(null);
  }, [resetKey]);

  useEffect(() => {
    if (!voice.sttAvailable) setMode('text');
  }, [voice.sttAvailable]);

  const startListening = async () => {
    setOriginal(null);
    const r = await voice.listen();
    if (r.ok) {
      setOriginal(r.transcript);
      setConfirmText(r.transcript);
    } else if (r.code !== 'aborted' && r.code !== 'busy') {
      onTechnical(r.code);
    }
  };

  const onSpeakTap = () => {
    if (!settings.micIntroSeen) {
      setShowIntro(true);
      return;
    }
    void startListening();
  };

  const submitVoice = () => {
    if (original === null || !confirmText.trim()) return;
    const providerMode = voice.provider.inputMode === 'stt' ? 'stt' : 'demo';
    onSubmit(sttSubmission(original, confirmText.trim(), providerMode));
    setOriginal(null);
  };

  const submitText = () => {
    const t = text.trim();
    if (!t) return;
    onSubmit({ inputMode: 'typed', submittedText: t, transcriptEdited: false });
    setText('');
  };

  const err = voice.state.error;
  const confirming = phase === 'confirming' && original !== null;

  return (
    <div className="response">
      <div className="mode-switch" role="group" aria-label="응답 방식">
        <Button variant={mode === 'voice' ? 'secondary' : 'ghost'} aria-pressed={mode === 'voice'} disabled={!voice.sttAvailable} onClick={() => setMode('voice')}>
          🎤 말하기
        </Button>
        <Button variant={mode === 'text' ? 'secondary' : 'ghost'} aria-pressed={mode === 'text'} onClick={() => setMode('text')}>
          ⌨️ 텍스트
        </Button>
      </div>

      {mode === 'voice' && voice.sttAvailable ? (
        <div className="voice-box">
          <p className="speech-status" data-phase={phase}>
            <span className={`dot dot-${phase}`} aria-hidden="true" /> 상태: <strong>{speechPhaseLabelKo(phase)}</strong>
          </p>
          {showIntro ? (
            <div className="mic-intro" role="dialog" aria-label="마이크 사용 안내">
              <p>말하기를 누르면 브라우저가 마이크 권한을 물어요. 허용하지 않아도 텍스트로 계속 배울 수 있어요.</p>
              <p className="small">
                음성인식은 브라우저가 제공하는 기능이에요. 이 앱은 유료 음성 API를 호출하지 않지만, 브라우저 제공자(예: Google, Apple)가 음성을 서버에서 처리할 수 있어요. 녹음 파일은 저장하지 않아요.
              </p>
              <Button
                onClick={() => {
                  update({ micIntroSeen: true });
                  setShowIntro(false);
                  void startListening();
                }}
              >
                알겠어요, 말하기
              </Button>
              <Button variant="ghost" onClick={() => { setShowIntro(false); setMode('text'); }}>
                텍스트로 할게요
              </Button>
            </div>
          ) : confirming ? (
            <div className="confirm">
              <label htmlFor={confirmId}>이렇게 들렸어요. 맞으면 제출하세요. (고치면 텍스트 연습으로 기록돼요)</label>
              <input id={confirmId} className="text-input" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} />
              <div className="row">
                <Button onClick={submitVoice} disabled={disabled || !confirmText.trim()}>제출</Button>
                <Button variant="secondary" onClick={() => void startListening()} disabled={disabled}>다시 말하기</Button>
              </div>
            </div>
          ) : (
            <div className="row">
              <Button className="btn-mic" onClick={onSpeakTap} disabled={disabled || phase === 'listening' || phase === 'submitting'} aria-describedby={err ? `${inputId}-err` : undefined}>
                {phase === 'listening' ? '듣는 중…' : '🎤 눌러서 말하기'}
              </Button>
              {phase === 'listening' ? (
                <Button variant="ghost" onClick={() => voice.stopAll()}>멈추기</Button>
              ) : null}
            </div>
          )}
          {err && !confirming ? (
            <p id={`${inputId}-err`} className="notice warn">
              {voice.state.consecutiveFailures >= 2 ? '브라우저에서 목소리를 확인하지 못했어요. ' : ''}
              {recognitionErrorKo(err)}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="text-box">
          {!voice.sttAvailable ? (
            <p className="small muted">
              {voice.sttBlocked ? recognitionErrorKo(voice.sttBlocked) : '이 브라우저에서는 음성인식을 쓸 수 없어요.'} 소리 내어 말해 본 뒤 입력해 보세요. 텍스트 기록은 음성 실전 기록과 따로 저장돼요.
            </p>
          ) : null}
          <label htmlFor={inputId}>영어로 입력</label>
          <div className="row">
            <input
              id={inputId}
              className="text-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitText();
              }}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="send"
            />
            <Button onClick={submitText} disabled={disabled || !text.trim()}>제출</Button>
          </div>
        </div>
      )}
    </div>
  );
}
