#!/usr/bin/env python3
"""Builds content/license/packs/dev-example-v1.json (자체 예시 장면, 법규 검수 필요).

Edit the scenario table below, run `python3 content/license/tools/build_dev_pack.py`,
then `npm run content:validate` (the rule engine re-checks every action answer).
"""
import copy, json, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "packs" / "dev-example-v1.json"
CHECKED = "2026-12-23"

SOURCES = [
    dict(id="SRC-KOROAD-EXAM", title="학과시험 안내 (시험시간 40분, 문제은행 중 40문제, 1종 보통 70점·2종 보통 60점)", url="https://www.safedriving.or.kr/dtGuide/selectDtGuide08.do?menuCd=MN-PO-1114", publisher="한국도로교통공단", retrievedAt=CHECKED, rightsStatus="fact_reference_only", verification="fetched_and_checked", evidence="페이지 본문의 합격기준·시험시간·시험내용 항목"),
    dict(id="SRC-KOROAD-BANK", title="학과시험 문제은행 한국어 (2026년 11월 30일 시행본)", url="https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardKor.do?bbscttSn=1955", publisher="한국도로교통공단", retrievedAt=CHECKED, effectiveFrom="2026-11-30", rightsStatus="public_download_unverified_commercial", verification="fetched_and_checked", evidence="공개 다운로드 PDF (382쪽)"),
    dict(id="SRC-RULE-T2", title="도로교통법 시행규칙 별표2 신호의 종류 및 뜻 (개정 2022.1.21, 적색 2·3호 2023.1.22 시행)", url="https://www.law.go.kr/LSW/flDownload.do?flSeq=172312949", publisher="법제처 국가법령정보센터", retrievedAt=CHECKED, rightsStatus="fact_reference_only", verification="fetched_and_checked", evidence="녹색·황색·적색 등화, 황색·적색 점멸, 우회전 삼색등 문언"),
    dict(id="SRC-LAW-25", title="도로교통법 제25조 교차로 통행방법 (①우회전 서행, ⑤정체 시 진입 금지, ⑥일시정지·양보 표지)", url="https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419", publisher="법제처 국가법령정보센터", retrievedAt=CHECKED, effectiveFrom="2026-12-03", rightsStatus="fact_reference_only", verification="fetched_and_checked", evidence="조문 본문"),
    dict(id="SRC-LAW-25-2", title="도로교통법 제25조의2 회전교차로 통행방법", url="https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1016969521", publisher="법제처 국가법령정보센터", retrievedAt=CHECKED, rightsStatus="fact_reference_only", verification="fetched_and_checked", evidence="①반시계방향 ②진입 시 서행·일시정지, 진행 중인 차에 양보"),
    dict(id="SRC-LAW-26", title="도로교통법 제26조 교통정리가 없는 교차로에서의 양보운전", url="https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1007526125", publisher="법제처 국가법령정보센터", retrievedAt=CHECKED, effectiveFrom="2026-12-03", rightsStatus="fact_reference_only", verification="fetched_and_checked", evidence="①이미 진입한 차 ③동시 진입 시 우측도로 차 ④좌회전 차는 직진·우회전 차에 양보"),
    dict(id="SRC-LAW-27", title="도로교통법 제27조 보행자의 보호 (①통행하고 있거나 통행하려고 하는 때 일시정지, ⑦보호구역 신호 없는 횡단보도)", url="https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1028222005", publisher="법제처 국가법령정보센터", retrievedAt=CHECKED, effectiveFrom="2026-12-03", rightsStatus="fact_reference_only", verification="fetched_and_checked", evidence="조문 본문"),
    dict(id="SRC-LAW-29", title="도로교통법 제29조 긴급자동차의 우선 통행 (④교차로 부근 교차로를 피하여 일시정지, ⑤그 외 진로 양보)", url="https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1028651949", publisher="법제처 국가법령정보센터", retrievedAt=CHECKED, effectiveFrom="2026-12-03", rightsStatus="fact_reference_only", verification="fetched_and_checked", evidence="조문 본문"),
    dict(id="SRC-SEOUL-RIGHT", title="[카드뉴스] 2023년 1월 22일 시행되는 교차로 우회전 방법", url="https://gov.seoul.go.kr/apc/archives/512726", publisher="서울특별시 자치경찰위원회", retrievedAt=CHECKED, rightsStatus="fact_reference_only", verification="fetched_and_checked", evidence="공공누리 제4유형: 사실 확인용으로만 사용, 그림은 옮기지 않음"),
    dict(id="SRC-LAW-5", title="도로교통법 제5조 ② 신호와 경찰공무원등의 지시가 다르면 경찰공무원등의 지시에 따름", url="https://www.law.go.kr/법령/도로교통법/제5조", publisher="법제처 국가법령정보센터", retrievedAt=CHECKED, rightsStatus="fact_reference_only", verification="not_fetched_needs_check", evidence="공개 전 조문 대조 필요"),
    dict(id="SRC-LAW-14", title="도로교통법 제14조 ⑤ 진로 변경이 금지된 곳 (진로변경 제한선)", url="https://www.law.go.kr/법령/도로교통법/제14조", publisher="법제처 국가법령정보센터", retrievedAt=CHECKED, rightsStatus="fact_reference_only", verification="not_fetched_needs_check", evidence="공개 전 조문 대조 필요"),
    dict(id="SRC-LAW-19", title="도로교통법 제19조 ③ 진로 변경 시 다른 차의 정상적인 통행에 장애를 줄 우려", url="https://www.law.go.kr/법령/도로교통법/제19조", publisher="법제처 국가법령정보센터", retrievedAt=CHECKED, rightsStatus="fact_reference_only", verification="not_fetched_needs_check", evidence="공개 전 조문 대조 필요"),
    dict(id="SRC-LAW-38", title="도로교통법 제38조 차의 신호 (방향지시)", url="https://www.law.go.kr/법령/도로교통법/제38조", publisher="법제처 국가법령정보센터", retrievedAt=CHECKED, rightsStatus="fact_reference_only", verification="not_fetched_needs_check", evidence="공개 전 조문 대조 필요"),
    dict(id="SRC-LAW-65", title="도로교통법 제65조 고속도로 진입 시 본선 통행 방해 금지", url="https://www.law.go.kr/법령/도로교통법/제65조", publisher="법제처 국가법령정보센터", retrievedAt=CHECKED, rightsStatus="fact_reference_only", verification="not_fetched_needs_check", evidence="공개 전 조문 대조 필요"),
    dict(id="SRC-LAW-12", title="도로교통법 제12조 어린이 보호구역 (제한속도는 표지로 지정)", url="https://www.law.go.kr/법령/도로교통법/제12조", publisher="법제처 국가법령정보센터", retrievedAt=CHECKED, rightsStatus="fact_reference_only", verification="not_fetched_needs_check", evidence="공개 전 조문 대조 필요"),
    dict(id="SRC-LAW-31", title="도로교통법 제31조 서행 또는 일시정지할 장소 (교통정리가 없는 교차로 서행)", url="https://www.law.go.kr/법령/도로교통법/제31조", publisher="법제처 국가법령정보센터", retrievedAt=CHECKED, rightsStatus="fact_reference_only", verification="not_fetched_needs_check", evidence="공개 전 조문 대조 필요"),
]

CONCEPTS = [
    ("right_turn_red", "전방 적색 신호의 우회전", "신호", True, "전방 차량 신호가 적색이면 우회전하려는 차도 정지선 직전에서 먼저 멈춘 뒤, 신호에 따라 오는 차와 보행자를 방해하지 않을 때만 우회전한다."),
    ("right_turn_signal", "우회전 신호등(삼색등)", "신호", True, "우회전 신호등이 있으면 전방 신호보다 그 신호를 따른다. 적색이면 우회전할 수 없다."),
    ("ped_crosswalk", "횡단보도 보행자 보호", "보행자 보호", True, "보행자가 횡단보도를 건너고 있거나 건너려고 하면 횡단보도 앞(정지선)에서 일시정지한다."),
    ("school_zone_crosswalk", "보호구역 신호 없는 횡단보도", "보행자 보호", True, "어린이 보호구역 안 신호기 없는 횡단보도 앞에서는 보행자가 없어도 일시정지한다."),
    ("intersection_blocking", "꼬리물기 금지", "진로와 우선관계", False, "녹색이라도 앞이 막혀 교차로 안에 멈추게 될 것 같으면 들어가지 않는다."),
    ("yellow_signal", "황색 신호", "신호", True, "진입 전이면 정지선 직전에 정지, 이미 일부라도 진입했으면 신속히 교차로 밖으로."),
    ("flashing_signals", "점멸 신호", "신호", False, "적색 점멸은 일시정지 후 주의하며 진행, 황색 점멸은 주의하며 진행."),
    ("officer_priority", "경찰 수신호 우선", "신호", False, "신호와 경찰공무원등의 지시가 다르면 경찰공무원등의 지시를 따른다."),
    ("unsignal_priority", "신호 없는 교차로 양보", "진로와 우선관계", True, "이미 진입한 차, 동시에 들어가면 오른쪽 도로의 차에 양보한다."),
    ("left_turn_yield", "좌회전 차의 양보", "진로와 우선관계", True, "신호 없는 교차로에서 좌회전하는 차는 직진·우회전하는 차에 양보한다."),
    ("roundabout_entry", "회전교차로 진입", "회전교차로", False, "진입 전 서행하거나 일시정지하고, 이미 회전 중인 차에 양보한다."),
    ("lane_change_lines", "진로 변경과 차선", "차로와 표지", False, "백색 실선(진로변경 제한선)에서는 차로를 바꾸지 않는다. 점선에서도 옆 차로 차를 방해하면 바꾸지 않는다."),
    ("emergency_vehicle", "긴급자동차 양보", "운전자 의무", True, "교차로 부근이면 교차로를 피하여 일시정지, 그 밖의 곳이면 진로를 양보한다."),
    ("highway_merge", "고속도로 합류", "고속도로", True, "가속차로에서 본선 차의 통행을 방해하지 않는 간격을 확인하고 방향지시등을 켠 뒤 합류한다."),
]

ZONES = [
    ("start", 1, "출발과 진단", 5, "0-5분", "면허 선택, 기본 조작, 초기 오개념 진단", 6, "coming_soon"),
    ("prep", 2, "운전 준비 마을", 10, "5-15분", "좌석·안전띠·시야, 제동과 안전거리, 기본 표지", 6, "coming_soon"),
    ("signal", 3, "신호 거리", 15, "15-30분", "적색·황색·점멸, 우회전, 보행자 신호, 경찰 수신호", 10, "playable"),
    ("intersection", 4, "교차로 마을", 15, "30-45분", "신호 없는 교차로 양보, 좌회전, 회전교차로", 8, "playable"),
    ("local", 5, "생활 도로", 10, "45-55분", "보호구역 횡단보도, 차로 변경", 6, "playable"),
    ("hazard", 6, "위험 예측 코스", 15, "55-70분", "긴급자동차, 고속도로 합류", 6, "playable"),
    ("review", 7, "약점 정비소", 10, "70-80분", "다시 확인할 개념의 변형 복습", 6, "review"),
    ("final", 8, "최종 평가", 40, "80-120분", "실전 모의고사는 배점 검증 전이라 잠김 · 연습 평가 가능", 40, "assessment"),
]

ACT = {
    "proceed": "멈추지 않고 그대로 진행한다",
    "proceed_slowly": "서행하며 주변을 살피고 진행한다",
    "stop_then_proceed": "정지선 직전에서 바퀴를 완전히 멈춘 뒤, 안전을 확인하고 진행한다",
    "stop_and_wait": "정지한 채 기다린다 (지금은 진행하지 않는다)",
    "yield_then_proceed": "상대 차에 진로를 양보하고, 지나간 뒤 진행한다",
    "pull_right_yield": "도로 우측 가장자리로 피해 진로를 양보한다",
    "avoid_intersection_stop": "교차로에 들어가지 않고, 교차로를 피하여 일시정지한다",
    "keep_lane": "지금 차로를 유지한다",
    "change_lane_with_signal": "방향지시등을 켜고 간격을 확인한 뒤 진로를 바꾼다",
    "speed_through": "속도를 높여 빨리 지나간다",
    "horn_and_go": "경적을 울려 알리고 진행한다",
}


def road(template, **kw):
    base = dict(
        templateId=template, driveSide="right",
        ego=dict(approach="S", intent="straight", position="before_stop_line", speedKmh=20, turnSignal="none"),
        signals=dict(vehicle="none", rightTurn="none", leftArrow="none"),
        crosswalks=[], vehicles=[], signs=[], laneMarking="none", officer=dict(present=False, gesture="go"),
        exitClear=True, zone="none", conditions=dict(weather="clear", time="day"), nearIntersection=template in ("signal_intersection", "unsignal_intersection", "roundabout"),
    )
    for k, v in kw.items():
        if k in ("ego", "signals") and isinstance(v, dict):
            base[k] = {**base[k], **v}
        else:
            base[k] = v
    return base


def cw(id, location, signal="none", peds=()):
    return dict(id=id, location=location, signal=signal, pedestrians=list(peds))


def car(id, frm, intent, state, kind="car", siren=False):
    d = dict(id=id, kind=kind, **{"from": frm}, intent=intent, state=state)
    if siren:
        d["sirenOn"] = True
    return d


S = []


def scen(id, family, zone, title, goal, rs, concepts, answer, distractors, action_expl, reason, hint, outcome, sources, misconception=None, critical=False, check=None, action_text=None):
    """reason = (correct, [(wrong, feedback), ...], explanation)."""
    actions = [answer] + list(distractors)
    rot = len(S) % len(actions)
    actions = actions[rot:] + actions[:rot]
    letters = "abcd"
    texts = {**ACT, **(action_text or {})}
    a_choices = [dict(id=letters[i], text=texts[a], action=a) for i, a in enumerate(actions)]
    a_correct = [letters[actions.index(answer)]]
    a_fb = {letters[i]: f"{texts[a]} → 이 장면의 조건과 맞지 않아요." for i, a in enumerate(actions) if a != answer}
    rc, rwrongs, rexpl = reason
    ropts = [(rc, None)] + rwrongs
    rrot = len(S) % len(ropts)
    ropts = ropts[rrot:] + ropts[:rrot]
    r_choices = [dict(id=letters[i], text=t) for i, (t, _) in enumerate(ropts)]
    r_correct = [letters[[t for t, _ in ropts].index(rc)]]
    r_fb = {letters[i]: fb for i, (t, fb) in enumerate(ropts) if fb}
    qs = [
        dict(id=f"{id}.action", revision=1, kind="action", prompt="지금 가장 먼저 할 행동은 무엇일까요?", choices=a_choices, requiredSelectionCount=1, conceptIds=concepts),
        dict(id=f"{id}.reason", revision=1, kind="reason", prompt="어떤 조건 때문에 그 행동일까요?", choices=r_choices, requiredSelectionCount=1, conceptIds=concepts),
    ]
    ans = [
        dict(questionId=f"{id}.action", questionRevision=1, correctChoiceIds=a_correct, explanation=action_expl, choiceFeedback=a_fb, sourceRefs=sources),
        dict(questionId=f"{id}.reason", questionRevision=1, correctChoiceIds=r_correct, explanation=rexpl, choiceFeedback=r_fb, sourceRefs=sources),
    ]
    if check:
        prompt, items = check  # items: [(text, correct)]
        c_choices = [dict(id=letters[i], text=t) for i, (t, _) in enumerate(items)]
        qs.append(dict(id=f"{id}.check", revision=1, kind="check", prompt=prompt, choices=c_choices, requiredSelectionCount=sum(1 for _, ok in items if ok), conceptIds=concepts))
        ans.append(dict(questionId=f"{id}.check", questionRevision=1, correctChoiceIds=[letters[i] for i, (_, ok) in enumerate(items) if ok], explanation="표시된 두 가지가 이 장면에서 진행 여부를 바꾸는 조건이에요.", sourceRefs=sources))
    S.append(dict(
        id=id, revision=1, familyId=family, sourceFamilyId=f"own:{family}", zoneId=zone, title=title, goal=goal, roadState=rs,
        conceptIds=concepts, **({"misconceptionId": misconception} if misconception else {}), criticalSafety=critical, hint=hint,
        questions=qs, answers=ans, outcome=dict(correct=outcome[0], unsafe=outcome[1]), sourceRefs=sources,
        review=dict(factualStatus="draft_needs_legal_review", rightsStatus="own_content", label="개발용 예시"), status="published",
    ))


R = ["SRC-RULE-T2", "SRC-SEOUL-RIGHT", "SRC-LAW-25"]

# ---------------- 신호 거리 ----------------
scen("sig-red-right-moving", "fam-red-right-first", "signal", "빨간불에서 우회전하려면",
     "전방 적색 + 우회전 신호등 없음 + 아직 멈추지 않은 상태에서 첫 행동 고르기",
     road("signal_intersection", ego=dict(intent="right", turnSignal="right", speedKmh=20), signals=dict(vehicle="red"),
          crosswalks=[cw("cw-near", "near", "green"), cw("cw-after", "after_turn", "red")]),
     ["right_turn_red"], "stop_then_proceed", ["proceed_slowly", "stop_and_wait", "horn_and_go"],
     "전방 차량 신호가 적색이면, 우회전하려는 차도 먼저 정지선·횡단보도·교차로 직전에서 멈춰야 해요. 진행 가능 여부는 멈춘 다음에 판단하는 별도 질문이에요.",
     ("전방 차량 신호가 적색이라 우회전하려는 차도 먼저 정지해야 해서",
      [("적색 신호에서는 우회전 자체가 금지라서", "우회전 신호등이 없으면, 멈춘 뒤 다른 교통을 방해하지 않을 때 우회전할 수 있어요."),
       ("보행자가 보이지 않으면 서행만 하면 되어서", "전방 적색에서는 보행자 유무와 별개로 먼저 완전히 멈춰야 해요.")],
      "시행규칙 별표2 적색 등화 2호: 우회전하려는 경우 정지선 직전에서 정지한 후 다른 차마의 교통을 방해하지 않고 우회전할 수 있어요."),
     "신호등 색과, 내 차가 아직 멈추지 않았다는 점을 다시 보세요.",
     ("정지선 앞에서 차가 완전히 멈춥니다.", "멈추지 않고 돌면 왼쪽에서 오는 차·보행자와 부딪힐 수 있어요."),
     R, misconception="mc-red-right-no-stop", critical=True)

scen("sig-red-right-stopped-clear", "fam-red-right-after-stop", "signal", "멈춘 다음, 아무도 없을 때",
     "전방 적색에서 이미 정지했고 보행자·교차 차량이 없을 때 진행 판단",
     road("signal_intersection", ego=dict(intent="right", position="stopped_at_line", speedKmh=0, turnSignal="right"), signals=dict(vehicle="red"),
          crosswalks=[cw("cw-near", "near", "green"), cw("cw-after", "after_turn", "red")]),
     ["right_turn_red"], "proceed_slowly", ["stop_and_wait", "speed_through", "horn_and_go"],
     "이미 정지선 앞에서 멈췄고, 신호에 따라 오는 차와 건너거나 건너려는 보행자가 없어요. 이때는 방해하지 않도록 서행하며 우회전할 수 있어요.",
     ("이미 멈췄고, 신호에 따라 오는 차와 보행자를 방해하지 않기 때문에",
      [("적색 신호는 녹색이 될 때까지 우회전할 수 없기 때문에", "우회전 신호등이 없을 때는 정지 후 우회전할 수 있어요. '빨간불이면 우회전 불가'는 틀린 일반화예요."),
       ("빨리 지나가야 뒤차가 기다리지 않기 때문에", "속도를 높이는 것은 이유가 될 수 없어요. 서행이 원칙이에요.")],
      "적색 신호의 우회전은 '정지 → 다른 교통 방해 없음 확인 → 서행 우회전' 순서예요."),
     "내 차가 이미 멈췄는지, 보행자와 왼쪽 차가 있는지 보세요.",
     ("천천히 우회전하며 회전 후 횡단보도를 살핍니다.", "급하게 돌면 회전 후 횡단보도에 갑자기 나타난 사람을 피하기 어려워요."),
     R, misconception="mc-red-right-never", critical=True)

scen("sig-red-right-ped-waiting", "fam-red-right-ped", "signal", "멈췄는데 보행자가 건너려 해요",
     "정지 후에도 내 앞 횡단보도 보행자가 건너려 할 때",
     road("signal_intersection", ego=dict(intent="right", position="stopped_at_line", speedKmh=0, turnSignal="right"), signals=dict(vehicle="red"),
          crosswalks=[cw("cw-near", "near", "green", ["waiting_to_cross"]), cw("cw-after", "after_turn", "red")]),
     ["right_turn_red", "ped_crosswalk"], "stop_and_wait", ["proceed_slowly", "horn_and_go", "speed_through"],
     "보행자가 횡단보도를 건너려고 하는 때에도 일시정지해야 해요. 보행자가 다 건널 때까지 기다린 뒤 다시 판단해요.",
     ("보행자가 횡단보도를 건너려고 하고 있어서",
      [("이미 한 번 멈췄으니 이제 진행해도 되어서", "정지 후 진행은 보행자를 방해하지 않을 때만 가능해요."),
       ("보행자가 아직 차도에 들어오지 않아서", "'건너려고 하는 때'도 일시정지 대상이에요 (제27조 ①).")],
      "도로교통법 제27조 ①: 보행자가 횡단보도를 통행하고 있거나 통행하려고 하는 때에는 일시정지."),
     "횡단보도 끝에 서 있는 사람이 무엇을 하려는지 보세요.",
     ("보행자가 다 건널 때까지 기다립니다.", "진행하면 건너기 시작한 보행자 앞을 막게 돼요."),
     R + ["SRC-LAW-27"], misconception="mc-ped-not-yet-on-road", critical=True,
     check=("지금 우회전 여부를 바꾸는 조건을 모두 고르세요. (2가지)",
            [("내 앞 횡단보도에서 건너려는 보행자", True), ("뒤차가 기다리고 있는지", False), ("신호에 따라 왼쪽에서 오는 차", True), ("건너편 가게 간판", False)]))

scen("sig-right-signal-red", "fam-right-signal-red", "signal", "우회전 신호등이 빨간색",
     "우회전 삼색등이 적색일 때 (전방 신호는 녹색)",
     road("signal_intersection", ego=dict(intent="right", turnSignal="right", speedKmh=15), signals=dict(vehicle="green", rightTurn="red"),
          crosswalks=[cw("cw-after", "after_turn", "green", [])]),
     ["right_turn_signal"], "stop_and_wait", ["proceed_slowly", "stop_then_proceed", "speed_through"],
     "우회전 신호등이 있으면 그 신호를 따라야 해요. 적색이면 전방 신호가 녹색이어도 우회전할 수 없어요.",
     ("우회전 신호등이 있고 그 신호가 적색이라서",
      [("전방 차량 신호가 녹색이라 우회전해도 되어서", "전방 신호만 보면 안 돼요. 우회전 신호등이 따로 있으면 그 신호가 우선이에요."),
       ("한 번 멈춘 다음에는 우회전할 수 있어서", "'정지 후 우회전'은 우회전 신호등이 없을 때 이야기예요.")],
      "시행규칙 별표2 적색 등화 3호: 우회전 삼색등이 적색의 등화인 경우 우회전할 수 없다."),
     "우회전 차로 위쪽의 신호등을 따로 보세요.",
     ("녹색 화살표가 켜질 때까지 기다립니다.", "우회전 신호를 어기면 건너는 보행자와 마주쳐요."),
     R, misconception="mc-front-signal-only", critical=True)

scen("sig-right-signal-green", "fam-right-signal-green", "signal", "우회전 녹색 화살표",
     "우회전 신호등이 녹색 화살표이고 보행자가 없을 때",
     road("signal_intersection", ego=dict(intent="right", turnSignal="right", speedKmh=15), signals=dict(vehicle="red", rightTurn="green"),
          crosswalks=[cw("cw-after", "after_turn", "red", [])]),
     ["right_turn_signal"], "proceed_slowly", ["stop_and_wait", "stop_then_proceed", "horn_and_go"],
     "우회전 녹색 화살표면 화살표 방향으로 진행할 수 있어요. 전방 신호가 적색이어도 우회전 신호등을 따라요. 회전 후 횡단보도는 계속 살펴요.",
     ("우회전 신호등이 녹색 화살표라서",
      [("전방 신호가 적색이니 무조건 멈춰야 해서", "우회전 신호등이 있으면 그 신호가 우선이에요."),
       ("우회전은 신호와 상관없이 항상 가능해서", "우회전 신호등이 적색이면 우회전할 수 없어요.")],
      "녹색화살표의 등화: 차마는 화살표시 방향으로 진행할 수 있다 (별표2)."),
     "전방 신호와 우회전 신호등을 구분해서 보세요.",
     ("화살표를 따라 천천히 우회전합니다.", "녹색인데 계속 서 있으면 안전해 보이지만, 통행 판단을 익힌 것으로 보지 않아요."),
     R)

scen("sig-green-right-ped-after", "fam-right-after-turn-ped", "signal", "돌고 나니 횡단보도에 사람",
     "전방 녹색, 우회전 후 횡단보도에서 보행자가 건너는 중",
     road("signal_intersection", ego=dict(intent="right", turnSignal="right", speedKmh=15), signals=dict(vehicle="green"),
          crosswalks=[cw("cw-near", "near", "red"), cw("cw-after", "after_turn", "green", ["crossing"])]),
     ["ped_crosswalk"], "stop_and_wait", ["proceed_slowly", "horn_and_go", "speed_through"],
     "우회전 후 만나는 횡단보도에서 보행자가 건너고 있어요. 그 횡단보도 앞에서 일시정지하고 보행자가 다 건넌 뒤 진행해요.",
     ("회전 후 횡단보도에서 보행자가 건너고 있어서",
      [("전방 신호가 녹색이라 우회전을 계속하면 되어서", "녹색 신호여도 횡단보도 보행자 보호 의무는 그대로예요."),
       ("보행자 신호가 녹색이면 차도 같이 갈 수 있어서", "보행 신호 녹색은 보행자가 건너는 시간이에요.")],
      "제27조 ①·②: 우회전하는 차는 신호에 따라 횡단하는 보행자의 통행을 방해하면 안 돼요."),
     "횡단보도가 두 개예요. 돌고 난 다음의 횡단보도를 보세요.",
     ("두 번째 횡단보도 앞에서 멈춰 보행자를 보냅니다.", "그대로 돌면 건너는 사람 바로 앞으로 들어가요."),
     R + ["SRC-LAW-27"], misconception="mc-green-means-go", critical=True)

scen("sig-green-right-ped-gone", "fam-right-after-turn-clear", "signal", "보행자가 다 건너 멀어졌어요",
     "전방 녹색, 회전 후 횡단보도의 보행자가 이미 다 건너 멀어지는 중",
     road("signal_intersection", ego=dict(intent="right", turnSignal="right", speedKmh=15), signals=dict(vehicle="green"),
          crosswalks=[cw("cw-near", "near", "red"), cw("cw-after", "after_turn", "green_flashing", ["walking_away"])]),
     ["ped_crosswalk", "right_turn_red"], "proceed_slowly", ["stop_and_wait", "speed_through", "horn_and_go"],
     "보행자가 횡단을 마치고 멀어지고 있고, 새로 건너려는 사람이 없어요. 서행하며 우회전할 수 있어요.",
     ("건너거나 건너려는 보행자가 없어서",
      [("보행 신호가 아직 깜빡이니 무조건 기다려야 해서", "일시정지 의무는 건너거나 건너려는 보행자가 있을 때예요. 그래도 서행하며 계속 살펴요."),
       ("녹색 신호라 속도를 줄일 필요가 없어서", "우회전은 미리 서행하면서 해야 해요 (제25조 ①).")],
      "보행자 유무로 판단이 바뀌어요. 이 장면은 '사람이 건너는 중' 장면과 한 가지 조건만 달라요."),
     "보행자의 방향을 보세요. 건너는 중인가요, 멀어지는 중인가요?",
     ("천천히 우회전합니다.", "속도를 내면 뒤늦게 뛰어드는 사람을 피하기 어려워요."),
     R + ["SRC-LAW-27"])

scen("sig-green-blocked", "fam-blocked-exit", "signal", "녹색인데 건너편이 꽉 막혔어요",
     "녹색 신호지만 교차로 건너편에 빈 공간이 없을 때",
     road("signal_intersection", ego=dict(speedKmh=20), signals=dict(vehicle="green"), exitClear=False,
          vehicles=[car("q1", "ahead", "straight", "queued_beyond"), car("q2", "ahead", "straight", "queued_beyond", "bus")]),
     ["intersection_blocking"], "stop_and_wait", ["proceed", "horn_and_go", "speed_through"],
     "앞차 때문에 교차로 안에 멈추게 되어 다른 차의 통행을 방해할 우려가 있으면, 녹색이어도 교차로에 들어가면 안 돼요.",
     ("들어가면 교차로 안에 멈춰 다른 차를 막게 되어서",
      [("녹색 신호이니 일단 들어가야 해서", "녹색이라도 교차로 안에 서게 되면 들어가지 않아요 (제25조 ⑤)."),
       ("경적으로 앞차를 재촉하면 되어서", "경적은 정체를 풀지 못해요.")],
      "도로교통법 제25조 ⑤: 교차로(정지선을 넘은 부분)에 정지하게 되어 통행에 방해가 될 우려가 있으면 들어가서는 안 된다."),
     "교차로 건너편 공간이 내 차 한 대만큼 있는지 보세요.",
     ("정지선 앞에서 기다립니다.", "들어가면 신호가 바뀐 뒤 교차로 한가운데 갇혀요."),
     ["SRC-LAW-25"], misconception="mc-tail-gating")

scen("sig-green-clear", "fam-clear-exit", "signal", "녹색, 건너편도 비었어요",
     "녹색 신호이고 교차로 건너편 공간이 충분할 때",
     road("signal_intersection", ego=dict(speedKmh=30), signals=dict(vehicle="green"), exitClear=True,
          crosswalks=[cw("cw-far", "far", "red", [])]),
     ["intersection_blocking"], "proceed", ["stop_and_wait", "horn_and_go", "speed_through"],
     "녹색이고 건너편에 빈 공간이 있어 교차로 안에 멈출 일이 없어요. 주의하며 직진해요.",
     ("녹색 신호이고 건너편에 멈출 공간이 있어서",
      [("교차로는 항상 멈췄다 가야 해서", "신호 교차로에서 녹색이면 멈춤 의무가 없어요. 계속 서 있는 것은 올바른 통행 판단이 아니에요."),
       ("빨리 지나가야 신호가 안 바뀌어서", "속도를 높이는 것은 이유가 될 수 없어요.")],
      "'녹색 + 앞 공간 있음'이면 진행. 앞 장면과 '건너편 공간' 조건 하나만 달라요."),
     "건너편 차로가 비어 있는지 보세요.",
     ("교차로를 지나갑니다.", "괜히 멈추면 뒤차와의 사고 위험이 생겨요."),
     ["SRC-LAW-25", "SRC-RULE-T2"], action_text={"proceed": "주의하며 직진한다"})

scen("sig-yellow-before", "fam-yellow-before-line", "signal", "정지선 앞에서 노란불",
     "아직 정지선을 넘지 않았는데 황색으로 바뀜",
     road("signal_intersection", ego=dict(speedKmh=30), signals=dict(vehicle="yellow")),
     ["yellow_signal"], "stop_and_wait", ["speed_through", "proceed", "horn_and_go"],
     "교차로에 진입하기 전 황색으로 바뀌면 정지선 직전에 정지해야 해요. 진행할지 고르는 신호가 아니에요.",
     ("아직 정지선을 넘지 않은 상태에서 황색이 켜져서",
      [("황색은 빨리 지나가라는 신호라서", "황색 등화의 첫 뜻은 정지예요 (별표2)."),
       ("뒤차가 가까우면 그냥 지나가도 되어서", "평소 안전거리를 지켜야 이런 상황에서 멈출 수 있어요.")],
      "별표2 황색 등화: 정지선이 있으면 그 직전에 정지, 이미 교차로에 일부라도 진입한 경우만 신속히 교차로 밖으로."),
     "내 차 앞바퀴가 정지선을 넘었는지 보세요.",
     ("정지선 앞에서 멈춥니다.", "속도를 높이면 교차로 안에서 적색이 되어 옆 차와 만나요."),
     ["SRC-RULE-T2"], misconception="mc-yellow-means-hurry", critical=True)

scen("sig-yellow-inside", "fam-yellow-in-intersection", "signal", "이미 교차로 안에서 노란불",
     "차의 일부가 이미 교차로에 들어간 뒤 황색으로 바뀜",
     road("signal_intersection", ego=dict(position="in_intersection", speedKmh=25), signals=dict(vehicle="yellow")),
     ["yellow_signal"], "proceed", ["stop_and_wait", "horn_and_go", "speed_through"],
     "이미 교차로에 차의 일부라도 진입했다면 교차로 안에 멈추지 말고 신속히 교차로 밖으로 진행해요.",
     ("차가 이미 교차로 안에 들어가 있어서",
      [("황색이면 어디서든 바로 멈춰야 해서", "교차로 한가운데 멈추면 오히려 다른 방향 차를 막아요."),
       ("황색은 속도를 최대로 높이라는 뜻이라서", "신속히 빠져나가되 과속하라는 뜻은 아니에요.")],
      "별표2 황색 등화 1호 후단: 이미 교차로에 차마의 일부라도 진입한 경우에는 신속히 교차로 밖으로 진행."),
     "내 차의 위치(정지선 앞인지, 교차로 안인지)를 보세요.",
     ("교차로를 빠져나갑니다.", "교차로 안에서 멈추면 신호가 바뀐 차들과 마주쳐요."),
     ["SRC-RULE-T2"], action_text={"proceed": "멈추지 않고 신속히 교차로 밖으로 진행한다"})

scen("sig-flash-red", "fam-flash-red", "signal", "빨간불이 깜빡여요",
     "적색 점멸 신호 교차로",
     road("signal_intersection", ego=dict(speedKmh=25), signals=dict(vehicle="flashing_red"),
          vehicles=[car("v1", "right", "straight", "approaching")]),
     ["flashing_signals"], "stop_then_proceed", ["proceed_slowly", "stop_and_wait", "speed_through"],
     "적색 점멸은 정지선 직전에 일시정지한 뒤, 다른 교통에 주의하면서 진행할 수 있다는 뜻이에요.",
     ("적색 점멸은 일시정지한 뒤 주의하며 진행하는 신호라서",
      [("점멸은 고장이라 무시해도 되어서", "점멸도 신호예요. 적색 점멸은 일시정지 의무가 있어요."),
       ("황색 점멸과 같은 뜻이라서", "황색 점멸에는 '일시정지' 문장이 없어요. 둘은 달라요.")],
      "별표2 적색 등화의 점멸: 정지선 직전에 일시정지한 후 다른 교통에 주의하면서 진행할 수 있다."),
     "깜빡이는 불의 색을 확인하세요.",
     ("한 번 완전히 멈춘 뒤 오른쪽 차를 보고 진행합니다.", "멈추지 않으면 오른쪽에서 오는 차와 만나요."),
     ["SRC-RULE-T2"], misconception="mc-flash-ignore")

scen("sig-flash-yellow", "fam-flash-yellow", "signal", "노란불이 깜빡여요",
     "황색 점멸 신호 교차로",
     road("signal_intersection", ego=dict(speedKmh=25), signals=dict(vehicle="flashing_yellow")),
     ["flashing_signals"], "proceed_slowly", ["stop_then_proceed", "speed_through", "horn_and_go"],
     "황색 점멸은 다른 교통이나 안전표지에 주의하면서 진행할 수 있다는 뜻이에요. 일시정지 의무 문장은 없어요.",
     ("황색 점멸은 주의하면서 진행하는 신호라서",
      [("적색 점멸처럼 반드시 일시정지해야 해서", "일시정지는 적색 점멸의 뜻이에요. 이 장면과 신호 색 하나만 달라요."),
       ("점멸 신호는 신호가 없는 것과 같아 마음대로 가도 되어서", "다른 교통과 표지에 주의해야 해요.")],
      "별표2 황색 등화의 점멸: 차마는 다른 교통 또는 안전표지의 표시에 주의하면서 진행할 수 있다."),
     "깜빡이는 불의 색을 확인하세요.",
     ("속도를 줄여 주변을 보며 지나갑니다.", "속도를 높이면 갑자기 나오는 차에 대응하기 어려워요."),
     ["SRC-RULE-T2"])

scen("sig-officer-stop", "fam-officer-stop", "signal", "녹색인데 경찰이 멈추래요",
     "신호는 녹색, 교차로의 경찰공무원이 정지 수신호",
     road("signal_intersection", ego=dict(speedKmh=25), signals=dict(vehicle="green"), officer=dict(present=True, gesture="stop")),
     ["officer_priority"], "stop_and_wait", ["proceed", "horn_and_go", "speed_through"],
     "신호와 경찰공무원등의 지시가 다르면 경찰공무원등의 지시에 따라야 해요.",
     ("신호와 다르면 경찰공무원의 지시가 우선이라서",
      [("신호기가 녹색이면 신호기를 따라야 해서", "둘이 다르면 경찰공무원등의 지시를 따라요 (제5조 ②, 조문 대조 필요)."),
       ("경찰 수신호는 참고용이라서", "수신호도 따라야 하는 지시예요.")],
      "도로교통법 제5조 ②의 내용(검수 필요): 신호와 경찰공무원등의 지시가 다른 경우 경찰공무원등의 지시에 따른다."),
     "교차로 가운데 사람이 무엇을 하고 있는지 보세요.",
     ("경찰의 지시대로 멈춥니다.", "지시를 무시하고 들어가면 통제 중인 다른 차와 만나요."),
     ["SRC-LAW-5"])

scen("sig-officer-go", "fam-officer-go", "signal", "빨간불인데 경찰이 가래요",
     "신호는 적색, 경찰공무원이 진행 수신호",
     road("signal_intersection", ego=dict(speedKmh=10), signals=dict(vehicle="red"), officer=dict(present=True, gesture="go")),
     ["officer_priority"], "proceed_slowly", ["stop_and_wait", "speed_through", "horn_and_go"],
     "경찰공무원등의 지시가 신호와 다르면 지시를 따라요. 진행 지시에 따라 주의하며 진행해요.",
     ("경찰공무원의 진행 지시가 신호보다 우선이라서",
      [("적색 신호는 어떤 경우에도 따라야 해서", "경찰공무원등의 지시가 있으면 그 지시를 따라요."),
       ("뒤차가 많아서", "뒤차는 이유가 될 수 없어요.")],
      "앞 장면과 반대로, 지시가 '진행'이에요. 같은 원칙이 반대 결과를 만들어요."),
     "신호등과 경찰의 손동작이 같은지 다른지 보세요.",
     ("지시에 따라 천천히 진행합니다.", "지시를 따르지 않고 멈춰 있으면 통제 흐름이 막혀요."),
     ["SRC-LAW-5"])

# ---------------- 교차로 마을 ----------------
U = ["SRC-LAW-26", "SRC-LAW-31"]
scen("uns-already-in", "fam-uns-already-in", "intersection", "먼저 들어간 차가 있어요",
     "신호 없는 교차로, 왼쪽 도로의 차가 이미 교차로 안에 있음",
     road("unsignal_intersection", ego=dict(speedKmh=20), vehicles=[car("v1", "left", "straight", "in_intersection")]),
     ["unsignal_priority"], "yield_then_proceed", ["proceed_slowly", "horn_and_go", "speed_through"],
     "교통정리가 없는 교차로에서는 이미 교차로에 들어가 있는 차에 진로를 양보해요.",
     ("상대 차가 이미 교차로 안에 들어가 있어서",
      [("내 차가 오른쪽 도로가 아니라서", "이 장면은 '이미 들어간 차'가 먼저 적용돼요 (제26조 ①)."),
       ("내 도로가 더 넓어 보여서", "이미 진입한 차가 있으면 그 차에 양보해요.")],
      "도로교통법 제26조 ①: 이미 교차로에 들어가 있는 다른 차가 있을 때에는 그 차에 진로를 양보."),
     "교차로 안에 이미 있는 차가 있는지 보세요.",
     ("상대 차가 지나간 뒤 출발합니다.", "들어가면 교차로 안의 차 옆을 들이받게 돼요."),
     U, critical=True)

scen("uns-same-time-right", "fam-uns-right-car", "intersection", "동시에 도착, 상대는 오른쪽",
     "같은 폭의 도로, 오른쪽 도로의 차와 동시에 교차로에 들어가려 함",
     road("unsignal_intersection", ego=dict(speedKmh=20), vehicles=[car("v1", "right", "straight", "arriving_same_time")]),
     ["unsignal_priority"], "yield_then_proceed", ["proceed_slowly", "horn_and_go", "speed_through"],
     "동시에 들어가려고 하면 우측도로의 차에 진로를 양보해요.",
     ("동시에 들어가려 하고, 상대가 내 오른쪽 도로의 차라서",
      [("먼저 경적을 울린 차가 우선이라서", "경적은 우선순위를 만들지 않아요."),
       ("직진하는 차가 항상 우선이라서", "둘 다 직진이에요. 동시 진입이면 오른쪽 도로 차가 먼저예요.")],
      "도로교통법 제26조 ③: 동시에 들어가려고 하는 차의 운전자는 우측도로의 차에 진로를 양보."),
     "상대 차가 내 왼쪽인지 오른쪽인지 보세요.",
     ("오른쪽 차를 먼저 보냅니다.", "같이 들어가면 교차로 가운데서 부딪혀요."),
     U, misconception="mc-right-car-priority", critical=True)

scen("uns-same-time-left", "fam-uns-left-car", "intersection", "동시에 도착, 상대는 왼쪽",
     "같은 폭의 도로, 왼쪽 도로의 차와 동시에 교차로에 들어가려 함",
     road("unsignal_intersection", ego=dict(speedKmh=20), vehicles=[car("v1", "left", "straight", "arriving_same_time")]),
     ["unsignal_priority"], "proceed_slowly", ["yield_then_proceed", "speed_through", "horn_and_go"],
     "동시 진입이면 왼쪽 차가 내(오른쪽 도로의 차)에게 양보해야 해요. 다만 교통정리가 없는 교차로이니 서행하며 상대가 양보하는지 확인해요.",
     ("상대가 왼쪽 도로의 차라서 상대가 양보할 차례라서",
      [("항상 상대에게 먼저 양보해야 해서", "계속 양보만 하면 안전해 보이지만 통행 순서를 익힌 것은 아니에요."),
       ("우선이니 속도를 높여도 되어서", "우선이라도 서행하며 상대를 확인해요.")],
      "앞 장면과 상대 차 위치(오른쪽/왼쪽) 하나만 달라요."),
     "상대 차가 내 왼쪽인지 오른쪽인지 보세요.",
     ("서행하며 상대가 멈추는 것을 확인하고 지나갑니다.", "빠르게 들어가면 상대가 양보하지 않을 때 피할 수 없어요."),
     U)

scen("uns-left-turn", "fam-uns-left-turn", "intersection", "좌회전하려는데 맞은편 직진차",
     "신호 없는 교차로에서 좌회전, 맞은편에서 직진 차가 옴",
     road("unsignal_intersection", ego=dict(intent="left", turnSignal="left", speedKmh=15), vehicles=[car("v1", "ahead", "straight", "approaching")]),
     ["left_turn_yield", "unsignal_priority"], "yield_then_proceed", ["proceed_slowly", "horn_and_go", "speed_through"],
     "교통정리가 없는 교차로에서 좌회전하려는 차는 직진하거나 우회전하려는 차에 진로를 양보해요.",
     ("좌회전하는 내가 직진하는 차에 양보해야 해서",
      [("방향지시등을 먼저 켠 차가 우선이라서", "방향지시등은 알림이지 우선권이 아니에요."),
       ("맞은편 차가 아직 멀어 보여서", "거리 착각이 흔한 사고 원인이에요. 직진 차를 먼저 보내요.")],
      "도로교통법 제26조 ④: 좌회전하려고 하는 차의 운전자는 직진하거나 우회전하려는 다른 차에 진로를 양보."),
     "내 진행 방향과 맞은편 차의 방향을 비교하세요.",
     ("직진 차가 지나간 뒤 좌회전합니다.", "먼저 돌면 직진 차의 앞을 가로막아요."),
     U, misconception="mc-left-turn-first", critical=True)

scen("rb-circulating", "fam-rb-circulating", "intersection", "회전교차로 안에 차가 돌고 있어요",
     "회전교차로 진입 직전, 왼쪽에서 회전 중인 차가 다가옴",
     road("roundabout", ego=dict(intent="enter_roundabout", speedKmh=20, turnSignal="left"), signs=[dict(kind="roundabout")],
          vehicles=[car("v1", "left", "circulating", "approaching")]),
     ["roundabout_entry"], "yield_then_proceed", ["proceed_slowly", "horn_and_go", "speed_through"],
     "회전교차로에 진입할 때는 서행하거나 일시정지하고, 이미 진행하고 있는 차에 진로를 양보해요.",
     ("회전교차로 안에서 이미 진행 중인 차가 있어서",
      [("오른쪽에서 오는 차가 우선이라 왼쪽 차는 신경 쓰지 않아도 되어서", "회전교차로는 이미 회전 중인 차가 우선이에요."),
       ("진입하는 차가 우선이라서", "진입하는 차가 양보해요 (제25조의2 ②).")],
      "도로교통법 제25조의2 ②: 진입하려는 경우 서행하거나 일시정지, 이미 진행하고 있는 다른 차에 양보."),
     "교차로 안에서 반시계방향으로 도는 차를 보세요.",
     ("회전 중인 차를 보내고 진입합니다.", "끼어들면 회전 중인 차의 옆을 막아요."),
     ["SRC-LAW-25-2"], misconception="mc-roundabout-entry-first")

scen("rb-clear", "fam-rb-clear", "intersection", "회전교차로가 비어 있어요",
     "회전교차로 진입 직전, 회전 중인 차가 없음",
     road("roundabout", ego=dict(intent="enter_roundabout", speedKmh=20, turnSignal="left"), signs=[dict(kind="roundabout")]),
     ["roundabout_entry"], "proceed_slowly", ["yield_then_proceed", "speed_through", "horn_and_go"],
     "회전 중인 차가 없으니 서행하며 진입하고 반시계방향으로 돌아요.",
     ("진행 중인 차가 없어 양보할 대상이 없어서",
      [("회전교차로는 무조건 완전히 멈췄다 들어가야 해서", "서행하거나 일시정지하라는 것이고, 비어 있으면 서행 진입할 수 있어요."),
       ("비어 있으니 속도를 높여도 되어서", "진입 시 서행은 계속 필요해요.")],
      "앞 장면과 '회전 중인 차' 조건 하나만 달라요."),
     "교차로 안에 도는 차가 있는지 보세요.",
     ("서행하며 진입합니다.", "빠르게 들어가면 원을 따라 돌기 어려워요."),
     ["SRC-LAW-25-2"])

# ---------------- 생활 도로 ----------------
scen("sz-crosswalk-empty", "fam-sz-crosswalk", "local", "보호구역, 아무도 없는 횡단보도",
     "어린이 보호구역 안 신호 없는 횡단보도, 보행자 없음",
     road("school_zone", ego=dict(position="mid_road", speedKmh=25), zone="school", nearIntersection=False,
          signs=[dict(kind="school_zone"), dict(kind="speed_limit", value=30)], crosswalks=[cw("cw-mid", "midblock", "none", [])]),
     ["school_zone_crosswalk"], "stop_then_proceed", ["proceed", "proceed_slowly", "speed_through"],
     "어린이 보호구역 안의 신호기 없는 횡단보도 앞에서는 보행자가 있든 없든 일시정지해야 해요.",
     ("보호구역 안 신호 없는 횡단보도라서 (보행자 유무와 관계없음)",
      [("보행자가 없으니 서행만 하면 되어서", "보호구역의 신호 없는 횡단보도는 사람이 없어도 일시정지예요 (제27조 ⑦)."),
       ("제한속도 이하로 달리고 있어서", "속도를 지켜도 일시정지 의무는 따로 있어요.")],
      "도로교통법 제27조 ⑦: 어린이 보호구역 내 신호기가 설치되지 아니한 횡단보도 앞에서는 보행자의 횡단 여부와 관계없이 일시정지."),
     "구역 표지와 횡단보도에 신호등이 있는지 보세요.",
     ("횡단보도 앞에서 바퀴를 완전히 멈춘 뒤 지나갑니다.", "가려진 곳에서 아이가 뛰어나오면 멈출 수 없어요."),
     ["SRC-LAW-27", "SRC-LAW-12"], misconception="mc-empty-crosswalk", critical=True)

scen("road-crosswalk-empty", "fam-road-crosswalk-empty", "local", "일반 도로, 아무도 없는 횡단보도",
     "보호구역이 아닌 도로의 신호 없는 횡단보도, 보행자 없음",
     road("straight_road", ego=dict(position="mid_road", speedKmh=30), nearIntersection=False, crosswalks=[cw("cw-mid", "midblock", "none", [])]),
     ["ped_crosswalk", "school_zone_crosswalk"], "proceed", ["stop_then_proceed", "horn_and_go", "speed_through"],
     "보호구역 밖 일반 횡단보도에서는 건너거나 건너려는 보행자가 있을 때 일시정지해요. 지금은 보행자가 없으니 주변을 살피며 진행할 수 있어요.",
     ("보호구역이 아니고, 건너거나 건너려는 보행자가 없어서",
      [("모든 횡단보도 앞에서는 항상 일시정지해야 해서", "보행자 유무와 관계없이 서는 곳은 보호구역 안 신호 없는 횡단보도예요."),
       ("횡단보도에서는 속도를 높여 빨리 벗어나야 해서", "횡단보도 주변은 오히려 주의할 곳이에요.")],
      "앞 장면과 '어린이 보호구역' 조건 하나만 달라요."),
     "구역 표지가 있는지, 보행자가 있는지 보세요.",
     ("주변을 살피며 지나갑니다.", "속도를 높이면 갑자기 나오는 보행자에 대응하기 어려워요."),
     ["SRC-LAW-27"], action_text={"proceed": "주변을 살피며 그대로 진행한다"})

scen("road-crosswalk-ped", "fam-road-crosswalk-ped", "local", "횡단보도 앞에 선 사람",
     "일반 도로 신호 없는 횡단보도, 보행자가 건너려고 서 있음",
     road("straight_road", ego=dict(position="mid_road", speedKmh=30), nearIntersection=False, crosswalks=[cw("cw-mid", "midblock", "none", ["waiting_to_cross"])]),
     ["ped_crosswalk"], "stop_and_wait", ["proceed", "horn_and_go", "speed_through"],
     "보행자가 횡단보도를 건너려고 하는 때에도 횡단보도 앞에서 일시정지해야 해요.",
     ("보행자가 건너려고 하고 있어서",
      [("아직 차도에 발을 들이지 않아서", "'통행하려고 하는 때'도 일시정지 대상이에요."),
       ("경적으로 알리면 보행자가 기다려 줘서", "경적으로 보행자를 멈추게 하는 것은 보호가 아니에요.")],
      "도로교통법 제27조 ①: 통행하고 있거나 통행하려고 하는 때 일시정지."),
     "횡단보도 끝에 서 있는 사람을 보세요.",
     ("멈춰서 보행자가 건너게 합니다.", "지나가면 건너기 시작한 사람과 마주쳐요."),
     ["SRC-LAW-27"], critical=True)

scen("lane-solid", "fam-lane-solid", "local", "실선 구간에서 차로 바꾸기",
     "왼쪽 차로로 옮기고 싶은데 차선이 백색 실선",
     road("straight_road", ego=dict(intent="lane_change_left", position="mid_road", speedKmh=40, turnSignal="left"), nearIntersection=False, laneMarking="solid_white"),
     ["lane_change_lines"], "keep_lane", ["change_lane_with_signal", "speed_through", "horn_and_go"],
     "백색 실선은 진로변경 제한선이에요. 방향지시등을 켜도 실선 구간에서는 차로를 바꾸지 않아요.",
     ("백색 실선(진로변경 제한선) 구간이라서",
      [("방향지시등을 켜면 어디서든 바꿀 수 있어서", "방향지시등은 허가가 아니라 알림이에요."),
       ("옆 차로가 비어 있으면 실선이어도 되어서", "옆 차로가 비어도 제한선에서는 바꾸지 않아요.")],
      "진로 변경이 금지된 곳에서는 진로를 바꾸지 않는다 (제14조 ⑤, 조문 대조 필요)."),
     "내 차 왼쪽 선의 모양(실선/점선)을 보세요.",
     ("점선 구간이 나올 때까지 차로를 유지합니다.", "실선에서 바꾸면 옆 차로 차가 예상하지 못해요."),
     ["SRC-LAW-14", "SRC-LAW-38"])

scen("lane-dashed", "fam-lane-dashed", "local", "점선 구간, 옆 차로 여유",
     "왼쪽 차로로 옮기려 함, 백색 점선, 옆 차로에 가까운 차 없음",
     road("straight_road", ego=dict(intent="lane_change_left", position="mid_road", speedKmh=40, turnSignal="none"), nearIntersection=False, laneMarking="dashed"),
     ["lane_change_lines"], "change_lane_with_signal", ["keep_lane", "speed_through", "horn_and_go"],
     "점선 구간이고 옆 차로 차의 통행을 방해하지 않을 간격이 있어요. 방향지시등을 켜고 사각지대까지 확인한 뒤 바꿔요.",
     ("점선 구간이고 옆 차로를 방해하지 않을 간격이 있어서",
      [("차로 변경은 위험하니 절대 하지 않아야 해서", "필요한 진로 변경은 방법을 지켜서 하는 거예요."),
       ("방향지시등 없이 빨리 옮기면 되어서", "방향지시등으로 먼저 알려야 해요.")],
      "앞 장면과 차선 모양 하나만 달라요."),
     "선의 모양과 옆 차로를 보세요.",
     ("방향지시등을 켜고 천천히 차로를 옮깁니다.", "확인 없이 옮기면 사각지대 차와 부딪혀요."),
     ["SRC-LAW-19", "SRC-LAW-38"])

# ---------------- 위험 예측 코스 ----------------
scen("emg-near-intersection", "fam-emg-intersection", "hazard", "교차로 앞, 사이렌 소리",
     "교차로 부근에서 뒤쪽 구급차가 경광등·사이렌을 켜고 접근",
     road("straight_road", ego=dict(position="approaching", speedKmh=30), nearIntersection=True,
          vehicles=[car("amb", "behind", "straight", "approaching", "ambulance", True)]),
     ["emergency_vehicle"], "avoid_intersection_stop", ["pull_right_yield", "speed_through", "proceed"],
     "교차로나 그 부근에서 긴급자동차가 접근하면 교차로를 피하여 일시정지해요. 교차로 안에 서면 오히려 길을 막아요.",
     ("교차로 부근에서 긴급자동차가 접근해서",
      [("어디서든 오른쪽 가장자리로 비키면 되어서", "그건 교차로가 아닌 곳의 방법이에요 (제29조 ⑤)."),
       ("교차로를 빨리 통과해 길을 비켜 주면 되어서", "서두르다 교차로 안에서 사고가 날 수 있어요.")],
      "도로교통법 제29조 ④: 교차로나 그 부근에서 긴급자동차가 접근하는 경우 교차로를 피하여 일시정지."),
     "내가 교차로 근처인지 아닌지 보세요.",
     ("교차로 진입 전에 멈춰 구급차를 보냅니다.", "교차로 안으로 들어가 서면 구급차가 지나갈 길이 막혀요."),
     ["SRC-LAW-29"], misconception="mc-emergency-same-everywhere", critical=True)

scen("emg-road", "fam-emg-road", "hazard", "일반 도로, 사이렌 소리",
     "교차로가 아닌 도로에서 뒤쪽 구급차가 접근",
     road("straight_road", ego=dict(position="mid_road", speedKmh=40), nearIntersection=False,
          vehicles=[car("amb", "behind", "straight", "approaching", "ambulance", True)]),
     ["emergency_vehicle"], "pull_right_yield", ["avoid_intersection_stop", "speed_through", "proceed"],
     "교차로 부근이 아닌 곳에서는 긴급자동차가 우선 통행할 수 있도록 진로를 양보해요.",
     ("교차로가 아닌 곳이라 진로를 양보하면 되어서",
      [("어디서든 그 자리에 바로 멈춰야 해서", "도로 한가운데 멈추면 오히려 길을 막을 수 있어요."),
       ("속도를 높여 앞으로 피하면 되어서", "속도를 높이는 것은 양보가 아니에요.")],
      "도로교통법 제29조 ⑤: 제4항에 따른 곳 외의 곳에서는 긴급자동차가 우선통행할 수 있도록 진로를 양보."),
     "근처에 교차로가 있는지 보세요.",
     ("오른쪽으로 붙어 구급차를 보냅니다.", "가운데 머물면 구급차가 추월할 공간이 없어요."),
     ["SRC-LAW-29"], critical=True)

scen("hw-merge-gap", "fam-merge-gap", "hazard", "고속도로 합류, 간격이 있어요",
     "가속차로 끝 무렵, 본선 차들 사이에 충분한 간격",
     road("highway_merge", ego=dict(intent="merge", position="accel_lane", speedKmh=80, turnSignal="none"), nearIntersection=False,
          vehicles=[car("m1", "mainline", "through", "gap_available")]),
     ["highway_merge"], "change_lane_with_signal", ["keep_lane", "speed_through", "horn_and_go"],
     "본선 차의 통행을 방해하지 않을 간격이 있으면 방향지시등을 켜고 속도를 맞춰 합류해요.",
     ("본선 차를 방해하지 않을 간격이 있어서",
      [("합류는 무조건 본선이 빌 때까지 멈춰서 기다려야 해서", "가속차로에서 멈추면 오히려 합류가 위험해져요."),
       ("합류하는 차가 우선이라서", "본선 차의 통행을 방해하지 않아야 해요 (제65조, 조문 대조 필요).")],
      "고속도로에 들어갈 때는 본선 차의 통행을 방해하지 않는다. 방향지시등으로 먼저 알린다."),
     "본선 차들 사이 간격을 보세요.",
     ("방향지시등을 켜고 간격에 맞춰 합류합니다.", "간격 확인 없이 들어가면 본선 차가 급제동해요."),
     ["SRC-LAW-65", "SRC-LAW-38"], action_text={"change_lane_with_signal": "방향지시등을 켜고 본선 차와 속도를 맞춰 간격으로 합류한다", "keep_lane": "합류하지 않고 가속차로에 계속 머문다"})

scen("hw-merge-no-gap", "fam-merge-no-gap", "hazard", "고속도로 합류, 바로 옆에 차",
     "가속차로, 본선 바로 옆 차로에 차가 나란히 달림",
     road("highway_merge", ego=dict(intent="merge", position="accel_lane", speedKmh=80, turnSignal="left"), nearIntersection=False,
          vehicles=[car("m1", "mainline", "through", "adjacent_lane", "truck")]),
     ["highway_merge"], "keep_lane", ["change_lane_with_signal", "speed_through", "horn_and_go"],
     "바로 옆에 본선 차가 있으면 지금 합류하면 그 차의 통행을 방해해요. 가속차로에서 속도를 조절하며 간격을 기다려요.",
     ("본선 바로 옆 차로에 차가 있어 방해가 되어서",
      [("방향지시등을 켰으니 들어가도 되어서", "방향지시등은 알림일 뿐, 옆 차를 밀어낼 권리가 아니에요."),
       ("경적을 울리면 본선 차가 비켜 줘서", "경적으로 합류 공간을 만들 수 없어요.")],
      "앞 장면과 '옆 차로의 차' 조건 하나만 달라요."),
     "내 차 바로 왼쪽을 보세요.",
     ("옆 차를 보내고 뒤쪽 간격으로 합류합니다.", "그대로 들어가면 옆 트럭과 부딪혀요."),
     ["SRC-LAW-65", "SRC-LAW-19"], action_text={"change_lane_with_signal": "방향지시등을 켰으니 지금 바로 합류한다", "keep_lane": "가속차로에서 속도를 조절하며 간격을 기다린다"})

PACK = dict(
    id="kr-dev-example", version="dev-example-v1", jurisdiction="KR", effectiveFrom="2026-12-03", status="dev_example",
    label="개발용 예시 · 법규 검수 필요",
    concepts=[dict(id=i, title=t, domain=d, criticalSafety=c, summary=s) for i, t, d, c, s in CONCEPTS],
    sources=SOURCES,
    zones=[dict(id=i, order=o, title=t, minutes=m, window=w, summary=s, decisionBudget=b, status=st) for i, o, t, m, w, s, b, st in ZONES],
    scenarios=S,
    blueprint={
        "id": "kr-car-official-profile-pending", "jurisdiction": "KR", "licenseTypes": ["KR_CLASS_1_ORDINARY", "KR_CLASS_2_ORDINARY"],
        "questionCount": 40, "durationSeconds": 2400, "passScore": {"KR_CLASS_1_ORDINARY": 70, "KR_CLASS_2_ORDINARY": 60},
        "blueprintStatus": "pending_verification", "groups": [], "scoringPolicy": None, "verificationEvidence": ["SRC-KOROAD-EXAM: 40문제·40분·합격기준만 확인, 유형별 배점 미확인"],
    },
)

OUT.write_text(json.dumps(PACK, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(f"wrote {OUT} with {len(S)} scenarios")
