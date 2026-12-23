/**
 * 부릉면허 shared types (client + server). Erasable TypeScript only:
 * the server imports these files directly through Node's type stripping.
 *
 * Separation (guide §7):
 *   RoadState      - logical road model (never screen coordinates)
 *   Scenario       - questions, conditions, learning goal, reviewed expected action
 *   RuleEvaluation - rules that apply, allowed / forbidden actions, extra checks
 *   Renderer       - Phaser scene drawing a RoadState (client only)
 *   Feedback       - result, reason, sources, retry guidance (server response)
 */

import type { ConditionLine } from './signalTone.ts';

export type LicenseType = 'KR_CLASS_1_ORDINARY' | 'KR_CLASS_2_ORDINARY';

export type TemplateId =
  | 'signal_intersection'
  | 'unsignal_intersection'
  | 'straight_road'
  | 'roundabout'
  | 'school_zone'
  | 'highway_merge'
  /** 출발 전·정차 후: 차 안(좌석·안전띠)과 문 열기 판단 */
  | 'pre_drive';

export type Approach = 'S' | 'N' | 'E' | 'W';
export type Intent = 'straight' | 'right' | 'left' | 'lane_change_left' | 'merge' | 'enter_roundabout';

export type VehicleSignal = 'none' | 'green' | 'yellow' | 'red' | 'flashing_yellow' | 'flashing_red';
export type ArrowSignal = 'none' | 'green' | 'yellow' | 'red';
export type PedSignal = 'none' | 'green' | 'green_flashing' | 'red';
export type PedestrianState = 'crossing' | 'waiting_to_cross' | 'walking_away';

export interface Crosswalk {
  id: string;
  /** near = 내 차 앞(정지선 바로 뒤) / after_turn = 우회전 후 만나는 횡단보도 / midblock = 교차로가 아닌 도로 위 */
  location: 'near' | 'after_turn' | 'far' | 'midblock';
  signal: PedSignal;
  pedestrians: PedestrianState[];
}

export interface OtherVehicle {
  id: string;
  kind: 'car' | 'bus' | 'truck' | 'ambulance' | 'bike';
  /** relative to the ego car: which leg the vehicle comes from */
  from: 'ahead' | 'left' | 'right' | 'behind' | 'mainline';
  intent: 'straight' | 'right' | 'left' | 'circulating' | 'through';
  /** close_ahead / far_ahead = 같은 차로 앞차 (안전거리 판단) */
  state: 'in_intersection' | 'arriving_same_time' | 'approaching' | 'queued_beyond' | 'adjacent_lane' | 'gap_available' | 'close_ahead' | 'far_ahead';
  sirenOn?: boolean;
}

export interface Sign {
  kind: 'stop' | 'yield' | 'school_zone' | 'speed_limit' | 'roundabout' | 'no_lane_change';
  value?: number;
}

export interface Occupant {
  seat: 'driver' | 'front' | 'rear_left' | 'rear_right';
  kind: 'adult' | 'infant';
  belted: boolean;
  /** 영유아: 유아보호용 장구 장착 여부 */
  childSeat?: boolean;
}

export interface Cabin {
  /** depart = 출발하려는 순간, exit = 정차 후 문을 열고 내리려는 순간 */
  purpose: 'depart' | 'exit';
  occupants: Occupant[];
}

export interface RoadState {
  templateId: TemplateId;
  /** Korea drives on the right */
  driveSide: 'right';
  ego: {
    approach: Approach;
    intent: Intent;
    /** where the car is at the decision point */
    position: 'approaching' | 'before_stop_line' | 'stopped_at_line' | 'in_intersection' | 'accel_lane' | 'mid_road';
    speedKmh: number;
    turnSignal: 'none' | 'left' | 'right';
  };
  signals: {
    vehicle: VehicleSignal;
    /** 우회전 삼색등 (dedicated right-turn signal). 'none' = not installed */
    rightTurn: ArrowSignal;
    leftArrow: ArrowSignal;
  };
  crosswalks: Crosswalk[];
  vehicles: OtherVehicle[];
  signs: Sign[];
  laneMarking?: 'dashed' | 'solid_white' | 'none';
  officer?: { present: boolean; gesture: 'stop' | 'go' };
  /** space beyond the intersection on my path */
  exitClear: boolean;
  zone: 'none' | 'school';
  conditions: { weather: 'clear' | 'rain'; time: 'day' | 'night' };
  nearIntersection: boolean;
  /** pre_drive only */
  cabin?: Cabin;
}

/** Abstract decision a rule produces. Scenario choices are tagged with one of these. */
export type ActionId =
  | 'proceed' // 진행 (보통 속도)
  | 'proceed_slowly' // 서행하며 진행
  | 'stop_then_proceed' // 일시정지 후 안전 확인하고 진행
  | 'stop_and_wait' // 정지하고 기다림 (지금 진행 불가)
  | 'yield_then_proceed' // 양보(먼저 보내고) 후 진행
  | 'pull_right_yield' // 우측 가장자리로 진로 양보
  | 'avoid_intersection_stop' // 교차로를 피하여 일시정지
  | 'keep_lane' // 차로 유지 (진로 변경 안 함)
  | 'change_lane_with_signal' // 방향지시등 후 안전 확인하고 진로 변경
  | 'fasten_seatbelts' // 출발 전 모든 좌석 안전띠(영유아는 보호용 장구) 먼저
  | 'slow_down' // 속도를 줄인다 (안전거리·제한속도·악천후 감속)
  | 'speed_through' // 속도를 높여 통과 (항상 오답 계열)
  | 'horn_and_go'; // 경적 후 진행 (항상 오답 계열)

export interface RuleEvaluation {
  /** what the rules say to do first */
  required: ActionId;
  allowed: ActionId[];
  forbidden: ActionId[];
  ruleIds: string[];
  /** things the learner must still check (DOM text) */
  checks: string[];
}

export interface Choice {
  id: string;
  text: string;
  action?: ActionId;
}

export interface Question {
  id: string;
  revision: number;
  kind: 'action' | 'reason' | 'check';
  prompt: string;
  choices: Choice[];
  requiredSelectionCount: number;
  conceptIds: string[];
}

export interface AnswerKey {
  questionId: string;
  questionRevision: number;
  correctChoiceIds: string[];
  explanation: string;
  /** per wrong choice: what condition was missed (shown after submission only) */
  choiceFeedback?: Record<string, string>;
  sourceRefs: string[];
}

export interface Scenario {
  id: string;
  revision: number;
  familyId: string;
  /** groups semantically identical items so learning and assessment never overlap */
  sourceFamilyId: string;
  zoneId: string;
  title: string;
  goal: string;
  roadState: RoadState;
  conceptIds: string[];
  misconceptionId?: string;
  criticalSafety: boolean;
  hint: string;
  questions: Question[];
  answers: AnswerKey[];
  outcome: { correct: string; unsafe: string };
  sourceRefs: string[];
  review: {
    factualStatus: 'draft_needs_legal_review' | 'ai_first_check_needs_expert' | 'reviewed';
    rightsStatus: 'own_content';
    label: '개발용 예시';
    /** 사람 확인자 (관리자 화면의 내용 검토에서만 기록) */
    reviewer?: string;
    reviewedAt?: string;
  };
  /** 법령 대조 기록 (AI 1차 대조 · 사람 전문가 검수 아님) */
  legalReview?: LegalReview;
  status: 'published' | 'withdrawn';
  /** withdrawn 사유 (예: 자료 점검 중) */
  withdrawnReason?: string;
}

export interface LegalRef {
  sourceId: string;
  /** 조·항·호 또는 별표 위치 */
  article: string;
  /** 대조한 원문 핵심 구절 (요약 금지, 원문 일부) */
  quote: string;
}

export interface LegalReview {
  status: 'ai_first_check_done' | 'unverifiable';
  checkedAt: string;
  checkedBy: 'AI 1차 대조';
  refs: LegalRef[];
  note?: string;
}

export interface Concept {
  id: string;
  title: string;
  domain: string;
  criticalSafety: boolean;
  summary: string;
}

export interface Source {
  id: string;
  title: string;
  url: string;
  publisher: string;
  retrievedAt: string;
  effectiveFrom?: string;
  rightsStatus: 'fact_reference_only' | 'own_content' | 'public_download_unverified_commercial';
  verification: 'fetched_and_checked' | 'not_fetched_needs_check';
  evidence: string;
}

export interface Zone {
  id: string;
  order: number;
  title: string;
  minutes: number;
  window: string;
  summary: string;
  decisionBudget: number;
  status: 'playable' | 'coming_soon' | 'review' | 'assessment';
  /** 출발과 진단: 면허 선택·튜토리얼·진단이 있는 구간 */
  kind?: 'start' | 'drive';
}

/** 핵심 카드 / 이론 도감: 법령 근거와 공식 문항 개념 태그로 연결 */
export interface TheoryCard {
  id: string;
  domain: string;
  title: string;
  points: string[];
  /** 근거 출처 (pack.sources) */
  sourceRefs: string[];
  /** 공식 문제은행 conceptIds 와 연결 */
  bankConceptIds: string[];
  /** 같은 개념의 자체 장면 (pack.concepts) */
  conceptIds: string[];
  core: boolean;
}

export interface DiagnosisChoice {
  id: string;
  text: string;
  action: ActionId;
  /** 이 보기를 고르면 드러나는 오개념 */
  misconceptionId?: string;
}

/** 출발과 진단의 초기 오개념 진단 문항: 실제 장면의 RoadState 에 연결해 규칙 엔진으로 검사 */
export interface DiagnosisQuestion {
  id: string;
  basedOn: string;
  prompt: string;
  choices: DiagnosisChoice[];
  correctChoiceId: string;
  explanation: string;
  conceptIds: string[];
}

export interface ExamBlueprint {
  id: string;
  jurisdiction: 'KR';
  licenseTypes: LicenseType[];
  questionCount: number;
  durationSeconds: number;
  passScore: Record<LicenseType, number>;
  blueprintStatus: 'pending_verification' | 'verified';
  groups: unknown[];
  scoringPolicy: unknown;
  verificationEvidence: string[];
}

export interface ContentPack {
  id: string;
  version: string;
  jurisdiction: 'KR';
  effectiveFrom: string;
  status: 'dev_example';
  label: string;
  concepts: Concept[];
  sources: Source[];
  zones: Zone[];
  scenarios: Scenario[];
  cards: TheoryCard[];
  diagnosis: DiagnosisQuestion[];
  blueprint: ExamBlueprint;
}

/* ---------- learner-facing (answer-free) shapes ---------- */

export type PublicQuestion = Question;

export interface PublicScenario {
  id: string;
  revision: number;
  familyId: string;
  zoneId: string;
  title: string;
  goal: string;
  roadState: RoadState;
  conceptIds: string[];
  hint: string;
  questions: PublicQuestion[];
  label: string;
  conditionLines: string[];
  /** same lines as segments; the signal-state part carries a tone */
  conditionParts: ConditionLine[];
}

export type MasteryState = 'new' | 'practicing' | 'checking' | 'familiar' | 'recheck';

export const MASTERY_LABEL: Record<MasteryState, string> = {
  new: '처음 만남',
  practicing: '연습 중',
  checking: '확인 중',
  familiar: '익숙함',
  recheck: '다시 확인',
};

export interface Evidence {
  scenarioId: string;
  familyId: string;
  at: number;
  actionCorrect: boolean;
  reasonCorrect: boolean;
  hintUsed: boolean;
  afterWrong: boolean;
  certainty: 'sure' | 'unsure';
}

export interface ConceptProgress {
  conceptId: string;
  state: MasteryState;
  evidence: Evidence[];
  nextReviewAt: number | null;
  updatedAt: number;
}

/* ---------- official question bank (guide §3-4) ---------- */

export type BankMediaKind = 'text' | 'photo' | 'illustration' | 'sign' | 'video';

/** One item of a question bank. Official items are imported as drafts and validated before use. */
export interface BankItem {
  id: string;
  revision: number;
  /** official = KoROAD 공개 문제은행, own = 자체 예시 */
  origin: 'official' | 'own';
  sourceId: string;
  /** item number as printed in the source file */
  sourceItemNo: number | null;
  sourceFamilyId: string;
  mediaKind: BankMediaKind;
  /** ready = media extracted and checked (or text item); pending = 미디어 준비 중 → never used in assessments */
  mediaStatus: 'ready' | 'pending';
  mediaFile?: string;
  prompt: string;
  choices: Choice[];
  requiredSelectionCount: number;
  /** prompt asks for the wrong / not-applicable option (틀린 것, 아닌 것 …) */
  negation: boolean;
  correctChoiceIds: string[];
  explanation: string;
  conceptIds: string[];
  licenseTypes: LicenseType[];
  extraction: 'draft_extracted' | 'auto_checked' | 'human_checked';
  /** problems found by the PDF parser (before shared validation) */
  parseIssues?: string[];
  issues: string[];
  conditions?: string[];
  page?: number;
  label: string;
}

export interface BankSource extends Source {
  fileName: string;
  sha256: string;
  itemCount: number;
}

export interface QuestionBank {
  id: string;
  source: BankSource;
  items: BankItem[];
}
