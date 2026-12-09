# 출시 전 점검 보고 (6단계)

기준일 2026-12-09. 자동 검사는 이 저장소 샌드박스(Linux arm64, Node 26.14.0, Chromium headless shell 159)에서 실행했다.

## 실행 방법

```bash
npm ci
npm run verify       # eslint + tsc --noEmit + vitest + vite build
npm run test:e2e     # Playwright (먼저 npm run build; server.js를 PORT=4173으로 띄움)
npm run heroku:check # Heroku 빌드 순서 재현 (clean clone → ci → heroku-postbuild → prune → node server.js)
```

## 자동 검사 결과 (마지막 실행)

| 스크립트 | 결과 |
|---|---|
| `npm run lint` (eslint 10 + typescript-eslint) | 통과, 경고 0 |
| `npm run typecheck` (tsc 6 --noEmit) | 통과 |
| `npm test` (vitest 5, 8파일) | 104 통과 |
| `npm run build` (vite 8) | 통과 |
| `npm run test:e2e` (Playwright 1.65, 5파일) | 18 통과 |
| `npm run heroku:check` | 통과 (prune 후 `/api/health`, `/` 200) |

도메인 테스트 범위: 정규화·약어·부정·fuzzy/부분일치 금지, seed 검증 예시 10개, 잘못된 색/수량/음료/부정/주문수정, 등록 밖 표현=inconclusive, repair 비진행, 콘텐츠 중복 집합 로드 실패, 증거 적격성(텍스트·자가확인·데모·힌트·자막·수정 STT 제외), 24h/7일 경계, 현지 자정·UTC/KST·다른 타임존, 노출 스냅샷, 복습 단계, 보상 중복(새로고침·두 탭·중복 복원), 추가 연습 일 3회, 규칙 버전 재분류 금지, 배지, 음성 상태 머신 토큰, 백업 파싱·복원·통계 익명화, 서버 정적 제공·캐시·보안 헤더·https 리다이렉트·404, 동기화 API(검증·413·레이트리밋·삭제), **PgStore SQL을 PGlite(WASM Postgres)로 실제 실행**, Heroku 설정.

E2E 범위(모의 브라우저 음성 API → **상태 전이 검증일 뿐 실제 음성 인식 증거 아님**): M01 세로 흐름·이탈 복원, 새 브라우저에서 M01~M15 텍스트 완주(XP 330·코인 84·탐험 등급 4·지도 15/15·음성 증거 0), 허용·거절·미지원·network/no-speech 재시도·늦은 결과 폐기·수정 STT·mock=demo, 360/390/768/1440 가로 넘침 없음·버튼 44px, 오프라인 재방문, 키보드 건너뛰기, 다음 날 due 복습 보상 1회, 서버 백업→복원 코드로 새 기기 복원(메모리 저장소).

## 실제 음성 검증 상태

- iPhone Safari / Android Chrome / PC Chrome 실기기 점검: **전부 미실행** (docs/DEVICE_CHECKLIST.md).
- 샌드박스에는 실제 마이크·영어 음성이 없어 TTS/STT는 가짜로 주입해 확인했다.

## 성능 (실측 번들, 측정 조건: `vite build` 산출물을 gzip -9 / brotli 기본으로 압축)

| 파일 | 원본 | gzip | brotli |
|---|---:|---:|---:|
| index-*.js (React·Dexie·Zod·라우터·콘텐츠 JSON 263KB 포함) | 761KB | 198KB | 168KB |
| index-*.css | 11KB | 3.1KB | 2.7KB |

server.js는 brotli/gzip으로 전송한다. Lighthouse는 실행하지 않았다(수치 없음). 개선 후보: 콘텐츠 JSON 분할 로드, Zod 검증을 빌드 시점으로 이동.

## 공개 전 남은 것

1. 영어 검수: docs/CONTENT_REVIEW.md 전 행 “전문가 검수 전”. 특히 자동 경고 6건(“I'll have it here.”가 for here 슬롯 문자열을 포함하지 않음 — 의미상 허용인지 검수자 판단 필요), knownMismatches가 정말 다른 의미인지, 허용 표현 누락.
2. 파일럿 절차(짧게): 10~20명 모집 → 서면 동의(녹음 없음, 통계 JSON 자발 제출, 서버 백업 사용 여부 선택) → 학습 전 역할극(동등 과제 A) → 2~4주 사용 → 학습 후 역할극(동등 과제 B, 순서 교차) → 전후를 모르는 평가자 0~2점 4항목, 일부 2인 독립 평가 → 설정의 “파일럿 통계 내보내기” 수집 → 정한 기한에 녹화/기록 삭제. 소규모 전후 결과로 인과 효과를 광고하지 않는다.
3. 실기기 음성 점검표 수행.

## 남은 결정 (최대 3개)

1. **계정 도입 여부**: 지금은 복원 코드(기기 UUID)만 알면 서버 백업을 읽고 지울 수 있다. 파일럿 범위에선 수용 가능하지만 공개 전엔 로그인 또는 비밀 토큰 분리를 결정해야 한다.
2. **iPhone 음성 안정성 기준**: 실기기에서 STT가 불안정하면 공개를 “연습형 베타”로 제한할지, 유료 STT 예산을 둘지.
3. **Heroku 다이노**: Eco(잠듦, 첫 접속 지연) vs Basic(상시). 파일럿 참가자 경험을 위해 Basic 권장 여부.
