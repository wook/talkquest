import { useEffect, useRef, useState } from 'react';
import { fillFrame, getVariant } from '../../content/loader';
import type { Mission } from '../../content/schema';
import { npcById } from '../../content/npcs';
import { Button, Card, NpcAvatar } from '../../components/ui';
import { todaysEvent } from '../../domain/events';
import { TempRecorder, recorderSupported } from '../../services/audio/recorder';
import { cancelSpeech, speak } from '../../services/speech/tts';
import { recordExposureNow } from '../../services/storage/repo';
import { useSettings } from '../../app/settings';
import type { SlotMap } from '../../domain/types';

export function EventStage({ mission, variantId, onNext, lastSlots, lastZoneId, replay }: { mission: Mission; variantId: string; onNext: () => void; lastSlots?: SlotMap; lastZoneId?: string; replay: boolean }) {
  const v = getVariant(variantId)?.variant;
  if (!v) return null;
  const ev = todaysEvent({ zoneId: mission.zoneId, npcId: v.npcId, weekday: new Date().getDay(), lastSlots, lastZoneId });
  const npc = npcById(v.npcId);
  return (
    <Card className="event">
      <p className="eyebrow">오늘의 사건 · Lv{mission.level}{mission.kind === 'gate' ? ' 관문' : ''}{replay ? ' · 다시 연습' : ''}</p>
      <h1 className="title">{mission.titleKo}</h1>
      <div className="npc-line">
        <NpcAvatar id={v.npcId} />
        <div className="bubble">
          <div className="bubble-name">{npc.nameKo}</div>
          <p>{ev.lineKo}</p>
        </div>
      </div>
      <p>
        <strong>{v.sceneKo}</strong> — {v.roleCardKo}
      </p>
      {mission.kind === 'gate' && mission.reviewInstructionKo ? <p className="notice">{mission.reviewInstructionKo} 먼저 연습 대화를 하고, 조건이 바뀐 관문 대화에 도전해요.</p> : null}
      <p className="small muted">시간 제한은 없어요. 말하기 시도는 몇 번이든 괜찮아요.</p>
      <Button className="btn-block" onClick={onNext}>시작하기</Button>
    </Card>
  );
}

export function ToolsStage({ mission, variantId, onNext }: { mission: Mission; variantId: string; onNext: () => void }) {
  const { settings } = useSettings();
  const v = getVariant(variantId)?.variant;
  const recRef = useRef<TempRecorder | null>(null);
  const [recState, setRecState] = useState<'idle' | 'recording' | 'ready' | 'unsupported' | 'denied'>(recorderSupported() ? 'idle' : 'unsupported');
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') {
        recRef.current?.cleanup();
        setUrl(null);
        setRecState((s) => (s === 'unsupported' ? s : 'idle'));
      }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      recRef.current?.cleanup();
      cancelSpeech();
    };
  }, []);

  if (!v) return null;
  const frames = mission.newFrames.map((f) => fillFrame(f, v.taskValues));

  const toggleRecord = async () => {
    if (!recRef.current) recRef.current = new TempRecorder();
    const r = recRef.current;
    if (recState === 'recording') {
      const u = await r.stop();
      setUrl(u);
      setRecState(u ? 'ready' : 'idle');
      return;
    }
    cancelSpeech();
    setUrl(null);
    const s = await r.start();
    setRecState(s === 'recording' ? 'recording' : s === 'denied' ? 'denied' : s === 'unsupported' ? 'unsupported' : 'idle');
  };

  const next = async () => {
    recRef.current?.cleanup();
    const now = new Date().toISOString();
    for (const t of v.turns) await recordExposureNow(t.skillId, now);
    onNext();
  };

  return (
    <Card title="표현 도구 받기" className="tools">
      <p className="small muted">오늘 쓸 문장이에요. 듣고 소리 내어 따라 말해 보세요.</p>
      <ul className="frames">
        {frames.map((f) => (
          <li key={f}>
            <span className="en big" lang="en">{f}</span>
            <Button variant="ghost" aria-label={`${f} 듣기`} onClick={() => void speak(f, { muted: !settings.soundOn, rate: settings.ttsRate })}>🔊</Button>
          </li>
        ))}
      </ul>
      {mission.vocabulary.length ? (
        <>
          <h3 className="h3">단어</h3>
          <ul className="vocab">
            {mission.vocabulary.map((w) => (
              <li key={w.en}>
                <span lang="en">{w.en}</span> <span className="muted">{w.ko}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <div className="recorder">
        <h3 className="h3">내 목소리 들어보기</h3>
        {recState === 'unsupported' ? (
          <p className="small muted">이 브라우저에서는 녹음 재생을 쓸 수 없어요. 다른 학습은 그대로 할 수 있어요.</p>
        ) : recState === 'denied' ? (
          <p className="small warn">마이크 권한이 없어 녹음하지 못했어요.</p>
        ) : (
          <>
            <Button variant="secondary" onClick={() => void toggleRecord()} aria-pressed={recState === 'recording'}>
              {recState === 'recording' ? '⏹ 녹음 멈추기' : '⏺ 따라 말하며 녹음'}
            </Button>
            {url ? <audio controls src={url} aria-label="방금 녹음한 내 목소리" /> : null}
            <p className="small muted">녹음은 이 화면에서만 잠깐 재생되고 저장·전송되지 않아요. 음성인식과 동시에 쓰지 않아요.</p>
          </>
        )}
      </div>
      <Button className="btn-block" onClick={() => void next()}>대화하러 가기</Button>
    </Card>
  );
}

export function ChangeStage({ variantId, onNext }: { variantId: string; onNext: () => void }) {
  const v = getVariant(variantId)?.variant;
  if (!v) return null;
  return (
    <Card className="change">
      <p className="eyebrow">조건이 바뀌었어요</p>
      <h2 className="title">새 주문 카드</h2>
      <ul className="conditions">
        {v.taskSummaryKo.split(' / ').map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      <p className="small muted">이번에는 예문과 영어 자막이 처음엔 숨겨져 있어요. 상대 말은 몇 번이든 다시 듣거나 “Could you say that again?”으로 되물을 수 있어요. 예문을 열어도 계속할 수 있고, 그 시도는 도움 사용으로 기록돼요.</p>
      <Button className="btn-block" onClick={onNext}>도전하기</Button>
    </Card>
  );
}
