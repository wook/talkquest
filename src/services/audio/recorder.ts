/**
 * Temporary self-recording for "내 목소리 듣기". Separate from speech recognition:
 * never runs at the same time as STT, never stored or exported. Blob URL is revoked on cleanup.
 */
const CANDIDATE_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/aac'];

export function pickRecorderMime(isTypeSupported: (t: string) => boolean): string | null {
  for (const t of CANDIDATE_TYPES) {
    try {
      if (isTypeSupported(t)) return t;
    } catch {
      /* ignore */
    }
  }
  return null;
}

export function recorderSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.MediaRecorder !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia &&
    pickRecorderMime((t) => MediaRecorder.isTypeSupported(t)) !== null
  );
}

export class TempRecorder {
  private stream: MediaStream | null = null;
  private rec: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  url: string | null = null;

  async start(): Promise<'recording' | 'unsupported' | 'denied' | 'busy'> {
    if (this.rec) return 'busy';
    if (!recorderSupported()) return 'unsupported';
    const mime = pickRecorderMime((t) => MediaRecorder.isTypeSupported(t));
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return 'denied';
    }
    this.revoke();
    this.chunks = [];
    this.rec = new MediaRecorder(this.stream, mime ? { mimeType: mime } : undefined);
    this.rec.ondataavailable = (e) => {
      if (e.data.size) this.chunks.push(e.data);
    };
    this.rec.start();
    return 'recording';
  }

  stop(): Promise<string | null> {
    const rec = this.rec;
    if (!rec) return Promise.resolve(this.url);
    return new Promise((resolve) => {
      rec.onstop = () => {
        const blob = new Blob(this.chunks, { type: rec.mimeType || 'audio/webm' });
        this.chunks = [];
        this.stopTracks();
        this.rec = null;
        this.url = blob.size ? URL.createObjectURL(blob) : null;
        resolve(this.url);
      };
      try {
        rec.stop();
      } catch {
        this.cleanup();
        resolve(null);
      }
    });
  }

  private stopTracks(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }

  revoke(): void {
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
  }

  /** stop tracks, drop recorder and revoke the object URL (route change / hidden / unmount) */
  cleanup(): void {
    try {
      if (this.rec && this.rec.state !== 'inactive') this.rec.stop();
    } catch {
      /* ignore */
    }
    this.rec = null;
    this.chunks = [];
    this.stopTracks();
    this.revoke();
  }
}
