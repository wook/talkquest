import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { initialSpeechState, speechReducer, type RecognitionErrorCode } from '../../domain/speech-machine';
import { selectProvider, type SpeechInputProvider } from '../../services/speech/recognition';
import { cancelSpeech, loadEnglishVoice, speak } from '../../services/speech/tts';
import { APP_CONFIG } from '../../domain/game-config';

/**
 * One microphone consumer per user action: TTS must finish (or be cancelled) before STT starts,
 * and STT only starts from an explicit tap. All async results carry a token; stale ones are dropped.
 */
export function useVoice(opts: { muted: boolean; rate: number }) {
  const [state, dispatch] = useReducer(speechReducer, initialSpeechState);
  const tokenRef = useRef(0);
  const providerRef = useRef<SpeechInputProvider | null>(null);
  const [ttsAvailable, setTtsAvailable] = useState<boolean | null>(null);
  const [sttBlocked, setSttBlocked] = useState<RecognitionErrorCode | null>(null);

  if (!providerRef.current) providerRef.current = selectProvider();
  const provider = providerRef.current;

  useEffect(() => {
    let alive = true;
    loadEnglishVoice().then((v) => alive && setTtsAvailable(!!v));
    const onHide = () => {
      if (document.visibilityState === 'hidden') {
        provider.abort();
        cancelSpeech();
      }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onHide);
      provider.abort();
      cancelSpeech();
    };
  }, [provider]);

  const playNpc = useCallback(
    async (text: string, slow = false) => {
      provider.abort();
      const token = ++tokenRef.current;
      dispatch({ type: 'NPC_START', token });
      const r = await speak(text, { muted: opts.muted, rate: slow ? Math.max(0.55, opts.rate - 0.3) : opts.rate });
      if (r === 'unavailable') setTtsAvailable(false);
      dispatch({ type: 'NPC_END', token });
      return r;
    },
    [provider, opts.muted, opts.rate],
  );

  const listen = useCallback(async () => {
    cancelSpeech();
    const token = ++tokenRef.current;
    dispatch({ type: 'LISTEN_START', token });
    const r = await provider.listen({ timeoutMs: APP_CONFIG.listenTimeoutMs });
    if (r.ok) {
      dispatch({ type: 'RESULT', token, transcript: r.transcript });
      return { token, ...r };
    }
    if (r.code === 'permission_denied' || r.code === 'unsupported' || r.code === 'audio_capture') setSttBlocked(r.code);
    dispatch({ type: 'ERROR', token, code: r.code });
    return { token, ...r };
  }, [provider]);

  const stopAll = useCallback(() => {
    tokenRef.current += 1;
    provider.abort();
    cancelSpeech();
    dispatch({ type: 'RESET' });
  }, [provider]);

  return {
    state,
    dispatch,
    playNpc,
    listen,
    stopAll,
    provider,
    sttAvailable: provider.kind !== 'text' && !sttBlocked,
    sttBlocked,
    ttsAvailable,
  };
}
