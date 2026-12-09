# Heroku 배포 (AWS 문서 대체)

원본 5단계의 AWS(S3+CloudFront+OAC) 배포는 사용자 지시로 Heroku로 대체했다(docs/DECISIONS.md §0).
확인 기준일: 2026-12-09. 요금·다이노 조건은 배포 시 Heroku 공식 요금표에서 다시 확인한다.

## 현재 상태

- 사용자가 Heroku 앱을 만들고 GitHub `wook/talkquest`와 연결, **main 자동 배포를 켰다**(사용자 보고). Heroku Postgres 애드온도 사용자가 추가.
- 이 저장소 작업에서는 Heroku 설정·과금 자원을 만들거나 바꾸지 않았다. 실제 배포 결과(빌드 로그·URL)는 저장소 쪽에서 확인하지 못했다.

## 이 저장소가 Heroku에서 동작하는 방식

| 항목 | 값 |
|---|---|
| 빌드팩 | `heroku/nodejs` (package.json이 있으면 자동 감지) |
| Node / npm | `engines.node: 26.x`, `engines.npm: 11.x` (`.nvmrc` 26과 동일) |
| 설치 | `package-lock.json` → `npm ci` (devDependencies 포함 설치) |
| 빌드 | `heroku-postbuild` = `vite build` → `dist/` 생성 (dist는 git에 없음) |
| 프루닝 | 빌드 후 Heroku가 devDependencies 제거. 런타임은 `express`, `pg`, `zod`(dependencies)만 사용하므로 영향 없음 |
| 실행 | `Procfile`: `web: node server.js`, `process.env.PORT`에서 listen |
| 환경변수 | **추가 설정 불필요.** `DATABASE_URL`은 Postgres 애드온이 자동 설정. 선택: `SYNC_DISABLED=1`(서버 백업 API 끄기) |
| HTTPS | Heroku 기본 도메인은 HTTPS. 라우터의 `x-forwarded-proto: http` 요청은 server.js가 https로 301. 마이크·음성인식은 HTTPS 필요 |
| 헬스 체크 | `GET /healthz` → `ok`, `GET /api/health` → `{ ok, sync: "postgres" | "memory" | "disabled" }` |

### 예상되는 빌드 문제와 처리

1. **devDependencies 프루닝**: vite·typescript·@vitejs/plugin-react는 devDependencies다. Heroku Node 빌드팩은 기본적으로 devDependencies까지 설치한 뒤 `heroku-postbuild`를 실행하고, 그 다음에 프루닝한다. 그래서 빌드 중에는 vite가 있고, 실행 중에는 필요 없다. `NPM_CONFIG_PRODUCTION=true`나 `NODE_ENV=production`을 config var로 넣으면 devDependencies가 설치되지 않아 빌드가 실패할 수 있으니 **넣지 않는다.**
2. **타입 검사**: `heroku-postbuild`는 `vite build`만 실행한다(로컬 `npm run build`는 `tsc --noEmit`까지 실행). 타입 검사는 푸시 전에 로컬에서 통과시킨다. 배포 빌드가 타입 검사 때문에 멈추지 않게 하기 위한 분리.
3. **Playwright**: devDependency지만 설치 시 브라우저를 내려받지 않는다(`npx playwright install`은 별도). Heroku 빌드에 영향 없음.
4. **@electric-sql/pglite**: 테스트 전용 devDependency(Postgres SQL 테스트). 런타임에서 import하지 않는다.
5. **DB 연결 실패**: 서버 시작 시 마이그레이션이 실패해도 로그만 남기고 정적 앱은 계속 제공한다. 동기화 API만 500을 반환하고 앱은 기기 저장으로 계속 동작.
6. **dist 미커밋**: `.gitignore`에 dist가 있다. 빌드는 Heroku 빌드 단계에서만.

### 로컬에서 Heroku 빌드 순서 재현

`npm run heroku:check` (scripts/heroku-build-check.sh): HEAD를 새로 clone → `npm ci` → `npm run heroku-postbuild` → `npm prune --omit=dev` → `PORT`로 `node server.js` → `/healthz`, `/api/health`, `/` 확인. Heroku에는 접속하지 않는다.

## 다이노 선택 메모 (배포 시 공식 요금표 재확인)

| 다이노 | 참고 가격 | 특징 |
|---|---|---|
| Eco | 월 $5 (계정 공유 시간 풀) | 30분 무요청 시 잠듦 → 첫 접속 수 초 지연. 파일럿 초기에 충분 |
| Basic | 월 $7 | 잠들지 않음. 파일럿 참가자가 아침에 첫 접속 지연을 겪지 않게 하려면 권장 |

Heroku Postgres 요금은 애드온 플랜별로 따로 든다(사용자가 선택). 예산 알림은 지출 차단 기능이 아니다.

## 처음 설정하는 경우의 절차 (참고, 이미 완료됨)

1. Heroku 대시보드 → New → Create new app (지역 선택).
2. Deploy 탭 → Deployment method: GitHub → `wook/talkquest` 연결.
3. Automatic deploys → 브랜치 `main` → Enable. (CI 대기 옵션을 쓰려면 GitHub Actions를 먼저 추가)
4. Resources 탭 → 다이노 Eco 또는 Basic 선택, Add-ons에서 Heroku Postgres 추가(→ `DATABASE_URL` 자동 생성).
5. Settings 탭 → Buildpacks가 비어 있으면 `heroku/nodejs` 추가. Config Vars는 추가하지 않아도 된다.

## 배포 후 확인 순서

1. Activity 탭에서 빌드 로그: `Installing node 26.x` → `Running heroku-postbuild` → `vite build` 완료 → `Pruning devDependencies`.
2. `https://<앱>.herokuapp.com/healthz` → `ok`.
3. `https://<앱>.herokuapp.com/api/health` → `"sync":"postgres"` (memory면 DATABASE_URL 미설정).
4. `https://<앱>.herokuapp.com/#/mission/M01` 직접 접속·새로고침.
5. 응답 헤더: `/assets/*`가 `immutable`, `/`가 `no-cache`, CSP·Permissions-Policy 존재.
6. 실기기에서 마이크 권한 요청이 “말하기” 탭 뒤에만 뜨는지(docs/DEVICE_CHECKLIST.md).

## 롤백

- Heroku 대시보드 Activity → 이전 릴리스 “Roll back to here” (또는 `heroku releases:rollback vNN`). 정적 자산은 릴리스 슬러그에 포함돼 함께 되돌아간다.
- 서비스 워커: 롤백도 새 sw.js 해시가 되므로 사용자는 미션 밖에서 “업데이트” 버튼으로 전환. 진행 중 미션은 강제 새로고침하지 않는다.
- DB 마이그레이션은 추가형(IF NOT EXISTS)만 사용하므로 코드 롤백 시 스키마를 되돌릴 필요가 없다.

## 삭제

- 앱 삭제: Settings → Delete app (Postgres 애드온과 데이터도 함께 삭제됨, 되돌릴 수 없음). 먼저 사용자에게 기기 백업 파일 내보내기를 안내한다.
