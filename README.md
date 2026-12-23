# 부릉면허 (가칭) — 귀여운 자동차로 배우는 한국 운전면허 학과시험과 도로 규칙

모바일 웹 게임. 귀여운 자동차로 작은 도로 마을을 달리며 상황을 판단하고(행동), 이유를 고르고(근거), 조건이 바뀐 장면에서 다시 적용한다(전이). 공식 학과시험 문제은행 문항으로 연습하고 연습 평가를 본다.

- 주소: `/games/license/` (루트 `/`는 여기로 302)
- API: `/api/license/v1/...` · 상태: `/healthz`, `/api/health`
- 이전 앱(SpeakQuest 영어회화)은 태그 `speakquest-final`에 보존

> 도로 장면은 직접 만든 **개발용 예시(법규 검수 필요)**, 문항은 **공식 문제은행 (2026-11-30 시행)** 에서 가져왔다. 숙련도·연습 정답률은 앱 안의 학습 기록이며 시험 점수·합격 여부·운전 능력을 뜻하지 않는다. 실전 모의고사는 유형별 배점이 확인될 때까지 잠겨 있다.

## 구조
```
shared/license/      RoadState·Scenario 타입, 규칙 엔진, 채점(sameChoices), 숙련도, 추천, 콘텐츠·문제은행 검사 (Node 26이 .ts를 직접 실행)
server/              Express: app.js(라우팅·보안 헤더·정적), modules/license/{routes,service,repo,migrations,content}.js
src/                 React + Vite 화면, src/game/(layout.ts 장면 모델, RoadScene.ts Phaser 3.90 렌더러, RoadView.tsx 경계)
content/license/     packs/dev-example-v1.json(자체 장면), bank/koroad-2026-11-30.json(공식 문항), tools/(생성·가져오기 스크립트)
public/media/bank/   공식 문항 그림(webp)
docs/license/        DECISIONS · TASKS · QA_REPORT · CONTENT_REVIEW · DEVICE_CHECKLIST
```

## 실행
```bash
nvm use                 # Node 26 (.nvmrc)
npm ci
npm run build           # 타입 검사 + vite build → dist/
npm start               # PORT(기본 3000). DATABASE_URL 없으면 메모리 저장소
npm run dev             # Vite 개발 서버 (/api는 :3000으로 프록시)
```

## 검사
```bash
npm run lint && npm run typecheck && npm test   # Vitest: 규칙 쌍·채점·숙련도·문제은행·장면 모델·API(메모리+PGlite)
npm run content:validate                        # 장면 정답 ↔ 규칙 엔진, 정답 개수, 보기 ID, 중복, 금지 문구, 문제은행 이슈
npm run build && npm run test:e2e               # Playwright (모바일 360 + 데스크톱 키보드)
npm run heroku:check                            # HEAD 클론 → npm ci → heroku-postbuild → prune → migrate → 실행 → 주요 경로 확인
```

## 콘텐츠 작업
```bash
python3 content/license/tools/build_dev_pack.py           # 자체 장면 JSON 재생성 (편집은 이 파일에서)
npm run bank:import -- /path/to/문제은행.pdf               # poppler + Pillow 필요. 원본 PDF는 커밋하지 않음
npm run bank:finalize && npm run content:validate
```

## Heroku
- `Procfile`: `release: npm run db:migrate` (추가형·멱등, `license_*` 테이블) / `web: node server.js`
- 환경변수: `DATABASE_URL`(있으면 Postgres), `LICENSE_GAME_ENABLED`(미설정=켜짐), `PORT`. 세션 비밀값은 쓰지 않음(게스트 토큰은 해시로 저장).
