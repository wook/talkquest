# CONTENT_REVIEW — 부릉면허 콘텐츠 검수 목록

작성: 2026-12-23. 이 문서는 `content/license/` 데이터에서 생성한 검수 목록이다. 코드 완료와 별개로, 아래 항목의 법규·권리 검수가 끝나기 전에는 '검수 완료'로 표시하지 않는다.

## 1. 자체 예시 도로 장면 (개발용 예시 · 법규 검수 필요)

- 파일: `content/license/packs/dev-example-v1.json` (생성기: `content/license/tools/build_dev_pack.py`)
- 장면 30개 · 장면군(familyId) 30개 · 개념 14개 · 문항(행동/근거/확인) 61개
- 모든 장면: `review.factualStatus = draft_needs_legal_review`, `rightsStatus = own_content`, 화면 라벨 '개발용 예시 · 법규 검수 필요'.
- 자동 검사(`npm run content:validate`): 행동 문항의 정답이 규칙 엔진(`shared/license/rules.ts`)이 RoadState에서 계산한 행동과 일치하는지, 정답 개수·보기 ID·중복·출처·변형 장면 존재·금지 문구를 검사한다. 사람의 법규 대조를 대신하지 않는다.

| # | 장면 ID | 구간 | 제목 | 정답 행동 | 핵심 근거(출처 ID) | 검수 메모 |
|---|---|---|---|---|---|---|
| 1 | `sig-red-right-moving` | signal | 빨간불에서 우회전하려면 | `stop_then_proceed` | SRC-RULE-T2, SRC-SEOUL-RIGHT, SRC-LAW-25 | 공식 원문과 대조함(검수자 확인 필요) |
| 2 | `sig-red-right-stopped-clear` | signal | 멈춘 다음, 아무도 없을 때 | `proceed_slowly` | SRC-RULE-T2, SRC-SEOUL-RIGHT, SRC-LAW-25 | 공식 원문과 대조함(검수자 확인 필요) |
| 3 | `sig-red-right-ped-waiting` | signal | 멈췄는데 보행자가 건너려 해요 | `stop_and_wait` | SRC-RULE-T2, SRC-SEOUL-RIGHT, SRC-LAW-25, SRC-LAW-27 | 공식 원문과 대조함(검수자 확인 필요) |
| 4 | `sig-right-signal-red` | signal | 우회전 신호등이 빨간색 | `stop_and_wait` | SRC-RULE-T2, SRC-SEOUL-RIGHT, SRC-LAW-25 | 공식 원문과 대조함(검수자 확인 필요) |
| 5 | `sig-right-signal-green` | signal | 우회전 녹색 화살표 | `proceed_slowly` | SRC-RULE-T2, SRC-SEOUL-RIGHT, SRC-LAW-25 | 공식 원문과 대조함(검수자 확인 필요) |
| 6 | `sig-green-right-ped-after` | signal | 돌고 나니 횡단보도에 사람 | `stop_and_wait` | SRC-RULE-T2, SRC-SEOUL-RIGHT, SRC-LAW-25, SRC-LAW-27 | 공식 원문과 대조함(검수자 확인 필요) |
| 7 | `sig-green-right-ped-gone` | signal | 보행자가 다 건너 멀어졌어요 | `proceed_slowly` | SRC-RULE-T2, SRC-SEOUL-RIGHT, SRC-LAW-25, SRC-LAW-27 | 공식 원문과 대조함(검수자 확인 필요) |
| 8 | `sig-green-blocked` | signal | 녹색인데 건너편이 꽉 막혔어요 | `stop_and_wait` | SRC-LAW-25 | 공식 원문과 대조함(검수자 확인 필요) |
| 9 | `sig-green-clear` | signal | 녹색, 건너편도 비었어요 | `proceed` | SRC-LAW-25, SRC-RULE-T2 | 공식 원문과 대조함(검수자 확인 필요) |
| 10 | `sig-yellow-before` | signal | 정지선 앞에서 노란불 | `stop_and_wait` | SRC-RULE-T2 | 공식 원문과 대조함(검수자 확인 필요) |
| 11 | `sig-yellow-inside` | signal | 이미 교차로 안에서 노란불 | `proceed` | SRC-RULE-T2 | 공식 원문과 대조함(검수자 확인 필요) |
| 12 | `sig-flash-red` | signal | 빨간불이 깜빡여요 | `stop_then_proceed` | SRC-RULE-T2 | 공식 원문과 대조함(검수자 확인 필요) |
| 13 | `sig-flash-yellow` | signal | 노란불이 깜빡여요 | `proceed_slowly` | SRC-RULE-T2 | 공식 원문과 대조함(검수자 확인 필요) |
| 14 | `sig-officer-stop` | signal | 녹색인데 경찰이 멈추래요 | `stop_and_wait` | SRC-LAW-5 | 출처 원문 미대조: SRC-LAW-5 |
| 15 | `sig-officer-go` | signal | 빨간불인데 경찰이 가래요 | `proceed_slowly` | SRC-LAW-5 | 출처 원문 미대조: SRC-LAW-5 |
| 16 | `uns-already-in` | intersection | 먼저 들어간 차가 있어요 | `yield_then_proceed` | SRC-LAW-26, SRC-LAW-31 | 출처 원문 미대조: SRC-LAW-31 |
| 17 | `uns-same-time-right` | intersection | 동시에 도착, 상대는 오른쪽 | `yield_then_proceed` | SRC-LAW-26, SRC-LAW-31 | 출처 원문 미대조: SRC-LAW-31 |
| 18 | `uns-same-time-left` | intersection | 동시에 도착, 상대는 왼쪽 | `proceed_slowly` | SRC-LAW-26, SRC-LAW-31 | 출처 원문 미대조: SRC-LAW-31 |
| 19 | `uns-left-turn` | intersection | 좌회전하려는데 맞은편 직진차 | `yield_then_proceed` | SRC-LAW-26, SRC-LAW-31 | 출처 원문 미대조: SRC-LAW-31 |
| 20 | `rb-circulating` | intersection | 회전교차로 안에 차가 돌고 있어요 | `yield_then_proceed` | SRC-LAW-25-2 | 공식 원문과 대조함(검수자 확인 필요) |
| 21 | `rb-clear` | intersection | 회전교차로가 비어 있어요 | `proceed_slowly` | SRC-LAW-25-2 | 공식 원문과 대조함(검수자 확인 필요) |
| 22 | `sz-crosswalk-empty` | local | 보호구역, 아무도 없는 횡단보도 | `stop_then_proceed` | SRC-LAW-27, SRC-LAW-12 | 출처 원문 미대조: SRC-LAW-12 |
| 23 | `road-crosswalk-empty` | local | 일반 도로, 아무도 없는 횡단보도 | `proceed` | SRC-LAW-27 | 공식 원문과 대조함(검수자 확인 필요) |
| 24 | `road-crosswalk-ped` | local | 횡단보도 앞에 선 사람 | `stop_and_wait` | SRC-LAW-27 | 공식 원문과 대조함(검수자 확인 필요) |
| 25 | `lane-solid` | local | 실선 구간에서 차로 바꾸기 | `keep_lane` | SRC-LAW-14, SRC-LAW-38 | 출처 원문 미대조: SRC-LAW-14, SRC-LAW-38 |
| 26 | `lane-dashed` | local | 점선 구간, 옆 차로 여유 | `change_lane_with_signal` | SRC-LAW-19, SRC-LAW-38 | 출처 원문 미대조: SRC-LAW-19, SRC-LAW-38 |
| 27 | `emg-near-intersection` | hazard | 교차로 앞, 사이렌 소리 | `avoid_intersection_stop` | SRC-LAW-29 | 공식 원문과 대조함(검수자 확인 필요) |
| 28 | `emg-road` | hazard | 일반 도로, 사이렌 소리 | `pull_right_yield` | SRC-LAW-29 | 공식 원문과 대조함(검수자 확인 필요) |
| 29 | `hw-merge-gap` | hazard | 고속도로 합류, 간격이 있어요 | `change_lane_with_signal` | SRC-LAW-65, SRC-LAW-38 | 출처 원문 미대조: SRC-LAW-65, SRC-LAW-38 |
| 30 | `hw-merge-no-gap` | hazard | 고속도로 합류, 바로 옆에 차 | `keep_lane` | SRC-LAW-65, SRC-LAW-19 | 출처 원문 미대조: SRC-LAW-65, SRC-LAW-19 |

### 검수 시 특히 볼 것
- 우회전 장면 묶음(가이드 §7): 전방 적색 미정지→일시정지 / 정지 후 보행자·교차 차량 없음→서행 우회전 / 우회전 삼색등 적색→불가 / 회전 후 횡단보도 보행자 / 교차로 앞 정체. 별표2 적색 2·3호(2023.1.22 시행)와 제27조 ①을 근거로 작성.
- `sig-red-right-ped-waiting`: 전방 적색일 때 '내 앞 횡단보도'의 보행 신호를 녹색으로 둔 배치(교차 방향 차량 녹색과 같은 현시)가 실제 신호 운영과 맞는지 확인.
- `uns-same-time-left`: 상대(왼쪽 도로 차)가 양보 의무를 지는 상황에서 정답을 '서행하며 진행'으로 둠(제26조 ③, 제31조 서행 장소). 표현 검수 필요.
- `sig-officer-*`, `lane-*`, `hw-merge-*`, `sz-crosswalk-empty`의 제한속도: 제5조·제14조·제19조·제38조·제65조·제12조 원문을 이번 작업에서 직접 열어 보지 못함(아래 출처 표 참고).
- 장면 그림은 벡터로 직접 그렸다. 신호등은 가로형 3색(+좌회전 화살표), 우회전 삼색등은 화살표 표시, 횡단보도·정지선·중앙선(황색 복선)·진로변경 제한선(백색 실선)을 RoadState에서 그린다. 실제 규격(크기·배치)과의 일치는 검수 필요.

### 출처 확인 상태
| 출처 ID | 제목 | 확인 |
|---|---|---|
| SRC-KOROAD-EXAM | 학과시험 안내 (시험시간 40분, 문제은행 중 40문제, 1종 보통 70점·2종 보통 60점) | 원문 확인 |
| SRC-KOROAD-BANK | 학과시험 문제은행 한국어 (2026년 11월 30일 시행본) | 원문 확인 |
| SRC-RULE-T2 | 도로교통법 시행규칙 별표2 신호의 종류 및 뜻 (개정 2022.1.21, 적색 2·3호 2023.1.22 시행) | 원문 확인 |
| SRC-LAW-25 | 도로교통법 제25조 교차로 통행방법 (①우회전 서행, ⑤정체 시 진입 금지, ⑥일시정지·양보 표지) | 원문 확인 |
| SRC-LAW-25-2 | 도로교통법 제25조의2 회전교차로 통행방법 | 원문 확인 |
| SRC-LAW-26 | 도로교통법 제26조 교통정리가 없는 교차로에서의 양보운전 | 원문 확인 |
| SRC-LAW-27 | 도로교통법 제27조 보행자의 보호 (①통행하고 있거나 통행하려고 하는 때 일시정지, ⑦보호구역 신호 없는 횡단보도) | 원문 확인 |
| SRC-LAW-29 | 도로교통법 제29조 긴급자동차의 우선 통행 (④교차로 부근 교차로를 피하여 일시정지, ⑤그 외 진로 양보) | 원문 확인 |
| SRC-SEOUL-RIGHT | [카드뉴스] 2023년 1월 22일 시행되는 교차로 우회전 방법 | 원문 확인 |
| SRC-LAW-5 | 도로교통법 제5조 ② 신호와 경찰공무원등의 지시가 다르면 경찰공무원등의 지시에 따름 | 원문 미대조 |
| SRC-LAW-14 | 도로교통법 제14조 ⑤ 진로 변경이 금지된 곳 (진로변경 제한선) | 원문 미대조 |
| SRC-LAW-19 | 도로교통법 제19조 ③ 진로 변경 시 다른 차의 정상적인 통행에 장애를 줄 우려 | 원문 미대조 |
| SRC-LAW-38 | 도로교통법 제38조 차의 신호 (방향지시) | 원문 미대조 |
| SRC-LAW-65 | 도로교통법 제65조 고속도로 진입 시 본선 통행 방해 금지 | 원문 미대조 |
| SRC-LAW-12 | 도로교통법 제12조 어린이 보호구역 (제한속도는 표지로 지정) | 원문 미대조 |
| SRC-LAW-31 | 도로교통법 제31조 서행 또는 일시정지할 장소 (교통정리가 없는 교차로 서행) | 원문 미대조 |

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
| 학습·연습 평가에 쓰는 문항(검사 통과 + 미디어 준비됨) | 1131 |
| illustration / ready | 186 |
| photo / ready | 3 |
| sign / pending | 1 |
| sign / ready | 96 |
| text / ready | 848 |
| video / pending | 2 |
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

