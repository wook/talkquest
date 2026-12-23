# CONTENT_REVIEW — 부릉면허 콘텐츠 검수 목록

작성: 2026-12-23. 이 문서는 `content/license/` 데이터에서 생성한 검수 목록이다. 코드 완료와 별개로, 아래 항목의 법규·권리 검수가 끝나기 전에는 '검수 완료'로 표시하지 않는다.

## 1. 자체 예시 도로 장면 (개발용 예시 · AI 1차 법령 대조 · 전문가 검수 필요)

- 파일: `content/license/packs/dev-example-v1.json` (버전 `dev-example-v2`, 생성기: `content/license/tools/build_dev_pack.py`)
- 장면 45개 (공개 45 · 자료 점검 중 숨김 0) · 개념 21개 · 이론 도감 카드 23장 · 진단 6문항
- **검수 상태 표기**: `review.factualStatus = ai_first_check_needs_expert`, `legalReview.checkedBy = "AI 1차 대조"`. 화면 라벨 '개발용 예시 · AI 1차 법령 대조 · 전문가 검수 필요'. **사람 법규 전문가의 검수는 아직 없다.** `reviewed` 는 사람 검수 기록이 있을 때만 쓸 수 있고, 자동 검사가 막는다.
- 대조 방법 (2026-12-23): 국가법령정보센터의 도로교통법 전문(법률 제21728호, 시행 2026.12.3., lsiSeq=286419)과 시행규칙 전문(행정안전부령 제658호, 시행 2026.12.3., lsiSeq=292555), 시행규칙 별표2 원문 파일, 서울시 자치경찰위원회 카드뉴스, 공식 문제은행 해설을 web_fetch 로 직접 열고, 장면의 조건(RoadState)·정답 행동·해설 문장을 조문과 대조했다. 원문 사본: `web/law/road-traffic-act-2026-12-03.txt`, `web/law/road-traffic-rule-2026-12-03.txt` (프로젝트 작업공간, 저장소 밖).
- 자동 검사(`npm run content:validate`): 공개 장면마다 `legalReview` 가 있고, 모든 근거가 '원문 열어 대조한' 출처이며 조항·원문 구절이 비어 있지 않은지, 행동 정답이 규칙 엔진과 같은지 검사한다. 대조할 수 없는 장면은 `withdrawn` + `withdrawnReason: 자료 점검 중` 으로 숨긴다(이번 대조에서 숨긴 장면 0개).
- 대조하며 고친 것: 일시정지 표지 그림을 역삼각형에서 **빨간 팔각형 '정지 STOP'**(공식 문제은행 899번 그림·해설, 시행규칙 별표6 규제표지 227)으로 바로잡음. 실선 장면 해설에 진로변경제한선 근거(공식 문제은행 217·738번 해설) 추가. '조문 대조 필요' 문구 제거.

| # | 장면 ID | 구간 | 제목 | 정답 행동 | 대조한 조항 (출처) | 대조일 | 상태 |
|---|---|---|---|---|---|---|---|
| 1 | `sig-red-right-moving` | 신호 거리 | 빨간불에서 우회전하려면 | `stop_then_proceed` | 별표2 적색의 등화 2 (SRC-RULE-T2); 카드뉴스 본문 (SRC-SEOUL-RIGHT) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 2 | `sig-red-right-stopped-clear` | 신호 거리 | 멈춘 다음, 아무도 없을 때 | `proceed_slowly` | 별표2 적색의 등화 2 (SRC-RULE-T2); 카드뉴스 본문 (SRC-SEOUL-RIGHT); 제25조 ① (SRC-LAW-25) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 3 | `sig-red-right-ped-waiting` | 신호 거리 | 멈췄는데 보행자가 건너려 해요 | `stop_and_wait` | 별표2 적색의 등화 2 (SRC-RULE-T2); 제27조 ① (SRC-LAW-27) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 4 | `sig-right-signal-red` | 신호 거리 | 우회전 신호등이 빨간색 | `stop_and_wait` | 별표2 적색의 등화 3 (SRC-RULE-T2); 별표2 비고 3 (SRC-RULE-T2) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 5 | `sig-right-signal-green` | 신호 거리 | 우회전 녹색 화살표 | `proceed_slowly` | 별표2 비고 3 (SRC-RULE-T2); 별표2 녹색화살표의 등화 (SRC-RULE-T2); 제25조 ① (SRC-LAW-25) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 6 | `sig-green-right-ped-after` | 신호 거리 | 돌고 나니 횡단보도에 사람 | `stop_and_wait` | 별표2 차량신호등 녹색의 등화 1 (SRC-RULE-T2); 제27조 ② (SRC-LAW-27); 제27조 ① (SRC-LAW-27) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 7 | `sig-green-right-ped-gone` | 신호 거리 | 보행자가 다 건너 멀어졌어요 | `proceed_slowly` | 별표2 차량신호등 녹색의 등화 1 (SRC-RULE-T2); 제27조 ② (SRC-LAW-27); 제25조 ① (SRC-LAW-25) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 8 | `sig-green-blocked` | 신호 거리 | 녹색인데 건너편이 꽉 막혔어요 | `stop_and_wait` | 제25조 ⑤ (SRC-LAW-25) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 9 | `sig-green-clear` | 신호 거리 | 녹색, 건너편도 비었어요 | `proceed` | 별표2 차량신호등 녹색의 등화 1 (SRC-RULE-T2); 제25조 ⑤ (SRC-LAW-25) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 10 | `sig-yellow-before` | 신호 거리 | 정지선 앞에서 노란불 | `stop_and_wait` | 별표2 황색의 등화 1 (SRC-RULE-T2) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 11 | `sig-yellow-inside` | 신호 거리 | 이미 교차로 안에서 노란불 | `proceed` | 별표2 황색의 등화 1 (SRC-RULE-T2) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 12 | `sig-flash-red` | 신호 거리 | 빨간불이 깜빡여요 | `stop_then_proceed` | 별표2 적색 등화의 점멸 (SRC-RULE-T2) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 13 | `sig-flash-yellow` | 신호 거리 | 노란불이 깜빡여요 | `proceed_slowly` | 별표2 황색 등화의 점멸 (SRC-RULE-T2) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 14 | `sig-officer-stop` | 신호 거리 | 녹색인데 경찰이 멈추래요 | `stop_and_wait` | 제5조 ② (SRC-LAW-5) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 15 | `sig-officer-go` | 신호 거리 | 빨간불인데 경찰이 가래요 | `proceed_slowly` | 제5조 ② (SRC-LAW-5) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 16 | `uns-already-in` | 교차로 마을 | 먼저 들어간 차가 있어요 | `yield_then_proceed` | 제26조 ① (SRC-LAW-26) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 17 | `uns-same-time-right` | 교차로 마을 | 동시에 도착, 상대는 오른쪽 | `yield_then_proceed` | 제26조 ③ (SRC-LAW-26) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 18 | `uns-same-time-left` | 교차로 마을 | 동시에 도착, 상대는 왼쪽 | `proceed_slowly` | 제26조 ③ (SRC-LAW-26); 제31조 ① 1호 (SRC-LAW-31) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 19 | `uns-left-turn` | 교차로 마을 | 좌회전하려는데 맞은편 직진차 | `yield_then_proceed` | 제26조 ④ (SRC-LAW-26) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 20 | `rb-circulating` | 교차로 마을 | 회전교차로 안에 차가 돌고 있어요 | `yield_then_proceed` | 제25조의2 ② (SRC-LAW-25-2) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 21 | `rb-clear` | 교차로 마을 | 회전교차로가 비어 있어요 | `proceed_slowly` | 제25조의2 ② (SRC-LAW-25-2) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 22 | `sz-crosswalk-empty` | 생활 도로 | 보호구역, 아무도 없는 횡단보도 | `stop_then_proceed` | 제27조 ⑦ (SRC-LAW-27); 제12조 ① (SRC-LAW-12) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 23 | `road-crosswalk-empty` | 생활 도로 | 일반 도로, 아무도 없는 횡단보도 | `proceed` | 제27조 ① (SRC-LAW-27) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 24 | `road-crosswalk-ped` | 생활 도로 | 횡단보도 앞에 선 사람 | `stop_and_wait` | 제27조 ① (SRC-LAW-27) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 25 | `lane-solid` | 생활 도로 | 실선 구간에서 차로 바꾸기 | `keep_lane` | 제14조 ⑤ (SRC-LAW-14); 공식 문제은행 217번·738번 해설 (SRC-BANK-LANE) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 26 | `lane-dashed` | 생활 도로 | 점선 구간, 옆 차로 여유 | `change_lane_with_signal` | 제19조 ③ (SRC-LAW-19); 제38조 ① (SRC-LAW-38); 공식 문제은행 217번·738번 해설 (SRC-BANK-LANE) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 27 | `emg-near-intersection` | 위험 예측 코스 | 교차로 앞, 사이렌 소리 | `avoid_intersection_stop` | 제29조 ④ (SRC-LAW-29) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 28 | `emg-road` | 위험 예측 코스 | 일반 도로, 사이렌 소리 | `pull_right_yield` | 제29조 ⑤ (SRC-LAW-29) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 29 | `hw-merge-gap` | 위험 예측 코스 | 고속도로 합류, 간격이 있어요 | `change_lane_with_signal` | 제65조 ① (SRC-LAW-65); 제38조 ① (SRC-LAW-38) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 30 | `hw-merge-no-gap` | 위험 예측 코스 | 고속도로 합류, 바로 옆에 차 | `keep_lane` | 제65조 ① (SRC-LAW-65); 제19조 ③ (SRC-LAW-19) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 31 | `tut-green-go` | 출발과 진단 | 튜토리얼: 녹색 신호에서 직진 | `proceed` | 별표2 차량신호등 녹색의 등화 1 (SRC-RULE-T2) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 32 | `tut-red-stop` | 출발과 진단 | 튜토리얼: 빨간불에서 직진하려면 | `stop_and_wait` | 별표2 적색의 등화 1 (SRC-RULE-T2) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 33 | `pre-belt-rear` | 운전 준비 마을 | 뒷좌석 친구가 안전띠를 안 맸어요 | `fasten_seatbelts` | 제50조 ① (SRC-LAW-50) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 34 | `pre-infant` | 운전 준비 마을 | 아기가 안전띠만 매고 있어요 | `fasten_seatbelts` | 제50조 ① (SRC-LAW-50) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 35 | `pre-all-belted` | 운전 준비 마을 | 모두 안전띠를 맸어요 | `proceed_slowly` | 제50조 ① (SRC-LAW-50) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 36 | `door-bike` | 운전 준비 마을 | 문을 열려는데 뒤에서 자전거가 | `stop_and_wait` | 제49조 ① 7호 (SRC-LAW-49) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 37 | `door-clear` | 운전 준비 마을 | 문을 열려는데 뒤가 비었어요 | `proceed` | 제49조 ① 7호 (SRC-LAW-49) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 38 | `dist-close` | 운전 준비 마을 | 앞차에 너무 가까워요 | `slow_down` | 제19조 ① (SRC-LAW-19) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 39 | `dist-far` | 운전 준비 마을 | 앞차와 간격이 넉넉해요 | `proceed` | 제19조 ① (SRC-LAW-19); 제19조 ④ (SRC-LAW-19) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 40 | `rain-speed` | 운전 준비 마을 | 비 오는 날, 제한속도 그대로 | `slow_down` | 시행규칙 제19조 ② 1호 가목 (SRC-RULE-19) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 41 | `rain-ok` | 운전 준비 마을 | 비 오는 날, 이미 줄인 속도 | `proceed` | 시행규칙 제19조 ② 1호 가목 (SRC-RULE-19) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 42 | `limit-over` | 운전 준비 마을 | 제한속도 표지보다 빨라요 | `slow_down` | 제17조 ③ (SRC-LAW-17); 시행규칙 제19조 ① (SRC-RULE-19) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 43 | `stop-sign-moving` | 운전 준비 마을 | 일시정지 표지가 있는 교차로 | `stop_then_proceed` | 제31조 ② 2호 (SRC-LAW-31); 제25조 ⑥ (SRC-LAW-25); 공식 문제은행 899번 해설·그림 (SRC-BANK-SIGN-227) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 44 | `stop-sign-stopped` | 운전 준비 마을 | 멈춘 뒤, 좌우가 비어 있어요 | `proceed_slowly` | 제31조 ② 2호 (SRC-LAW-31); 제31조 ① 1호 (SRC-LAW-31) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |
| 45 | `stop-sign-cross` | 운전 준비 마을 | 멈췄는데 오른쪽에서 차가 와요 | `yield_then_proceed` | 제25조 ⑥ (SRC-LAW-25) | 2026-12-23 | AI 1차 대조 완료 · 전문가 검수 필요 |

장면별 원문 구절은 팩 JSON 의 `legalReview.refs[].quote` 에 있고, 학습 화면의 '근거와 출처'에서도 보인다.

### 검수자가 특히 볼 것 (사람 전문가 검수 항목)
- 우회전 장면 묶음: 별표2 적색 2·3호, 비고 3, 제25조 ①, 제27조 ①②. `sig-red-right-ped-waiting` 에서 전방 적색일 때 '내 앞 횡단보도' 보행 신호를 녹색으로 둔 배치가 실제 신호 운영과 맞는지.
- `uns-same-time-left`: 상대가 양보 의무(제26조 ③)를 지는 상황을 '서행하며 진행'(제31조 ① 1호)으로 표현한 것.
- `lane-solid`·`lane-dashed`: 진로변경 제한선의 법적 근거를 별표6 원문이 아닌 공식 문제은행 해설로 확인했다(별표6 파일은 이번에 열지 않음).
- `pre-all-belted`·`door-clear`: '천천히 출발'·'뒤를 확인한 뒤 문 열기'는 조문(제50조 ①, 제49조 ① 7호)의 의무를 충족한 다음의 안전 습관 표현이다.
- `limit-over`: 제17조 ③ + 시행규칙 제19조 ①. 표지 속도(50)가 도로별 최고속도와 다른 경우의 지정 근거(제17조 ②)는 장면에서 가정.
- `rain-*`: 시행규칙 제19조 ② 1호 가목의 20% 감속을 80→64km/h 로 계산. 가변형 속도제한표지가 있으면 그 표지가 우선(단서)인 점은 이론 도감 카드에만 둠.
- 장면 그림의 규격(크기·배치)과 실제 표지·노면 표시의 일치.

### 출처 확인 상태
| 출처 ID | 제목 | 확인 | URL |
|---|---|---|---|
| SRC-KOROAD-EXAM | 학과시험 안내 (시험시간 40분, 문제은행 중 40문제, 1종 보통 70점·2종 보통 60점) | 원문 열어 대조 (2026-12-23) | https://www.safedriving.or.kr/dtGuide/selectDtGuide08.do?menuCd=MN-PO-1114 |
| SRC-KOROAD-BANK | 학과시험 문제은행 한국어 (2026년 11월 30일 시행본) | 원문 열어 대조 (2026-12-23) | https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardKor.do?bbscttSn=1955 |
| SRC-RULE-T2 | 도로교통법 시행규칙 별표2 신호의 종류 및 뜻 (개정 2022.1.21, 적색 2·3호 2023.1.22 시행) | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/flDownload.do?flSeq=172312949 |
| SRC-LAW-25 | 도로교통법 제25조 교차로 통행방법 (①우회전 서행, ⑤정체 시 진입 금지, ⑥일시정지·양보 표지) | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-LAW-25-2 | 도로교통법 제25조의2 회전교차로 통행방법 | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1016969521 |
| SRC-LAW-26 | 도로교통법 제26조 교통정리가 없는 교차로에서의 양보운전 | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1007526125 |
| SRC-LAW-27 | 도로교통법 제27조 보행자의 보호 (①통행하고 있거나 통행하려고 하는 때 일시정지, ⑦보호구역 신호 없는 횡단보도) | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1028222005 |
| SRC-LAW-29 | 도로교통법 제29조 긴급자동차의 우선 통행 (④교차로 부근 교차로를 피하여 일시정지, ⑤그 외 진로 양보) | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1028651949 |
| SRC-SEOUL-RIGHT | [카드뉴스] 2023년 1월 22일 시행되는 교차로 우회전 방법 | 원문 열어 대조 (2026-12-23) | https://gov.seoul.go.kr/apc/archives/512726 |
| SRC-LAW-5 | 도로교통법 제5조 ② 신호와 경찰공무원등의 신호·지시가 다르면 경찰공무원등의 신호·지시에 따름 | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-LAW-14 | 도로교통법 제14조 ⑤ 안전표지로 특별히 진로 변경이 금지된 곳 | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-LAW-19 | 도로교통법 제19조 안전거리 확보 등 (① 앞차와의 거리 ② 자전거 옆 거리 ③ 진로 변경 시 장애 우려 ④ 급제동 금지) | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-LAW-38 | 도로교통법 제38조 ① 차의 신호 (진로를 바꾸려는 경우, 회전교차로 진입·진출 시 신호) | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-LAW-65 | 도로교통법 제65조 ① 고속도로에 들어가려는 경우 다른 자동차의 통행을 방해하지 않음 | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-LAW-12 | 도로교통법 제12조 ① 어린이 보호구역 (통행속도 시속 30킬로미터 이내 제한) | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-LAW-31 | 도로교통법 제31조 서행 또는 일시정지할 장소 (① 1호 교통정리가 없는 교차로 서행, ② 2호 안전표지로 지정한 곳 일시정지) | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-LAW-50 | 도로교통법 제50조 ① 좌석안전띠 (운전자와 모든 좌석의 동승자, 영유아는 유아보호용 장구) | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-LAW-49 | 도로교통법 제49조 ① 모든 운전자의 준수사항 (2호 어린이 등 일시정지, 7호 문 열기 전 안전 확인, 10호 휴대용 전화, 11호·11의2 영상표시장치) | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-RULE-19 | 도로교통법 시행규칙 제19조 자동차등과 노면전차의 속도 (①도로별 최고속도, ②비·안개·눈 감속 기준) | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&chrClsCd=010202&efYd=20261203&lsiSeq=292555 |
| SRC-RULE-40 | 도로교통법 시행규칙 제40조 고장자동차의 표지 (안전삼각대, 밤에는 사방 500미터에서 식별할 수 있는 적색 섬광신호 등) | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&chrClsCd=010202&efYd=20261203&lsiSeq=292555 |
| SRC-RULE-63 | 도로교통법 시행규칙 제63조 필기시험의 출제비율 (병합 시 법령 95%, 점검 요령 5%) | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&chrClsCd=010202&efYd=20261203&lsiSeq=292555 |
| SRC-LAW-32 | 도로교통법 제32조 정차 및 주차의 금지 | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-LAW-33 | 도로교통법 제33조 주차금지의 장소 | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-LAW-44 | 도로교통법 제44조 술에 취한 상태에서의 운전 금지 (④ 혈중알코올농도 0.03퍼센트 이상) | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-LAW-45 | 도로교통법 제45조 과로한 때 등의 운전 금지 | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-LAW-54 | 도로교통법 제54조 사고발생 시의 조치 | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-LAW-60-62 | 도로교통법 제60조 갓길 통행금지 · 제62조 횡단 등의 금지 · 제64조 고속도로등에서의 정차 및 주차의 금지 | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-LAW-66-67 | 도로교통법 제66조 고장 등의 조치 · 제67조 ② 고장자동차의 표지 비치·설치 | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-LAW-80 | 도로교통법 제80조 운전면허 (② 제1종·제2종·연습운전면허의 구분) | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-BANK-SIGN-227 | 공식 문제은행 899번 (규제표지 227 일시정지표지: '정지 STOP' 팔각형) | 원문 열어 대조 (2026-12-23) | https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardKor.do?bbscttSn=1955 |
| SRC-BANK-CARE | 공식 문제은행 자동차 관리·점검 문항 해설 (예: 43번 냉각수 점검) | 원문 열어 대조 (2026-12-23) | https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardKor.do?bbscttSn=1955 |
| SRC-LAW-17 | 도로교통법 제17조 ③ 최고속도보다 빠르게 운전하지 않음 (② 경찰청장·시·도경찰청장의 구간 속도 제한) | 원문 열어 대조 (2026-12-23) | https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419 |
| SRC-BANK-LANE | 공식 문제은행 217번·738번 해설 (차로변경 금지선은 실선, 시행규칙 별표6 진로변경제한선표시) | 원문 열어 대조 (2026-12-23) | https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardKor.do?bbscttSn=1955 |

## 2. 공식 문제은행 가져오기 (공식 문제은행 (2026-11-30 시행))

- 원본: 한국도로교통공단 (1·2종) 학과시험 문제은행 한국어, 2026.11.30 시행, PDF 382쪽 (`koroad-bank-2026-11-30-ko.pdf`, sha256 `1bfb6ce0c9653964…`). 게시판: https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardKor.do?bbscttSn=1955
- retrievedAt 2026-12-23 · effectiveFrom 2026-11-30 · rightsStatus `public_download_unverified_commercial` (공개 다운로드 자료. 상업적 재배포 가능 여부는 미확인 — 아래 '결정 필요')
- 원본 PDF는 저장소에 넣지 않았다(.gitignore). 구조화한 JSON(`content/license/bank/koroad-2026-11-30.json`)과 문항 그림 webp(`public/media/bank/`)만 커밋한다.
- 절차: `npm run bank:import -- <pdf>` (poppler `pdftohtml -xml`로 글자·그림 위치 추출 → 문항/보기/정답/해설 구조화, 그림은 문항 블록과 세로 위치가 50% 이상 겹칠 때만 연결) → `npm run bank:finalize` (공용 검사기로 정답 개수·부정형·이슈 기록) → `npm run content:validate`.
- 해설: 공개 문제은행에 실린 공식 해설을 그대로 사용(출판사 해설 아님). 그림은 PDF에 들어 있던 이미지를 640px webp로 변환만 했다.

### 가져오기 통계
| 항목 | 수 |
|---|---|
| 전체 문항 | 1136 |
| 학습·연습 평가에 쓰는 문항(검사 통과 + 미디어 준비됨) | 1098 (2026-12-23 수정 전 1131) |
| illustration / ready | 186 |
| photo / ready | 3 |
| sign / pending | 1 |
| sign / ready | 96 |
| text / ready | 815 |
| video / pending | 35 (966~1000번) |
| 복수 정답(2개 고르기) | 301 |
| 부정형 질문(옳지 않은/틀린/거리가 먼 …) | 310 |
| 그림 파일 | 285 (약 2.6MB) |
| 텍스트 덤프 대비 정답 불일치 | 0 (`bank.txt`의 '■ 정답' 1136개와 순서대로 대조) |

### 제외·확인이 필요한 문항 (자동 검사에서 걸림)
| 번호 | 사유 | 질문 | 처리 |
|---|---|---|---|
| 738 | 질문은 1개를 묻는데 정답이 2개로 표기 | 다음 사진에서 노면표시에 따른 운행방법으로 옳은 것은? | 학습·평가에서 제외 (미디어 준비 중 / 원본 확인 필요) |
| 964 | 원본에 해설이 비어 있음 | 다음 건물번호판에 대한 설명으로 맞는 것은? | 학습·평가에서 제외 (미디어 준비 중 / 원본 확인 필요) |
| 997 | 동영상 문항(PDF에 영상 없음) | 동영상에서 확인되는 운전자의 준법운전을 설명한 것으로 맞는 것은? (홈페이지 참조) | 학습·평가에서 제외 (미디어 준비 중 / 원본 확인 필요) |
| 1000 | 동영상 문항(PDF에 영상 없음) | 동영상에서 확인되는 도로교통법 위반으로 맞는 것은? (홈페이지 참조)(실외이동로봇 포함) | 학습·평가에서 제외 (미디어 준비 중 / 원본 확인 필요) |
| 966~996, 998, 999 (33개) | 동영상 문제 게시판 문항('(홈페이지 참조)'). **이전 가져오기는 질문에 '동영상' 글자가 없는 이 33개를 텍스트 문항으로 분류해 학습·연습 평가에 냈다(잘못).** 2026-12-23 가져오기 규칙에 '홈페이지 참조'를 추가해 다시 가져옴 | 영상 문항 준비 중으로 제외. 화면에 '영상 문항 준비 중 (966~1000번)' 안내. 이미 끝난 연습 평가 기록은 그대로 보존(문항 revision 변화 없음) |
| 1083 | 그림이 필요한 문항인데 PDF에서 그림을 찾지 못함 | 도로교통법령상 도로 일부 구간은 ‘가변형 속도제한표지’가 설치되어 있다. 이 표지에 대한 설명으로 틀린 것은 | 학습·평가에서 제외 (미디어 준비 중 / 원본 확인 필요) |

### 원본 표기 보정(자동, 기록용)
- 39번, 466번: 보기 ①이 원본에서 'ⓛ'(원 안의 영문 l)로 찍혀 있어 ①로 읽었다.
- 줄바꿈으로 단어가 잘린 경우(HWP 내보내기에서 줄 끝 공백 없음) 붙여 읽었다. 몇몇 해설은 원본에도 띄어쓰기 오류가 있다.
- 문항 유형(사진/일러스트/표지)은 질문 문구로 추정했다(예: 681번은 사진이지만 '일러스트'로 분류될 수 있음). 출제 유형 통계로 쓰기 전에 사람 확인이 필요하다.
- 개념 태그(`conceptIds`)는 키워드 자동 태그다. 문항 탐색·약점 표시용이며 숙련도(§8) 계산에는 쓰지 않는다.

### 아직 하지 않은 것
- 문항별 사람 대조(원문 PDF와 화면 표시를 나란히 보고 확인) — `extraction`은 `auto_checked`이고 `human_checked`는 0개.
- 동영상 문항(별도 게시판 '동영상 문제')과 외국어판은 가져오지 않았다.
- 그림 문항의 그림이 해당 문항의 것인지 위치 규칙으로만 확인했다. 샘플 6개는 눈으로 확인했다(681, 781, 900, 965, 881, 941).

