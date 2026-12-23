/** Thin API client for /api/license/v1. The guest token lives in localStorage and goes in a Bearer header. */
import type { LicenseType, PublicScenario, RoadState } from '../shared/license/types.ts';
import type { ConditionLine } from '../shared/license/signalTone.ts';

const API = '/api/license/v1';
const TOKEN_KEY = 'bureung.guestToken';
const QUEUE_KEY = 'bureung.pendingAttempts';

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message?: string) {
    super(message || code);
    this.status = status;
    this.code = code;
  }
}

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

async function call<T>(method: string, path: string, body?: unknown, auth = true): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  const token = getToken();
  if (auth && token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'error', data.message);
  return data as T;
}

let ensuring: Promise<void> | null = null;
/** Creates a guest learner once; a stale token (e.g. DB reset) is replaced transparently. */
export function ensureGuest(licenseType?: LicenseType): Promise<void> {
  if (ensuring) return ensuring;
  ensuring = (async () => {
    if (getToken()) {
      try {
        await call('GET', '/me');
        return;
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 401)) throw e;
        clearToken();
        // the key stopped working (e.g. progress was moved to another device with a 기기 이전 코드)
        sessionStorage.setItem('bureung.keyReplaced', '1');
      }
    }
    const g = await call<{ token: string }>('POST', '/guest-session', { licenseType }, false);
    localStorage.setItem(TOKEN_KEY, g.token);
  })().finally(() => {
    ensuring = null;
  });
  return ensuring;
}

export interface Zone {
  id: string;
  order: number;
  title: string;
  minutes: number;
  window: string;
  summary: string;
  status: 'playable' | 'coming_soon' | 'review' | 'assessment';
  scenarioCount: number;
  completedCount: number;
  playable: boolean;
}
export interface BankSummary {
  id: string;
  label: string;
  title: string;
  url: string;
  effectiveFrom: string;
  total: number;
  usable: number;
  mediaPending: number;
  byMedia: Record<string, number>;
  videoPending: number[];
}
export interface Course {
  contentPack: { label: string; version: string; scenarioCount: number };
  zones: Zone[];
  bank: BankSummary[];
  exam: {
    official: { available: boolean; reason: string; checkedSources?: string[]; questionCount: number; durationSeconds: number; passScore: Record<string, number> };
    practice: { available: boolean; questionCount: number; durationSeconds: number };
  };
  learner: { id: string; licenseType: LicenseType } | null;
  diagnosis: { questionCount: number; done: boolean; weakConceptIds: string[]; recommendedZoneId: string | null };
  cards: { count: number };
  time: StudyTime | null;
}
export interface StudyTime {
  activeSeconds: number;
  elapsedSeconds: number;
  learningBudgetSeconds: number;
  note: string;
}
export interface DiagnosisQuestion {
  id: string;
  prompt: string;
  conditionLines: string[];
  conditionParts: ConditionLine[];
  choices: { id: string; text: string }[];
}
export interface DiagnosisResult {
  correct: number;
  total: number;
  items: { id: string; selected: string; correct: boolean; correctChoiceId: string; explanation: string; misconceptionId: string | null }[];
  weakConcepts: { id: string; title: string }[];
  recommendedZoneId: string;
  note: string;
}
export interface TheoryCardView {
  id: string;
  domain: string;
  title: string;
  points: string[];
  core: boolean;
  bankConceptIds: string[];
  conceptIds: string[];
  bankCount: number;
  scenarioCount: number;
  sources: SourceRef[];
}
export interface PublicBankItem {
  id: string;
  revision: number;
  origin: 'official' | 'own';
  label: string;
  sourceItemNo: number | null;
  mediaKind: string;
  mediaUrl: string | null;
  conditions: string[];
  prompt: string;
  choices: { id: string; text: string }[];
  requiredSelectionCount: number;
  negation: boolean;
  conceptIds: string[];
}
export interface SessionInfo {
  id: string;
  mode: 'zone' | 'bank' | 'review';
  zoneId: string | null;
  status: string;
  targetCount: number;
  answered: number;
  activeSeconds: number;
}
export type NextResponse =
  | { session: SessionInfo; done: true; summary: { answered: number; correct: number; activeSeconds: number } }
  | { session: SessionInfo; done: false; kind: 'scenario'; scenario: PublicScenario; retryOf?: string | null; reviewDue?: { conceptId: string; title: string; step: string } | null }
  | { session: SessionInfo; done: false; kind: 'bank'; item: PublicBankItem; retryOf?: string | null };

export interface QuestionResult {
  questionId: string;
  kind: string;
  selected: string[];
  correct: boolean;
  unanswered: boolean;
  correctChoiceIds: string[];
  explanation: string;
  missed: string[];
}
export interface SourceRef {
  id: string;
  title: string;
  url?: string;
  publisher?: string;
  verification?: string;
}
export type AttemptResult =
  | { kind: 'scenario'; chosenAction: string; correctAction: string; actionCorrect: boolean; reasonCorrect: boolean; allCorrect: boolean; questions: QuestionResult[]; outcome: string; sources: SourceRef[]; variantAvailable: boolean; label: string; legal?: LegalView | null }
  | { kind: 'bank'; correct: boolean; selected: string[]; correctChoiceIds: string[]; explanation: string; explanationLabel: string; sources: SourceRef[]; label: string };
export interface LegalView {
  status: string;
  checkedAt: string;
  checkedBy: string;
  refs: { sourceId: string; article: string; quote: string; sourceTitle?: string; url?: string }[];
}
export interface AttemptResponse {
  duplicate: boolean;
  result: AttemptResult;
  session: SessionInfo;
  mastery: { conceptId: string; title: string; state: string; label: string; previous: string | null }[];
}
export interface AttemptBody {
  eventId: string;
  itemKind: 'scenario' | 'bank';
  itemId: string;
  answers: Record<string, string[]>;
  hintUsed: boolean;
  certainty: 'sure' | 'unsure';
  activeMs: number;
}

export const api = {
  course: () => call<Course>('GET', '/course'),
  me: () => call<{ id: string; licenseType: LicenseType }>('GET', '/me'),
  setLicenseType: (licenseType: LicenseType) => call('PATCH', '/me', { licenseType }),
  startSession: (body: { mode: 'zone' | 'bank' | 'review'; zoneId?: string; conceptId?: string }) => call<SessionInfo>('POST', '/learning-sessions', body),
  next: (sessionId: string, variantOf?: string) => call<NextResponse>('GET', `/learning-sessions/${sessionId}/next${variantOf ? `?variantOf=${encodeURIComponent(variantOf)}` : ''}`),
  attempt: (sessionId: string, body: AttemptBody) => call<AttemptResponse>('POST', `/learning-sessions/${sessionId}/attempts`, body),
  progress: () => call<Progress>('GET', '/progress'),
  startExam: (mode: 'practice' | 'official') => call<ExamView>('POST', '/exams', { mode }),
  exam: (id: string) => call<ExamView>('GET', `/exams/${id}`),
  answerExam: (id: string, itemId: string, choiceIds: string[]) => call<{ ok: boolean }>('PUT', `/exams/${id}/answers/${encodeURIComponent(itemId)}`, { choiceIds }),
  submitExam: (id: string) => call<ExamView>('POST', `/exams/${id}/submit`),
  createTransferCode: () => call<{ code: string; expiresAt: number; serverNow: number }>('POST', '/transfer-codes'),
  redeemTransferCode: (code: string) => call<{ token: string; learner: { id: string; licenseType: LicenseType }; replacedGuestOnThisDevice: boolean; note: string }>('POST', '/transfer-codes/redeem', { code }),
  heartbeat: (sessionId: string, seq: number, activeMs: number, keepalive = false) =>
    fetch(`${API}/learning-sessions/${sessionId}/heartbeat`, {
      method: 'POST',
      keepalive,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${getToken() ?? ''}` },
      body: JSON.stringify({ seq, activeMs }),
    }).then((r) => r.ok),
  diagnosis: () => call<{ questions: DiagnosisQuestion[]; result: DiagnosisResult | null }>('GET', '/diagnosis'),
  submitDiagnosis: (answers: Record<string, string>, certainty: Record<string, 'sure' | 'unsure'>) => call<DiagnosisResult>('POST', '/diagnosis', { answers, certainty }),
  cards: () => call<{ domains: { domain: string; cards: TheoryCardView[] }[]; count: number; note: string }>('GET', '/cards', undefined, false),
  report: (body: { itemKind: 'scenario' | 'bank'; itemId: string; reason: string; note?: string }) => call('POST', '/content-reports', body),
};

export interface Progress {
  concepts: { id: string; title: string; domain: string; criticalSafety: boolean; summary: string; state: string | null; label: string }[];
  bank: { answered: number; correctNow: number; toReview: number; totalUsable: number };
  scenarios: { answered: number; total: number };
  activeSeconds: number;
  time: StudyTime;
  schedule: { conceptId: string; title: string; state: string; label: string; step: string; dueAt: number; dueInSeconds: number }[];
  exams: { id: string; submittedAt: number; correct: number; total: number; practiceRate: number }[];
  note: string;
}
export interface ExamItem extends PublicBankItem {
  order: number;
  selected?: string[];
  correct?: boolean;
  correctChoiceIds?: string[];
  explanation?: string;
}
export interface ExamView {
  id: string;
  label: string;
  notice: string;
  startedAt: number;
  expiresAt: number;
  serverNow: number;
  submitted: boolean;
  reusedCount: number;
  answers: Record<string, string[]>;
  items: ExamItem[];
  result?: {
    correct: number;
    total: number;
    unanswered: number;
    practiceRate: number;
    reason: string;
    criticalSafetyMisses: string[];
    officialCriteria: { KR_CLASS_1_ORDINARY: number; KR_CLASS_2_ORDINARY: number; note: string };
    productTarget: { value: number; note: string };
  };
}

/* ---------- offline queue: same eventId is re-sent, the server dedupes ---------- */

interface Pending {
  sessionId: string;
  body: AttemptBody;
}
const readQueue = (): Pending[] => {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
  } catch {
    return [];
  }
};
const writeQueue = (q: Pending[]) => localStorage.setItem(QUEUE_KEY, JSON.stringify(q));

/** Sends an attempt; on a network failure the attempt is kept (same eventId) for a later retry. */
export async function submitAttempt(sessionId: string, body: AttemptBody): Promise<AttemptResponse> {
  try {
    return await api.attempt(sessionId, body);
  } catch (e) {
    if (!(e instanceof ApiError)) {
      writeQueue([...readQueue().filter((p) => p.body.eventId !== body.eventId), { sessionId, body }]);
    }
    throw e;
  }
}
export async function flushQueue(): Promise<number> {
  let sent = 0;
  for (const p of readQueue()) {
    try {
      await api.attempt(p.sessionId, p.body);
      sent += 1;
      writeQueue(readQueue().filter((x) => x.body.eventId !== p.body.eventId));
    } catch (e) {
      if (e instanceof ApiError) writeQueue(readQueue().filter((x) => x.body.eventId !== p.body.eventId));
      else break;
    }
  }
  return sent;
}
export const pendingCount = () => readQueue().length;

export function newEventId(): string {
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return 'ev_' + [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export type { RoadState };
