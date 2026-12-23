# DECISIONS — 부릉면허 구현 결정

작성 2026-12-23. 기준 문서: 「부릉면허 개발 가이드 v1.0」(2026-12-23). 이전 앱(SpeakQuest)은 태그 `speakquest-final`(f09834b)에 보존했다.

## 배포·서버
| 결정 | 내용 | 가이드와의 차이 / 이유 |
|---|---|---|
| 같은 저장소·같은 Heroku 앱 | `wook/talkquest` main → Heroku 자동 배포. 웹 프로세스 1개. | 가이드 §11 "같은 서비스에 추가" 그대로. 기존 SpeakQuest는 사용자 요청으로 **대체**(삭제)했다. |
| Node 26.x 유지 | `engines.node = 26.x`, `.nvmrc 26` | 가이드 예시의 24.x는 신규 앱 기준. 기존 앱이 26.x로 돌고 있어 런타임 변경을 이번 작업과 섞지 않았다(§10 "Node 버전 변경은 분리"). |
| `/` → `/games/license/` 302 | 루트에는 다른 게임이 없어 진입점을 게임으로 보낸다. | 가이드는 `/games/license/`만 제안. 루트 리디렉트는 사용자 결정 대상(TASKS 참고). |
| 옛 서비스 워커 정리 | `/sw.js`는 SpeakQuest 캐시(`speakquest-*`)만 지우고 스스로 해제한 뒤 열린 탭을 새로고침하는 워커를 준다. | 기존 방문자가 캐시된 옛 화면에 갇히지 않게. 새 게임은 사이트 전체 서비스 워커를 등록하지 않는다(§11). PWA 는 아래 'PWA' 절. |
| 라우팅 순서 | `/healthz`, `/api/health` → `/api/license/v1/*`(JSON 404) → `/api/*` JSON 404 → `/`·`/sw.js` → `/games/license/*` 정적+SPA 폴백 → 그 외 text 404 | §11 통합 순서. 확장자가 있는 파일 404는 HTML이 아니다. |
| Vite base = 라우터 basename | `base: '/games/license/'`, `basename: '/games/license'` | §11. |
| DB | `DATABASE_URL`(없으면 `HEROKU_POSTGRESQL_<COLOR>_URL`)이 있으면 Postgres(`license_*` 테이블 7개), 없으면 메모리 저장소(재시작 시 기록 사라짐). 풀 최대 5. | §12, §17. 옛 `sq_devices`/`sq_records`는 건드리지 않는다(삭제 없음). |
| 마이그레이션 | `Procfile`에 `release: npm run db:migrate` 추가. `CREATE TABLE IF NOT EXISTS` + `license_schema_migrations` 기록. 웹 시작 시에도 같은 멱등 검사를 한 번 더(실패해도 서버는 뜸). | §17. 추가형만. |
| DB TLS | Heroku Postgres 인증서 체인 문제로 **이 pg 풀에만** `ssl.rejectUnauthorized=false`(이전 server.js와 동일). 전역 TLS 검증은 끄지 않는다. | §17 "앱 전체의 인증서 검증을 끄지 않는다". |
| SESSION_SECRET 없음 | Heroku 설정 변경 불가. 게스트 = 서버가 만든 32바이트 무작위 토큰(base64url). DB에는 SHA-256 해시만 저장, 브라우저는 localStorage에 두고 `Authorization: Bearer`로 보낸다. | §15 "서버가 발행한 무작위 ID와 보호된 세션"을 서명 쿠키 대신 고엔트로피 토큰으로 구현. 쿠키를 쓰지 않아 CSRF 표면이 없다. |
| 기능 플래그 | `LICENSE_GAME_ENABLED` 미설정 = 켜짐. `0/false/off/no`면 게임·API가 503. | §11. |
| 서버 TS | 공용 로직(`shared/license/*.ts`)은 지울 수 있는 TS 문법만 써서 Node 26의 타입 제거로 서버에서 직접 import. 서버 빌드 단계가 없다. | 가이드 예시의 `build:server`(tsc) 대신. 프로덕션 의존성 정리 후에도 실행 파일이 남는다. |
| SIGTERM | 새 요청 중단 → 진행 중 요청 마무리 → DB 풀 종료. 진도·평가 마감 시각은 DB에 있어 재시작 후 재개. | §17. |

## 학습 엔진
- **분리(§7)**: RoadState(`shared/license/types.ts`) / Scenario(content pack) / RuleEvaluation(`shared/license/rules.ts`) / Renderer(`src/game/RoadScene.ts`, 장면 모델은 `src/game/layout.ts`) / Feedback(서버 채점 응답).
- **규칙 엔진은 검사기**: 장면의 정답은 사람이 쓰고, 엔진은 RoadState에서 첫 행동을 계산해 정답과 다르면 콘텐츠 검사에서 반려한다. 학습 중에 정답을 생성하지 않는다(§16).
- **채점**: 서버만 채점. `next`·평가 문항 응답에는 정답·해설·보기의 행동 태그가 없다(테스트로 확인). 복수 선택은 집합 비교(`sameChoices`), 학습용은 완전 일치. 같은 `eventId` 재전송은 같은 결과를 돌려주고 두 번 세지 않는다(PK `(learner_id, event_id)`).
- **숙련도(§8)**: 처음 만남/연습 중/확인 중/익숙함/다시 확인. 힌트 사용·오답 직후 재시도는 독립 정답이 아님. '잘 모르겠어요'로 맞힌 것은 연습 중까지만. 익숙함은 2개 장면군·3회·5분 이상 간격의 지연 재확인 필요. 숙련도는 자체 예시 장면에만 적용하고, 공식 문항은 '풀이/다시 볼 문항' 수로만 센다(키워드 태그가 거칠어서).
- **추천**: 최근 오답 4 + 핵심 안전 2 + 복습 시각 초과 1.5 + 처음 만나는 개념 2 + 확신 오답 오개념 2 − 최근 같은 장면군 5 − 이미 본 장면 3. 설명 가능한 규칙, ML 없음.
- **재도전**: '조건이 바뀐 장면으로 재도전'은 같은 개념·다른 familyId 장면을 준다(차 색만 바꾼 장면 아님).
- **재개**: 답하기 전 새로고침하면 같은 장면을 다시 준다. 통신이 끊긴 답은 localStorage 대기열에 같은 eventId로 남겨 다시 보낸다.

## 콘텐츠
- 자체 예시 장면 30개(6개 템플릿: 신호 교차로·신호 없는 교차로·일반 도로·보호구역·회전교차로·고속도로 합류). 모두 '개발용 예시 · 법규 검수 필요'.
- 공식 문제은행(2026-11-30 시행) 1136문항을 가져와 1098문항 사용(동영상 35문항 966~1000번은 '영상 문항 준비 중', 2026-12-23 재분류). 화면 라벨 '공식 문제은행 (2026-11-30 시행)'. 공식 해설 사용. 미디어를 확실히 짝짓지 못한 문항은 '미디어 준비 중'으로 제외(텍스트만으로 바꾸지 않음). 상세: CONTENT_REVIEW.md.
- 크라운 도서 내용은 쓰지 않았다(§3).

## 평가
- `ExamBlueprint.blueprintStatus = pending_verification`, groups·scoringPolicy 비어 있음 → **실전 모의고사 잠김**(API 409 `blueprint_unverified`).
- **2026-12-23 배점 조사 결과: 공식 근거 없음 → 계속 잠금.** 확인한 곳(모두 직접 열어 봄): ① 공단 학과시험 안내(safedriving.or.kr selectDtGuide08) — 40분·객관식·40문제·1종 70/2종 60점만 있음. ② 2026.11.30 시행 문제은행 공지(bbscttSn=1955) — "총 40문항이 임의 방식으로 출제" 외 구성 없음. ③ 문제은행 PDF 본문 전체 — '배점'·출제 구성 표 없음. ④ 도로교통법 시행령 제50조 ② — 100점 만점·합격선만. ⑤ 시행규칙 제62조·제63조 — 출제·관리, 법령 95%/점검 요령 5% 비율만. ⑥ 도로교통법·시행령·시행규칙 전문에서 '배점' 0회. 유형별 구성(문장형 2점·사진/일러스트 3점·동영상 5점 등)은 민간 사이트에만 있고 사이트마다 문항 수가 다르며 한 곳은 공단 공식 발표가 아니라고 밝힘 → 쓰지 않음. 근거 목록은 `blueprint.verificationEvidence` 와 코스 API `exam.official.checkedSources` 로 화면('확인한 곳')에 그대로 보인다. 공단에 공식 배점 공개 여부를 문의하는 것이 다음 단계(사용자 결정 필요).
- 대신 **연습 평가**: 공식 문항 40개, 40분(서버 `expiresAt`), 학습·이전 평가에서 본 `sourceFamilyId`를 빼고 무작위 선택(부족하면 재사용 수를 표시). 결과는 "연습 정답률 %"와 맞힌 수만. 공식 합격 기준(1종 70·2종 60)은 비교 불가 안내와 함께 참고로만, 합격 확률·합격 표시 없음. 유형 구성은 실제 시험과 다를 수 있다(무작위).
- 마감 후 답 저장은 409, 마감 후 조회 시 자동 확정(`timeout`), 제출은 한 번만 확정(재전송은 같은 결과).

## 화면
- 모바일 세로 우선, 버튼 44px 이상, 문제·조건·해설은 DOM 텍스트(캔버스 아님), PC 숫자키·Enter, 움직임 줄이기(점멸 애니메이션·이동 생략), 큰 글자, 색 외에 글자·화살표(신호 조건 목록, 화살표 등화) 제공.
- 2.5D: 세로로 살짝 눌린 탑다운 + 건물 앞면. 둥근 차체와 헤드라이트 눈. 신호·표지·노면은 벡터로 직접 그림(생성 이미지 없음).
- 차고: '확인 중/익숙함' 개념 수로 색 해금(속도·경적 보상 없음).

## 관리자 화면 (§16) — 2026-12-23
- **켜는 조건**: 환경 변수 `ADMIN_TOKEN`(16자 이상). 없거나 짧으면 `/api/license/v1/admin/*` 는 모두 JSON 404(존재를 드러내지 않음). 이번 작업에서 Heroku 설정은 바꾸지 않았다 → 운영에서는 **꺼져 있다**. 켜려면 사용자가 `heroku config:set ADMIN_TOKEN=<긴 무작위 문자열> -a talkquest-c7eb0d4f858a`.
- **인증**: `Authorization: Bearer <ADMIN_TOKEN>`, SHA-256 다이제스트를 `timingSafeEqual` 로 비교. 화면(`/games/license/admin`)은 토큰을 그 탭의 sessionStorage 에만 둔다. 관리자 개인 계정·권한 단계는 없다(토큰 1개 = 관리자 1명). 감사 기록의 actor 는 `admin`.
- **흐름**: 초안 등록(JSON, 장면·이론 카드) → 자동 검사(공용 `validatePack` + 규칙 엔진 + 공개 장면은 revision 증가 필수) → 미리보기(규칙 엔진 첫 행동, 조건 글, 도로 그림, 정답) → '샘플 재생·출제 검사 완료' 표시 → 내용·권리 검토(사실 상태·이용 조건·확인자·확인일·조항·근거·출처 표시를 각각 독립 필드로) → 공개 후보 선택 → ContentPack 새 버전 공개 → 철회(이유 필수). 상태는 `license_content_drafts`, 공개본은 `license_content_packs`, 기록은 `license_admin_audit`.
- **공개 반영**: 새 팩을 공용 검사기로 다시 검사한 뒤 메모리의 콘텐츠를 교체한다(웹 프로세스 1개 전제). 서버 시작 시 철회되지 않은 최신 공개본을 DB 에서 읽는다. 버전이 바뀌면 진행 중 세션은 `content_version_changed`(409)로 새 세션을 시작한다. 과거 시도·평가 기록은 item revision 과 contentVersion 을 그대로 가진다.
- **'전문가 검수 완료(reviewed)'** 는 관리자 검토에서 확인자 이름·확인일을 적을 때만 들어간다. 업로드 JSON 이나 도구가 스스로 `reviewed` 를 붙이면 자동 검사가 막는다.
- **신고 처리**: `license_content_reports` 에 `status/handler/fixed_revision/resolution_note/updated_at` 열을 추가(ALTER … ADD COLUMN IF NOT EXISTS, 기존 행 보존).

## 게스트 기록 옮기기 (§15) — 2026-12-23
- 계정이 없으므로 '계정 연결' 대신 **기기 이전 코드**. `POST /transfer-codes`(게스트 인증) → 서버가 12자(혼동 문자 제외 31자 알파벳, 약 59비트) 코드를 만들고 `SHA-256('transfer:'+code)` 만 `license_transfer_codes` 에 저장. 10분 만료, 1회용, 새 코드를 만들면 이전 미사용 코드는 즉시 무효, 한 시간에 6개까지.
- `POST /transfer-codes/redeem`: **SQL 문 1개(CTE)** 로 '미사용·미만료 코드 소비 + 학습자 token_hash 교체'를 함께 한다. 같은 코드를 두 기기가 동시에 써도 한 쪽만 성공. 기록(시도·숙련도·평가·진단)은 학습자 ID 에 그대로 있으므로 복사·병합이 없고 **이중 반영이 생기지 않는다**. 원래 기기의 열쇠는 401 → 새 게스트로 시작하고 홈에 안내.
- 받는 기기에 있던 다른 게스트 기록은 **합치지 않는다**(같은 문항 풀이를 두 번 세지 않기 위해). 틀린·쓴·만료된 코드는 같은 404 로 답해 코드 존재 여부를 알 수 없게 한다.
- 복구 한계는 설정 화면에 적었다: 브라우저 데이터를 지운 뒤에는 코드를 만들 수 없어 되찾을 수 없음, 본인 확인 수단 없음.

## PWA (§15) — 2026-12-23
- `manifest.webmanifest`(scope·start_url·id = `/games/license/`, 아이콘 192/512 PNG + SVG). 서비스 워커는 `/games/license/sw.js`, **scope `/games/license/`**(사이트 전체 아님). 루트 `/sw.js` 는 그대로 옛 SpeakQuest 정리용.
- 빌드 때 Vite 플러그인이 `sw.js` 를 만든다: 캐시 이름 `bureung-shell-<ContentPack 버전>-<빌드 해시>`, 미리 저장 목록 = index.html·해시된 JS/CSS(관리자 화면 제외)·아이콘·manifest. 새 버전이 활성화되면 `bureung-shell-*` 의 옛 캐시를 지운다.
- **캐시하지 않는 것**: `/api/` 전부(채점·정답·게스트 기록·평가), 공식 문제은행 그림(`/media/`, 재배포 권리 미확인). 그래서 규칙·문항·정답은 항상 서버의 현재 ContentPack 에서 오고, 만료된 규칙으로 오프라인 학습이 이어질 수 없다.
- 탐색 요청은 네트워크 우선(새 배포를 바로 받음), 오프라인이면 캐시된 화면 틀 + '오프라인' 안내. 학습 답은 기존처럼 localStorage 대기열(같은 eventId)로 보관 후 재전송. **연습/실전 평가는 온라인 전용**: 오프라인이면 시작 버튼을 끈다.
