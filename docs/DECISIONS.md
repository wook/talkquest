# 구현 결정 기록 (DECISIONS)

기준일 2026-12-09. 원본 기획·프롬프트는 `docs/source/`에 그대로 보관한다. 아래는 원본과 달라진 점과 구현 선택이다.

## 0. 사용자 지시로 바뀐 고정 조건

| 원본 조건 | 변경 | 근거 |
|---|---|---|
| 고정 조건 9·10, 5단계: AWS 비공개 S3 + CloudFront + OAC 정적 배포 | **Heroku 배포**로 대체. `Procfile: web: node server.js`, `heroku-postbuild`에서 `vite build`. AWS 문서(DEPLOY_AWS.md)·IaC·S3 업로드 스크립트는 만들지 않는다. | 사용자 지시 “개발 가이드가 aws 기준인데 헤로쿠로 바꿨으니 참고해서 개발” (2026-12-09) |
| 고정 조건 8: 계정·운영 API 서버·클라우드 DB 없음 | **Heroku Postgres 동기화(백업·기기 복원) 추가.** 계정·로그인은 여전히 없음. 익명 기기 UUID로 기록을 업서트/조회. IndexedDB가 여전히 원본(오프라인 우선)이고 서버 실패 시 앱은 로컬로 계속 동작. | 사용자 지시 “디비는 이거 사용해” (Heroku Postgres 생성, 2026-12-09) |
| (유지) 중앙 실시간 통계 없음 | 동기화 API는 백업·복원 전용. 집계 엔드포인트 없음. UI에서도 중앙 통계가 있다고 말하지 않는다. 파일럿 통계는 기존대로 사용자가 내보내는 익명 JSON. | 기획서 §13, 사용자 지시 |
| Heroku 앱 생성·과금 | 이 저장소 작업에서는 Heroku 설정을 건드리지 않는다. 앱 생성·GitHub 연동·main 자동 배포·Postgres 애드온은 사용자가 직접 완료. | 사용자 지시 |

## 1. 스택

- React 19 + TypeScript 6 + Vite 8 정적 SPA, `createHashRouter`(react-router 8) 해시 라우팅.
- IndexedDB는 Dexie 4, 콘텐츠·백업·API 입력 검증은 Zod 4.
- Node: **26.x (Active LTS)** — nodejs.org 배포 목록과 Heroku Node 지원표(2026-11-05 갱신본: 26.x Active LTS, 24.x/22.x Maintenance) 확인. `.nvmrc`=26, `engines.node`=`26.x`, `engines.npm`=`11.x`, `package-lock.json`으로 고정.
- 서버 런타임 의존성은 `express`, `pg`, `zod`만. 빌드 도구(vite, typescript 등)는 devDependencies.
- 외부 CDN 폰트·원격 스크립트 없음. 시스템 폰트 사용.

## 2. 판정·증거

- `normalizeUtterance`: NFKC → 소문자 → 굽은 apostrophe 통일 → seed의 지원 약어만 토큰 단위 확장 → 문장부호 제거 → 공백 정리. 부정어 삭제 없음. fuzzy·부분 문자열 통과 없음.
- 매칭 순서: 현재 턴 accepted → 현재 턴 knownMismatches → 전역 repair → inconclusive. repair가 목표인 M04는 accepted에서 먼저 성공.
- 콘텐츠 로드 시 accepted∩mismatch(정규화 후)가 있으면 실패. 그 외 검증(슬롯·taskValues 일치, modelAnswer∈accepted, checkpoint의 답 비노출, 관문 스킬 선행 학습 등)은 `src/content/validate.ts`.
- 첫 제출: 판정되는 제출(match/mismatch/inconclusive)만 첫 제출을 소모한다. repair 요청과 기술 오류는 소모하지 않는다. **inconclusive도 첫 제출을 소모**한다(보수적 선택: 미확인 뒤 재시도는 독립 첫 응답이 아님). 대신 음성 결과는 제출 전 “다시 말하기”로 버릴 수 있어 오인식 부담을 줄였다.
- 학습 변형(`showAnswerBeforeFirstSubmission: true`)은 예문이 처음부터 보이므로 `hintUsed=true`, 자막이 보이므로 `englishSubtitleUsed=true`로 기록 → 학습 변형은 음성 증거가 되지 않는다. 증거는 확인(checkpoint) 변형에서만 생긴다.
- 증거·간격 분류(evidenceEligible, exposureBeforeAt 스냅샷, elapsed, retentionQualified)는 **저장 시점에 attempt에 고정**하고 ruleVersion을 함께 저장한다. 회화 지도는 현재 ruleVersion 기록만으로 상태를 계산하고 다른 버전 기록은 건수만 표시(재분류 없음).
- 번역(translationUsed): seed에 NPC 대사의 한국어 번역이 없어 번역 도움 UI는 없다. 필드는 계약대로 항상 저장(false).

## 3. 미션 흐름

- 일반 미션: (어제의 기억: due 카드 최대 3) → 오늘의 사건 → 표현 도구 → 학습 변형 대화 → 조건 변경 → 확인 변형 대화 → 결과.
- 관문: (어제의 기억) → 사건 → 학습 변형 리허설(건너뛰기 가능) → 조건 변경 → 확인 변형(관문) → 결과.
- 변형 선택은 완료 횟수로 순환(L1/C1 → L2/C2 …).
- 미션 완료(어떤 방식이든)로 다음 미션이 열린다. 실전 스탬프는 관문 확인 변형의 모든 필수 턴이 첫 제출에서 적격일 때만.
- 진행 중 세션은 단계·턴·도움 사용 이력을 IndexedDB에 저장해 새로고침·뒤로 가기 후 복원. 콘텐츠 버전이 바뀐 진행 중 세션은 ‘abandoned’로 보존하고 새로 시작.

## 4. 보상·복습

- 최초 미션 보상 키는 `first-complete:{courseId}:{missionId}`. 기획서 표의 “콘텐츠 버전과 미션별 1회”를 그대로 키에 넣으면 콘텐츠 오탈자 수정 배포마다 XP가 다시 지급되므로, 버전은 원장 항목에 기록만 하고 키에서는 뺐다(의도적 차이).
- 완료한 미션 재플레이 = 추가 연습 2XP, 현지 날짜당 3회(`extra:{localDate}:{1..3}`).
- 복습 보상 키 `due-review:{dueEventId}`. 카드를 연 시점의 dueEventId로 완료를 기록해, 첫 시도 실패 후 재시도로 끝내도 그 due 이벤트는 1회만 보상.
- 원장 primary key = rewardKey. 같은 rw 트랜잭션 안에서 get→add 하므로 두 탭·새로고침·중복 복원에서도 1회.
- 복습 간격 [1,3,7,14,30]일, 기준은 마지막 실제 노출(예문 보기·연습·제출). 미션 중 연습도 노출로 기록.
- 소품 해금 등급(plant/mug 1, cushion/poster 2, lamp/rug 3)은 seed에 없어 `src/domain/game-config.ts`에 정함.

## 5. 음성

- `BrowserSpeechProvider`(SpeechRecognition/webkit 접두사), `TextPracticeProvider`, 테스트용 `MockSpeechProvider`(항상 inputMode=demo). 프로덕션에서 mock은 `window.__SQ_MOCK_SPEECH__`가 주입된 경우만(테스트 전용).
- TTS 종료 → 사용자 탭 → STT. 녹음 재생(MediaRecorder)은 표현 도구 단계에만 있고 STT와 동시에 쓰지 않는다.
- 음성 상태 머신은 토큰으로 늦은 결과를 버린다(`src/domain/speech-machine.ts`).
- **iOS 27 Safari/WebKit 우회 (WebKit bug 321436, 2026-12-09)**: iOS 27에서는 앱 로드 후 첫 SpeechRecognition 세션만 결과가 오고 두 번째부터 마이크가 아무것도 돌려주지 않는다. `src/services/speech/platform.ts`의 순수 함수 `needsIos27RecognitionWorkaround`(iPhone/iPad WebKit, iPadOS 데스크톱 UA+터치 포함, UA의 `OS 27_` 또는 `Version/27`)가 참일 때만 `BrowserSpeechProvider`가 ① 매 말하기 시작 전에 무음(volume 0) TTS를 재생하고 onend 뒤(onend가 없으면 1.5초 뒤) 인식을 시작, ② `continuous=false`, ③ `stop()`/`abort()`를 호출하지 않는다(취소·최대 시간 초과는 결과만 버리고 인식은 onend로 자연 종료, 다음 세션은 이전 인식 종료를 최대 4초 기다림). 다른 모든 브라우저는 기존 동작 그대로. 테스트: `tests/speech-ios27.test.ts`. 실기기 확인은 DEVICE_CHECKLIST #15. WebKit에서 버그가 고쳐지면 판정 함수 범위를 좁히거나 제거한다.

## 6. 서버 동기화 (Heroku Postgres)

- 접속 정보는 오직 `process.env.DATABASE_URL`(Heroku Postgres 애드온이 설정) + `ssl: { rejectUnauthorized: false }`. 코드·문서·커밋에 접속 문자열 없음.
- `DATABASE_URL`이 없으면 메모리 저장소(로컬 개발·테스트), `SYNC_DISABLED=1`이면 API 503(정적 앱은 정상).
- 서버 시작 시 `CREATE TABLE IF NOT EXISTS` 마이그레이션. 실패해도 정적 앱은 계속 제공.
- 보안 한계: 계정이 없으므로 **기기 UUID(복원 코드)를 아는 사람은 그 백업을 읽고 지울 수 있다.** UI에 경고를 표시한다. 계정 도입 전까지 민감 정보(실명·이메일·녹음)는 저장하지 않는다. 응답 문장(사용자가 말하거나 입력한 영어 문장)은 백업에 포함된다는 점을 설정 화면에서 안내한다.
- 입력: Zod로 기록 종류·ID·시각·payload 검증, 요청 1MB, 요청당 500건, 기록당 32KB, IP당 분당 60요청(단일 다이노 메모리 카운터).

## 7. 보안 헤더·캐시

- server.js가 CSP(`default-src 'self'` 등), `Permissions-Policy: microphone=(self), camera=(), geolocation=()`, nosniff, Referrer-Policy, X-Frame-Options, HSTS(https 뒤에서), `x-forwarded-proto: http` → https 301을 설정.
- `/assets/*` 1년 immutable, `index.html`·`sw.js`·manifest는 `no-cache`. 없는 자산은 404(index.html로 바꾸지 않음). 소스맵 미생성·미제공.
- 빌드 산출물의 meta CSP는 production 빌드에만 삽입(Vite dev의 인라인 preamble과 충돌 방지).
