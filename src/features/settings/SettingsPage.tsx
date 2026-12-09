import { useEffect, useState } from 'react';
import { getCurriculum } from '../../content/loader';
import { Button, Card, Pill } from '../../components/ui';
import { useSettings } from '../../app/settings';
import { recorderSupported } from '../../services/audio/recorder';
import { selectProvider } from '../../services/speech/recognition';
import { getTtsStatus, speak, type TtsStatus } from '../../services/speech/tts';
import { applyRestore, BackupError, exportBackup, exportStats, parseBackup, summarizeRestore, type Backup, type RestoreSummary } from '../../services/storage/backup';
import { clearAll, getMeta, setMeta } from '../../services/storage/repo';
import { adoptDeviceId, deleteRemote, fetchRemoteBackup, getDeviceId, getSyncStatus, pushSync, setSyncEnabled, type SyncStatus } from '../../services/sync/client';
import { uuid } from '../../services/ids';
import { APP_CONFIG } from '../../domain/game-config';

function download(name: string, obj: unknown) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const TABLE_KO: Record<string, string> = {
  attempts: '응답 기록',
  progress: '미션 진행',
  rewards: '보상 원장',
  cards: '복습 카드',
  badges: '배지',
  stamps: '실전 스탬프',
  inventory: '소품',
  dueCompletions: '완료한 복습',
};

export function SettingsPage() {
  const { settings, update } = useSettings();
  const c = getCurriculum();
  const [tts, setTts] = useState<TtsStatus | null>(null);
  const [pending, setPending] = useState<{ backup: Backup; summary: RestoreSummary; fromCode?: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [statsPreview, setStatsPreview] = useState<string | null>(null);
  const [sync, setSync] = useState<SyncStatus | null>(null);
  const [deviceId, setDeviceId] = useState<string>('');
  const [code, setCode] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const stt = selectProvider();

  useEffect(() => {
    getTtsStatus().then(setTts);
    getSyncStatus().then(setSync);
    getDeviceId().then(setDeviceId);
  }, []);

  const onFile = async (f: File | undefined) => {
    setMsg(null);
    if (!f) return;
    if (f.size > APP_CONFIG.backupMaxBytes) return setMsg('파일이 5MiB보다 커요.');
    try {
      const b = parseBackup(await f.text(), f.size);
      setPending({ backup: b, summary: await summarizeRestore(b) });
    } catch (e) {
      setMsg(e instanceof BackupError ? e.message : '파일을 읽지 못했어요.');
    }
  };

  const onRemote = async () => {
    setMsg(null);
    try {
      const b = await fetchRemoteBackup(code);
      setPending({ backup: b, summary: await summarizeRestore(b), fromCode: code });
    } catch (e) {
      setMsg(e instanceof BackupError ? e.message : '가져오지 못했어요.');
    }
  };

  const apply = async () => {
    if (!pending) return;
    try {
      await applyRestore(pending.backup);
      if (pending.fromCode) {
        await adoptDeviceId(pending.fromCode);
        setDeviceId(pending.fromCode.trim().toLowerCase());
      }
      setMsg('복원했어요. 겹치는 기록은 한 번만 남겼어요.');
    } catch {
      setMsg('복원하지 못했어요. 기존 기록은 바뀌지 않았어요.');
    }
    setPending(null);
  };

  const previewStats = async () => {
    let statsId = await getMeta<string | null>('statsId', null);
    if (!statsId) {
      statsId = uuid();
      await setMeta('statsId', statsId);
    }
    setStatsPreview(JSON.stringify(await exportStats(statsId), null, 2));
  };

  const deleteEverything = async () => {
    const remote = sync?.enabled ? await deleteRemote() : true;
    await clearAll();
    setConfirmDelete(false);
    setMsg(remote ? '기기와 서버 백업의 기록을 모두 지웠어요.' : '기기 기록은 지웠지만 서버 백업은 지우지 못했어요. 연결된 뒤 다시 시도하세요.');
    setSync(await getSyncStatus());
  };

  return (
    <div className="settings">
      <Card title="음성 상태">
        <ul className="status-list">
          <li>
            NPC 영어 음성(TTS): {tts === null ? '확인 중' : tts.englishVoice ? <Pill tone="good">{tts.englishVoice}</Pill> : <Pill tone="warn">영어 음성 없음 → 자막 연습</Pill>}
          </li>
          <li>
            음성인식(STT): {stt.kind === 'browser' ? <Pill tone="good">API 있음 (실제 동작은 말해 봐야 알아요)</Pill> : stt.kind === 'mock' ? <Pill tone="warn">데모 입력</Pill> : <Pill tone="warn">미지원 → 텍스트 연습</Pill>}
          </li>
          <li>내 목소리 녹음 재생: {recorderSupported() ? <Pill tone="good">가능</Pill> : <Pill tone="muted">미지원</Pill>}</li>
          <li>오프라인: 텍스트 복습 가능 · 음성인식은 오프라인 보장 안 됨 · 영어 TTS는 기기 음성에 따라 다름</li>
        </ul>
        <p className="small">
          음성인식은 브라우저 기능이에요. 이 앱은 유료 음성 API를 쓰지 않지만, 브라우저 제공자가 음성을 서버에서 처리할 수 있어요. 녹음 파일은 저장·전송하지 않아요.
        </p>
        <Button variant="ghost" onClick={() => void speak('Hello. Nice to meet you.', { rate: settings.ttsRate })}>🔊 음성 테스트</Button>
      </Card>

      <Card title="소리와 움직임">
        <label className="switch">
          <input type="checkbox" checked={settings.soundOn} onChange={(e) => update({ soundOn: e.target.checked })} /> 소리 켜기 (NPC 음성)
        </label>
        <label className="field">
          움직임
          <select value={settings.motion} onChange={(e) => update({ motion: e.target.value as 'system' | 'reduce' | 'full' })}>
            <option value="system">기기 설정 따르기</option>
            <option value="reduce">줄이기</option>
            <option value="full">보통</option>
          </select>
        </label>
        <label className="field">
          NPC 말 속도 {settings.ttsRate.toFixed(1)}
          <input type="range" min={0.6} max={1.1} step={0.1} value={settings.ttsRate} onChange={(e) => update({ ttsRate: Number(e.target.value) })} />
        </label>
      </Card>

      <Card title="기록 관리">
        <p className="small">
          학습 기록은 이 기기(브라우저)에 먼저 저장돼요. 브라우저 데이터 삭제·사생활 보호 모드·기기 변경으로 없어질 수 있으니 백업을 권해요.
        </p>
        <div className="row wrap">
          <Button onClick={() => void exportBackup().then((b) => download(`speakquest-backup-${b.exportedAtUtc.slice(0, 10)}.json`, b))}>백업 파일 내보내기</Button>
          <label className="btn btn-secondary file-btn">
            백업 파일로 복원
            <input type="file" accept="application/json,.json" onChange={(e) => void onFile(e.target.files?.[0])} />
          </label>
        </div>
        <div aria-live="polite">{msg ? <p className="notice">{msg}</p> : null}</div>
        {pending ? (
          <div className="restore-preview" role="region" aria-label="복원 미리보기">
            <h3 className="h3">복원 미리보기</h3>
            <ul className="small">
              {Object.entries(pending.summary.counts).map(([k, v]) => (
                <li key={k}>
                  {TABLE_KO[k] ?? k}: 파일 {v.inFile}개 중 새 기록 {v.new}개
                </li>
              ))}
            </ul>
            {pending.summary.versionNote ? <p className="small warn">{pending.summary.versionNote}</p> : null}
            <div className="row">
              <Button onClick={() => void apply()}>복원 적용</Button>
              <Button variant="ghost" onClick={() => setPending(null)}>취소</Button>
            </div>
          </div>
        ) : null}
      </Card>

      <Card title="서버 백업 (선택)">
        <p className="small">
          켜 두면 학습 기록(응답 문장 포함, 녹음 없음)을 이 앱의 서버에 익명 기기 ID로 백업해요. 계정은 없어요. 서버가 안 되면 기기에서 그대로 계속돼요. 중앙 실시간 통계는 제공하지 않아요.
        </p>
        <label className="switch">
          <input
            type="checkbox"
            checked={sync?.enabled ?? true}
            onChange={(e) => void setSyncEnabled(e.target.checked).then(getSyncStatus).then(setSync)}
          />{' '}
          서버 백업 사용
        </label>
        <p className="small">
          마지막 백업: {sync?.lastOkAt ? new Date(sync.lastOkAt).toLocaleString('ko-KR') : '아직 없음'}
          {sync?.lastError ? ` · ${sync.lastError}` : ''}
        </p>
        <Button variant="secondary" onClick={() => void pushSync().then(setSync)}>지금 백업</Button>
        <details>
          <summary>복원 코드 (다른 기기에서 가져오기)</summary>
          <p className="small warn">이 코드를 아는 사람은 백업을 읽을 수 있어요. 남에게 보여주지 마세요.</p>
          <p className="code" lang="en">{deviceId}</p>
          <label className="field">
            다른 기기의 복원 코드
            <input className="text-input" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" spellCheck={false} />
          </label>
          <Button variant="secondary" onClick={() => void onRemote()} disabled={!code.trim()}>미리보기</Button>
          <p className="small muted">적용하면 이 기기도 그 복원 코드로 계속 백업해요.</p>
        </details>
      </Card>

      <Card title="파일럿 통계 내보내기">
        <p className="small">동의한 파일럿 참가자용. 원문·별명·녹음·복원 코드 없이 날짜·버전·입력 방식·건수만 담아요. 내보내기 전에 내용을 확인하세요.</p>
        <Button variant="secondary" onClick={() => void previewStats()}>내용 미리보기</Button>
        {statsPreview ? (
          <>
            <pre className="preview" tabIndex={0}>{statsPreview.slice(0, 4000)}{statsPreview.length > 4000 ? '\n…' : ''}</pre>
            <Button onClick={() => download('speakquest-stats.json', JSON.parse(statsPreview))}>이 내용으로 내보내기</Button>
          </>
        ) : null}
      </Card>

      <Card title="전체 삭제">
        {confirmDelete ? (
          <div className="row wrap">
            <p className="warn">정말 모든 기록을 지울까요? 되돌릴 수 없어요.</p>
            <Button variant="danger" onClick={() => void deleteEverything()}>모두 지우기</Button>
            <Button variant="ghost" onClick={() => setConfirmDelete(false)}>취소</Button>
          </div>
        ) : (
          <Button variant="danger" onClick={() => setConfirmDelete(true)}>기기와 서버 백업 기록 지우기</Button>
        )}
      </Card>

      <p className="small muted">
        콘텐츠 {c.contentVersion} · 판정 규칙 {c.ruleVersion} · 상태: 영어 전문가 검수 전 초안. {c.claimKo}
      </p>
    </div>
  );
}
