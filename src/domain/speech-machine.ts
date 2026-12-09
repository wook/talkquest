/**
 * Voice turn state machine: idle -> npcSpeaking -> ready -> listening -> confirming -> submitting -> feedback.
 * Every async source (TTS end, STT result/error) carries the token it was started with.
 * Late events from an older token are dropped, so a slow recognition result can never land on a new turn.
 */
export type SpeechPhase = 'idle' | 'npcSpeaking' | 'ready' | 'listening' | 'confirming' | 'submitting' | 'feedback';

export type RecognitionErrorCode =
  | 'unsupported'
  | 'permission_denied'
  | 'no_speech'
  | 'network'
  | 'aborted'
  | 'audio_capture'
  | 'timeout'
  | 'busy'
  | 'unknown';

export interface SpeechState {
  phase: SpeechPhase;
  token: number;
  transcript?: string;
  error?: RecognitionErrorCode;
  consecutiveFailures: number;
}

export type SpeechEvent =
  | { type: 'NPC_START'; token: number }
  | { type: 'NPC_END'; token: number }
  | { type: 'LISTEN_START'; token: number }
  | { type: 'RESULT'; token: number; transcript: string }
  | { type: 'ERROR'; token: number; code: RecognitionErrorCode }
  | { type: 'SUBMIT' }
  | { type: 'FEEDBACK' }
  | { type: 'RETRY' }
  | { type: 'RESET' };

export const initialSpeechState: SpeechState = { phase: 'idle', token: 0, consecutiveFailures: 0 };

export function speechReducer(s: SpeechState, e: SpeechEvent): SpeechState {
  switch (e.type) {
    case 'NPC_START':
      if (e.token <= s.token || s.phase === 'submitting') return s;
      return { ...s, phase: 'npcSpeaking', token: e.token, transcript: undefined, error: undefined };
    case 'NPC_END':
      if (e.token !== s.token || s.phase !== 'npcSpeaking') return s;
      return { ...s, phase: 'ready' };
    case 'LISTEN_START':
      // only from ready/idle/feedback(after a retry). A duplicate start while listening is ignored.
      if (s.phase === 'listening' || s.phase === 'submitting') return s;
      if (e.token <= s.token) return s;
      return { ...s, phase: 'listening', token: e.token, transcript: undefined, error: undefined };
    case 'RESULT':
      if (e.token !== s.token || s.phase !== 'listening') return s;
      if (!e.transcript.trim()) return { ...s, phase: 'ready', error: 'no_speech', consecutiveFailures: s.consecutiveFailures + 1 };
      return { ...s, phase: 'confirming', transcript: e.transcript, consecutiveFailures: 0 };
    case 'ERROR':
      if (e.token !== s.token || s.phase !== 'listening') return s;
      return { ...s, phase: 'ready', error: e.code, consecutiveFailures: e.code === 'aborted' ? s.consecutiveFailures : s.consecutiveFailures + 1 };
    case 'SUBMIT':
      if (s.phase !== 'confirming' && s.phase !== 'ready' && s.phase !== 'idle' && s.phase !== 'feedback') return s;
      return { ...s, phase: 'submitting' };
    case 'FEEDBACK':
      if (s.phase !== 'submitting') return s;
      return { ...s, phase: 'feedback' };
    case 'RETRY':
      return { ...s, phase: 'ready', transcript: undefined, error: undefined };
    case 'RESET':
      return { ...initialSpeechState, token: s.token };
  }
}

export function speechPhaseLabelKo(p: SpeechPhase): string {
  return {
    idle: '준비',
    npcSpeaking: '상대가 말하는 중',
    ready: '준비',
    listening: '듣는 중',
    confirming: '확인',
    submitting: '처리 중',
    feedback: '결과',
  }[p];
}

export function recognitionErrorKo(code: RecognitionErrorCode): string {
  return {
    unsupported: '이 브라우저는 음성인식을 지원하지 않아요. 텍스트로 계속할 수 있어요.',
    permission_denied: '마이크 권한이 꺼져 있어요. 브라우저 설정에서 허용하거나 텍스트로 계속하세요.',
    no_speech: '목소리를 듣지 못했어요. 다시 말하거나 텍스트로 답할 수 있어요.',
    network: '브라우저 음성 서비스에 연결하지 못했어요. 잠시 뒤 다시 하거나 텍스트로 계속하세요.',
    aborted: '음성 듣기를 멈췄어요.',
    audio_capture: '마이크를 찾지 못했어요. 텍스트로 계속할 수 있어요.',
    timeout: '응답을 받지 못했어요. 다시 시도하거나 텍스트로 계속하세요.',
    busy: '이미 듣는 중이에요.',
    unknown: '브라우저에서 목소리를 확인하지 못했어요.',
  }[code];
}
