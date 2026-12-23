# QA_REPORT — 부릉면허 1차 배포 전 검사 (2026-12-23)

환경: Node 26.15.1 (linux arm64 샌드박스), Chromium headless(Playwright 1.66), 메모리 저장소 + PGlite(Postgres 호환).

| 검사 | 명령 | 결과 |
|---|---|---|
| Lint | `npm run lint` | 통과 |
| 타입 | `npm run typecheck` | 통과 |
| 단위·API | `npm test` (Vitest) | 6파일 70개 통과 |
| 콘텐츠 | `npm run content:validate` | 오류 0 · 경고 0 (장면 30, 문항 61, 진행형 정답 12/정지·양보형 18 · 문제은행 1136 중 1131 사용, 제외 5) |
| 빌드 | `npm run build` | 통과 · 첫 화면 JS 112KB(gzip) + CSS 2.6KB, Phaser 318KB(gzip, 도로 화면에서 지연 로드), 문항 그림 2.7MB(필요한 문항에서만 로드) |
| e2e | `npm run test:e2e` | 8개 통과 (모바일 360×740 7개, 데스크톱 1개) |
| Heroku 유사 | `npm run heroku:check` | 통과 (HEAD 클론 → npm ci → heroku-postbuild → prune → db:migrate → `/healthz` `/api/health` `/`(302) `/games/license/` 자식 경로 `/api/license/v1/course` API 404 JSON · 에셋 404 비HTML · 해시 에셋 200) |

## 단위·API 테스트가 지키는 것
- 규칙: 조건 하나만 다른 장면 쌍 13종에서 정답이 달라짐(우회전 미정지/정지, 우회전 삼색등 적/녹, 회전 후 보행자 건넘/멀어짐, 녹색 정체/비어 있음, 황색 정지선 전/교차로 안, 적색/황색 점멸, 경찰 정지/진행, 신호 없는 교차로 오른쪽/왼쪽 차, 보호구역 안/밖 빈 횡단보도, 구급차 교차로 부근/일반 도로, 실선/점선). 정답이 그려진 조건과 다르면 콘텐츠 검사가 반려.
- 채점: 집합 비교(순서·중복 무시, 초과·부족·미응답 오답), 서버 저장 키로만 채점, 클라이언트가 보낸 정답 여부 무시.
- 숙련도: 힌트·오답 직후 정답 제외, 다시 확인, 장면군 2개·이유 정답 필요, '잘 모르겠어요'는 연습 중까지, 지연 재확인.
- 정답 선노출 없음: `next`·평가 문항 응답의 모든 키를 훑어 `correctChoiceIds/explanation/choiceFeedback/action/answers` 없음 확인(장면·공식 문항 모두).
- eventId 중복 전송: 같은 결과, 한 번만 집계.
- 권한: 다른 게스트의 세션·평가 조회/답안 404, 토큰 없으면 401, 관리자 API 403.
- 평가: 실전 모의고사 409, 연습 평가 40문항·2400초, 진행 중 재시작 시 같은 평가 재개, 마감 후 답 저장 409, 마감 후 조회 시 자동 확정(timeout), 재제출 같은 결과, 학습에서 본 sourceFamilyId 제외, 합격 확률 필드 없음.
- 저장소: 메모리와 PGlite(PgRepo, 마이그레이션 두 번 실행) 모두 같은 API 테스트 통과.
- 라우팅: `/` 302, 자식 경로 SPA 폴백(no-cache), 에셋·API 404 비HTML, 옛 `/sw.js` 자기 해제 워커, 보안 헤더.
- 장면 모델: 30개 장면 모두 그림의 보행자·차량·횡단보도·신호 상태가 RoadState와 같고 화면 밖으로 나가지 않음.

## 눈으로 확인한 것 (스크린샷)
- 홈(코스 지도·준비 중 표시·공식 문항 카드·잠긴 실전 모의고사), 신호 거리 7장면, 교차로 마을(신호 없는 교차로·회전교차로), 생활 도로(보호구역 붉은 노면·표지), 위험 예측(구급차·합류), 피드백 화면, 공식 문항 그림 6개 대응.

## 확인하지 못한 것
- 실제 Heroku Postgres에서의 release 단계(로그를 볼 수 없음) — 배포 후 `/api/health`의 `db` 값과 학습 흐름으로 간접 확인.
- iPhone Safari·Android 실기기, 실제 모바일 회선 속도, 30fps 측정 → DEVICE_CHECKLIST.md.
- 스크린리더 읽기 순서.
- 콘텐츠의 법규 정확성(사람 검수 필요) → CONTENT_REVIEW.md.

## 운영 확인 (2026-12-23 10:45 KST, dbe6a60 배포 후)
- `/healthz` ok · `/` 302 → `/games/license/` · `/games/license/` 새 에셋 `index-BpP7oEkN.js` · 자식 경로 200 · API 404 JSON · `/sw.js` 자기 해제 워커 · 문항 그림 webp 200.
- 게스트 → 학습 세션 → next(정답 없음) → attempt(서버 채점, 숙련도 '연습 중') → 같은 eventId 재전송 중복 처리 → 변형 장면(다른 장면군) → 실전 모의고사 409 → 연습 평가 40문항·2400초 → 답 저장 → 제출·재제출 같은 결과 → 다른 게스트 404 → 공식 문항 연습: 모두 정상.
- **`/api/health`의 `store`가 `memory`**: 실행 중인 dyno에 `DATABASE_URL`이 없다. 진도·평가 기록은 dyno 재시작(하루 1회 이상) 때 사라진다. Heroku Postgres 애드온 연결 여부는 이쪽에서 확인할 수 없다(설정 변경 금지). 애드온이 색 이름(`HEROKU_POSTGRESQL_<COLOR>_URL`)으로만 붙어 있는 경우를 위해 그 변수도 읽도록 했다(다음 배포에서 확인).
