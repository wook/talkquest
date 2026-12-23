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

LAW_URL = "https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&efYd=20261203&lsiSeq=286419"
RULE_URL = "https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&chrClsCd=010202&efYd=20261203&lsiSeq=292555"
BANK_URL = "https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardKor.do?bbscttSn=1955"


def law(id, title, evidence, url=LAW_URL, effective="2026-12-03"):
    return dict(id=id, title=title, url=url, publisher="법제처 국가법령정보센터", retrievedAt=CHECKED, effectiveFrom=effective, rightsStatus="fact_reference_only", verification="fetched_and_checked", evidence=evidence)


SOURCES += [
    law("SRC-LAW-50", "도로교통법 제50조 ① 좌석안전띠 (운전자와 모든 좌석의 동승자, 영유아는 유아보호용 장구)", "조문 본문 (법률 제21728호, 시행 2026. 12. 3.)"),
    law("SRC-LAW-49", "도로교통법 제49조 ① 모든 운전자의 준수사항 (2호 어린이 등 일시정지, 7호 문 열기 전 안전 확인, 10호 휴대용 전화, 11호·11의2 영상표시장치)", "조문 본문"),
    law("SRC-RULE-19", "도로교통법 시행규칙 제19조 자동차등과 노면전차의 속도 (①도로별 최고속도, ②비·안개·눈 감속 기준)", "조문 본문 (행정안전부령 제658호, 시행 2026. 12. 3.)", url=RULE_URL),
    law("SRC-RULE-40", "도로교통법 시행규칙 제40조 고장자동차의 표지 (안전삼각대, 밤에는 사방 500미터에서 식별할 수 있는 적색 섬광신호 등)", "조문 본문", url=RULE_URL),
    law("SRC-RULE-63", "도로교통법 시행규칙 제63조 필기시험의 출제비율 (병합 시 법령 95%, 점검 요령 5%)", "조문 본문", url=RULE_URL),
    law("SRC-LAW-32", "도로교통법 제32조 정차 및 주차의 금지", "조문 본문"),
    law("SRC-LAW-33", "도로교통법 제33조 주차금지의 장소", "조문 본문"),
    law("SRC-LAW-44", "도로교통법 제44조 술에 취한 상태에서의 운전 금지 (④ 혈중알코올농도 0.03퍼센트 이상)", "조문 본문"),
    law("SRC-LAW-45", "도로교통법 제45조 과로한 때 등의 운전 금지", "조문 본문"),
    law("SRC-LAW-54", "도로교통법 제54조 사고발생 시의 조치", "조문 본문"),
    law("SRC-LAW-60-62", "도로교통법 제60조 갓길 통행금지 · 제62조 횡단 등의 금지 · 제64조 고속도로등에서의 정차 및 주차의 금지", "조문 본문"),
    law("SRC-LAW-66-67", "도로교통법 제66조 고장 등의 조치 · 제67조 ② 고장자동차의 표지 비치·설치", "조문 본문"),
    law("SRC-LAW-80", "도로교통법 제80조 운전면허 (② 제1종·제2종·연습운전면허의 구분)", "조문 본문"),
    dict(id="SRC-BANK-SIGN-227", title="공식 문제은행 899번 (규제표지 227 일시정지표지: '정지 STOP' 팔각형)", url=BANK_URL, publisher="한국도로교통공단", retrievedAt=CHECKED, effectiveFrom="2026-11-30", rightsStatus="fact_reference_only", verification="fetched_and_checked", evidence="문항 899의 표지 그림과 해설(시행규칙 별표6 규제표지 227). 그림은 옮기지 않고 모양만 사실 확인에 사용"),
    dict(id="SRC-BANK-CARE", title="공식 문제은행 자동차 관리·점검 문항 해설 (예: 43번 냉각수 점검)", url=BANK_URL, publisher="한국도로교통공단", retrievedAt=CHECKED, effectiveFrom="2026-11-30", rightsStatus="public_download_unverified_commercial", verification="fetched_and_checked", evidence="공식 문제은행 해설 원문"),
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
    ("basic_signal_colors", "신호의 기본: 녹색과 적색", "신호", True, "녹색 등화는 직진·우회전할 수 있고, 적색 등화는 정지선·횡단보도·교차로 직전에서 정지한다."),
    ("seatbelt_all_seats", "모든 좌석 안전띠", "운전자 의무", True, "운전자는 안전띠를 매고, 모든 좌석의 동승자에게도 매도록 한다. 영유아는 유아보호용 장구를 장착한 뒤 안전띠를 맨다."),
    ("door_opening", "문 열기 전 안전 확인", "운전자 의무", False, "운전자는 안전을 확인하지 않고 차의 문을 열거나 내려서는 안 된다."),
    ("safe_distance", "안전거리", "속도와 제동", True, "앞차가 갑자기 정지해도 충돌을 피할 수 있는 거리를 확보한다. 위험방지 등 부득이한 경우가 아니면 급제동하지 않는다."),
    ("weather_speed", "비 오는 날 감속", "악조건", True, "비가 내려 노면이 젖어 있으면 최고속도의 100분의 20을 줄인 속도로 운행한다."),
    ("speed_limit", "제한속도", "속도와 제동", False, "제한속도 표지와 도로별 최고속도를 넘지 않는다."),
    ("stop_sign", "일시정지 표지", "차로와 표지", True, "일시정지 표지가 있는 교차로에서는 일시정지하고, 다른 차의 진행을 방해하지 않는다."),
]

ZONES = [
    ("start", 1, "출발과 진단", 5, "0-5분", "면허 선택, 기본 조작 튜토리얼, 6문항 오개념 진단", 6, "playable"),
    ("prep", 2, "운전 준비 마을", 10, "5-15분", "좌석·안전띠·문 열기, 제동과 안전거리, 비 오는 날 감속, 일시정지 표지", 6, "playable"),
    ("signal", 3, "신호 거리", 15, "15-30분", "적색·황색·점멸, 우회전, 보행자 신호, 경찰 수신호", 10, "playable"),
    ("intersection", 4, "교차로 마을", 15, "30-45분", "신호 없는 교차로 양보, 좌회전, 회전교차로", 8, "playable"),
    ("local", 5, "생활 도로", 10, "45-55분", "보호구역 횡단보도, 차로 변경", 6, "playable"),
    ("hazard", 6, "위험 예측 코스", 15, "55-70분", "긴급자동차, 고속도로 합류 · 이론 도감(악조건·사고·음주·면허)", 6, "playable"),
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
    "fasten_seatbelts": "출발하지 않고, 모든 좌석이 안전띠를 매게 한 뒤 출발한다",
    "slow_down": "속도를 줄인다",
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
    if template == "pre_drive":
        base["ego"] = dict(approach="S", intent="straight", position="mid_road", speedKmh=0, turnSignal="none")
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
      [("신호기가 녹색이면 신호기를 따라야 해서", "둘이 다르면 경찰공무원등의 지시를 따라요 (제5조 ②)."),
       ("경찰 수신호는 참고용이라서", "수신호도 따라야 하는 지시예요.")],
      "도로교통법 제5조 ②: 교통안전시설의 신호·지시와 경찰공무원등의 신호·지시가 서로 다른 경우에는 경찰공무원등의 신호 또는 지시에 따라야 한다."),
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
      "도로교통법 제14조 ⑤: 안전표지가 설치되어 특별히 진로 변경이 금지된 곳에서는 진로를 변경하여서는 아니 된다. 백색 실선은 진로변경 제한선이에요(공식 문제은행 해설, 시행규칙 별표6)."),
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
       ("합류하는 차가 우선이라서", "본선 차의 통행을 방해하지 않아야 해요 (제65조 ①).")],
      "도로교통법 제65조 ①: 고속도로에 들어가려고 하는 경우 그 고속도로를 통행하고 있는 다른 자동차의 통행을 방해하여서는 아니 된다. 제38조 ①: 진로를 바꿀 때는 신호를 한다."),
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

# ---------------- 출발과 진단 (튜토리얼 장면) ----------------
scen("tut-green-go", "fam-tut-green", "start", "튜토리얼: 녹색 신호에서 직진",
     "기본 조작 연습: 조건을 읽고, 행동과 이유를 고르고, 제출하기",
     road("signal_intersection", ego=dict(speedKmh=30), signals=dict(vehicle="green"), exitClear=True),
     ["basic_signal_colors"], "proceed", ["stop_and_wait", "speed_through", "horn_and_go"],
     "녹색 등화에서는 직진할 수 있어요. 건너편에 멈출 공간도 있어 주의하며 지나가면 돼요.",
     ("전방 차량 신호가 녹색이고 건너편이 비어 있어서",
      [("교차로에서는 신호와 관계없이 항상 멈춰야 해서", "녹색 신호 교차로에서는 멈춤 의무가 없어요."),
       ("빨리 지나가야 신호가 바뀌기 전에 건너서", "속도를 높이는 것은 이유가 될 수 없어요.")],
      "시행규칙 별표2 녹색의 등화 1: 차마는 직진 또는 우회전할 수 있다."),
     "신호등 색과 건너편 공간을 보세요.",
     ("교차로를 지나갑니다.", "괜히 멈추면 뒤차와 부딪힐 위험이 생겨요."),
     ["SRC-RULE-T2"], action_text={"proceed": "주의하며 직진한다"})

scen("tut-red-stop", "fam-tut-red", "start", "튜토리얼: 빨간불에서 직진하려면",
     "기본 조작 연습: 같은 교차로에서 신호 색 하나만 바뀌었어요",
     road("signal_intersection", ego=dict(speedKmh=30), signals=dict(vehicle="red")),
     ["basic_signal_colors"], "stop_and_wait", ["proceed", "speed_through", "horn_and_go"],
     "적색 등화에서는 정지선 직전에 정지하고 기다려요. 직진은 녹색이 켜진 뒤예요.",
     ("전방 차량 신호가 적색이라서",
      [("다른 차가 안 보이면 지나가도 되어서", "적색 등화의 정지 의무는 다른 차 유무와 관계없어요."),
       ("천천히 가면 괜찮아서", "속도와 관계없이 정지선 직전에서 정지해요.")],
      "시행규칙 별표2 적색의 등화 1: 차마는 정지선, 횡단보도 및 교차로의 직전에서 정지해야 한다."),
     "신호등 색을 확인하세요. 앞 장면과 무엇이 달라졌나요?",
     ("정지선 앞에서 멈춥니다.", "그대로 들어가면 신호에 따라 오는 옆 방향 차와 만나요."),
     ["SRC-RULE-T2"], critical=True, action_text={"proceed": "주의하며 직진한다"})

# ---------------- 운전 준비 마을 ----------------
PRE_TEXT = {
    "proceed_slowly": "좌우와 뒤를 살피고 천천히 출발한다",
    "proceed": "뒷좌석은 각자 알아서 하도록 두고 바로 출발한다",
    "horn_and_go": "경적을 울려 출발을 알리고 출발한다",
    "stop_and_wait": "출발하지 않고 계속 기다린다",
}


def occ(seat, belted=True, kind="adult", child_seat=None):
    d = dict(seat=seat, kind=kind, belted=belted)
    if child_seat is not None:
        d["childSeat"] = child_seat
    return d


scen("pre-belt-rear", "fam-pre-belt-rear", "prep", "뒷좌석 친구가 안전띠를 안 맸어요",
     "출발 직전, 뒷좌석 동승자 한 명이 안전띠를 매지 않았을 때",
     road("pre_drive", cabin=dict(purpose="depart", occupants=[occ("driver"), occ("front"), occ("rear_left", belted=False)])),
     ["seatbelt_all_seats"], "fasten_seatbelts", ["proceed", "proceed_slowly", "horn_and_go"],
     "운전자는 자신뿐 아니라 모든 좌석의 동승자에게도 안전띠를 매도록 해야 해요. 뒷좌석도 예외가 아니에요.",
     ("운전자는 모든 좌석의 동승자에게 안전띠를 매도록 해야 해서",
      [("안전띠는 앞좌석만 매면 되어서", "도로교통법 제50조 ①은 '모든 좌석의 동승자'라고 정해요."),
       ("천천히 달리면 안전띠가 필요 없어서", "속도와 관계없이 안전띠를 매요.")],
      "도로교통법 제50조 ①: 운전자는 좌석안전띠를 매어야 하며, 모든 좌석의 동승자에게도 좌석안전띠를 매도록 하여야 한다."),
     "뒷좌석 표시를 보세요.",
     ("모두 안전띠를 맨 뒤 출발합니다.", "급정거하면 뒷좌석 사람이 앞으로 튕겨 나갈 수 있어요."),
     ["SRC-LAW-50"], misconception="mc-rear-belt-optional", critical=True,
     action_text={**PRE_TEXT})

scen("pre-infant", "fam-pre-infant", "prep", "아기가 안전띠만 매고 있어요",
     "뒷좌석에 영유아가 유아보호용 장구 없이 어른용 안전띠만 맨 상태",
     road("pre_drive", cabin=dict(purpose="depart", occupants=[occ("driver"), occ("rear_right", kind="infant", belted=True, child_seat=False)])),
     ["seatbelt_all_seats"], "fasten_seatbelts", ["proceed_slowly", "proceed", "horn_and_go"],
     "영유아는 유아보호용 장구를 장착한 뒤 안전띠를 매야 해요. 어른용 안전띠만으로는 이 조건을 채우지 못해요.",
     ("영유아는 유아보호용 장구를 장착한 뒤 안전띠를 매야 해서",
      [("안전띠를 맸으니 충분해서", "영유아의 안전띠는 '유아보호용 장구를 장착한 후의 좌석안전띠'예요."),
       ("어른이 안고 타면 더 안전해서", "안고 타는 것은 안전띠 착용이 아니에요.")],
      "도로교통법 제50조 ①: 영유아인 경우에는 유아보호용 장구를 장착한 후의 좌석안전띠."),
     "뒷좌석 아기 자리에 무엇이 있는지 보세요.",
     ("유아보호용 장구를 장착하고 출발합니다.", "어른용 안전띠는 아기 몸에 맞지 않아 충격을 막기 어려워요."),
     ["SRC-LAW-50"], critical=True,
     action_text={**PRE_TEXT, "fasten_seatbelts": "출발하지 않고, 유아보호용 장구를 장착한 뒤 안전띠를 매고 출발한다", "proceed": "안전띠를 맸으니 그대로 출발한다"})

scen("pre-all-belted", "fam-pre-all-belted", "prep", "모두 안전띠를 맸어요",
     "출발 직전, 운전석·조수석·뒷좌석 모두 안전띠를 맨 상태",
     road("pre_drive", cabin=dict(purpose="depart", occupants=[occ("driver"), occ("front"), occ("rear_left")])),
     ["seatbelt_all_seats"], "proceed_slowly", ["stop_and_wait", "speed_through", "horn_and_go"],
     "모든 좌석이 안전띠를 맸으니 출발할 수 있어요. 출발할 때는 주변을 살피며 천천히 움직여요.",
     ("모든 좌석이 안전띠를 맸기 때문에",
      [("한 번 더 기다려야 안전해서", "조건을 모두 갖췄는데 계속 서 있으면 안전해 보여도 판단을 익힌 것은 아니에요."),
       ("빨리 출발할수록 좋아서", "급하게 출발하는 것은 이유가 될 수 없어요.")],
      "앞 장면들과 '안전띠를 안 맨 좌석' 조건만 달라요 (제50조 ①)."),
     "모든 좌석 표시를 확인하세요.",
     ("천천히 출발합니다.", "급출발하면 주변 보행자·차에 대응하기 어려워요."),
     ["SRC-LAW-50"],
     action_text={**PRE_TEXT, "speed_through": "속도를 빠르게 올려 출발한다"})

scen("door-bike", "fam-door-bike", "prep", "문을 열려는데 뒤에서 자전거가",
     "도로 가장자리에 정차 후 내리려는데, 뒤에서 자전거가 다가옴",
     road("pre_drive", cabin=dict(purpose="exit", occupants=[occ("driver")]), vehicles=[car("b1", "behind", "straight", "approaching", "bike")]),
     ["door_opening"], "stop_and_wait", ["proceed", "proceed_slowly", "horn_and_go"],
     "안전을 확인하지 않고 문을 열면 안 돼요. 뒤에서 자전거가 오고 있으니 지나간 뒤에 문을 열어요.",
     ("뒤에서 자전거가 다가오고 있어서",
      [("내 차는 이미 멈췄으니 문을 열어도 되어서", "정차와 문 열기는 별개예요. 문 열기 전 안전 확인이 필요해요 (제49조 ① 7호)."),
       ("자전거가 알아서 피해 가서", "갑자기 열린 문은 자전거가 피하기 어려워요.")],
      "도로교통법 제49조 ① 7호: 운전자는 안전을 확인하지 아니하고 차의 문을 열거나 내려서는 아니 된다."),
     "뒤쪽 차로 가장자리를 보세요.",
     ("자전거가 지나간 뒤 문을 엽니다.", "문을 열면 다가오던 자전거가 문에 부딪혀요."),
     ["SRC-LAW-49"], misconception="mc-door-stopped-safe", critical=True,
     action_text={"stop_and_wait": "문을 열지 않고 자전거가 지나가길 기다린다", "proceed": "차가 멈췄으니 바로 문을 연다", "proceed_slowly": "문을 조금만 열고 천천히 내린다", "horn_and_go": "경적을 울려 알리고 문을 연다"})

scen("door-clear", "fam-door-clear", "prep", "문을 열려는데 뒤가 비었어요",
     "도로 가장자리에 정차 후 내리려 함, 뒤에서 오는 차·자전거 없음",
     road("pre_drive", cabin=dict(purpose="exit", occupants=[occ("driver")])),
     ["door_opening"], "proceed", ["stop_and_wait", "speed_through", "horn_and_go"],
     "뒤를 확인했고 다가오는 차나 자전거가 없어요. 안전을 확인했으니 문을 열고 내릴 수 있어요.",
     ("뒤를 확인했고 다가오는 차·자전거가 없어서",
      [("문은 언제나 열면 안 되어서", "안전을 확인한 뒤에는 내릴 수 있어요."),
       ("빨리 열고 내리면 위험이 줄어서", "급하게 여는 것은 안전 확인이 아니에요.")],
      "앞 장면과 '뒤에서 오는 자전거' 조건 하나만 달라요."),
     "뒤쪽을 확인하세요.",
     ("뒤를 확인하고 문을 엽니다.", "확인 없이 확 열면 갑자기 나타난 차와 부딪힐 수 있어요."),
     ["SRC-LAW-49"],
     action_text={"proceed": "뒤를 확인한 뒤 문을 열고 내린다", "stop_and_wait": "계속 문을 열지 않고 기다린다", "speed_through": "문을 확 열고 재빨리 내린다", "horn_and_go": "경적을 울려 알리고 문을 연다"})

DIST_TEXT = {"slow_down": "속도를 줄여 앞차와의 거리를 넓힌다", "proceed": "지금 속도 그대로 따라간다", "speed_through": "속도를 높여 앞차를 바짝 따라간다", "horn_and_go": "경적을 울려 앞차를 재촉한다"}
scen("dist-close", "fam-dist-close", "prep", "앞차에 너무 가까워요",
     "같은 차로 앞차와의 간격이 매우 좁은 상태로 달리는 중",
     road("straight_road", ego=dict(position="mid_road", speedKmh=50), nearIntersection=False, vehicles=[car("lead", "ahead", "straight", "close_ahead")]),
     ["safe_distance"], "slow_down", ["proceed", "speed_through", "horn_and_go"],
     "앞차가 갑자기 정지해도 충돌을 피할 수 있는 거리를 확보해야 해요. 지금은 너무 가까우니 속도를 줄여 간격을 넓혀요.",
     ("앞차가 갑자기 멈추면 피할 수 있는 거리가 부족해서",
      [("앞차와 같은 속도로 달리면 안전해서", "앞차가 갑자기 멈추면 반응하는 동안에도 차가 앞으로 가요."),
       ("경적을 울리면 앞차가 비켜 줘서", "경적은 거리를 만들어 주지 않아요.")],
      "도로교통법 제19조 ①: 앞차가 갑자기 정지하게 되는 경우 그 앞차와의 충돌을 피할 수 있는 필요한 거리를 확보하여야 한다."),
     "내 차와 앞차 사이 간격을 보세요.",
     ("속도를 줄여 간격을 넓힙니다.", "그대로 가면 앞차가 급정거할 때 뒤를 들이받아요."),
     ["SRC-LAW-19"], misconception="mc-same-speed-safe", critical=True, action_text=DIST_TEXT)

scen("dist-far", "fam-dist-far", "prep", "앞차와 간격이 넉넉해요",
     "같은 차로 앞차와 충분한 간격, 제한속도 표지 없음",
     road("straight_road", ego=dict(position="mid_road", speedKmh=50), nearIntersection=False, vehicles=[car("lead", "ahead", "straight", "far_ahead")]),
     ["safe_distance"], "proceed", ["slow_down", "speed_through", "horn_and_go"],
     "앞차와 간격이 충분해요. 이유 없이 급제동하면 오히려 뒤차에 위험해요. 간격을 유지하며 진행해요.",
     ("앞차와의 거리가 충분히 확보되어 있어서",
      [("앞차가 보이면 무조건 급제동해야 해서", "위험방지 등 부득이한 경우가 아니면 급제동하지 않아요 (제19조 ④)."),
       ("간격이 있으니 더 빨리 따라붙어도 되어서", "간격을 줄이는 건 이유가 될 수 없어요.")],
      "앞 장면과 '앞차와의 간격' 하나만 달라요. 제19조 ④: 위험방지를 위한 경우와 그 밖의 부득이한 경우가 아니면 급제동을 하여서는 아니 된다."),
     "앞차까지의 간격을 보세요.",
     ("간격을 유지하며 지나갑니다.", "괜히 급제동하면 뒤차가 내 차를 들이받을 수 있어요."),
     ["SRC-LAW-19"],
     action_text={"proceed": "지금 간격을 유지하며 진행한다", "slow_down": "이유 없이 급제동해서 속도를 크게 줄인다", "speed_through": "간격이 있으니 속도를 높여 앞차에 붙는다", "horn_and_go": "경적을 울려 앞차를 재촉한다"})

scen("rain-speed", "fam-rain-speed", "prep", "비 오는 날, 제한속도 그대로",
     "비가 내려 노면이 젖음, 최고속도 80km/h 표지, 지금 80km/h",
     road("straight_road", ego=dict(position="mid_road", speedKmh=80), nearIntersection=False, signs=[dict(kind="speed_limit", value=80)], conditions=dict(weather="rain", time="day")),
     ["weather_speed", "speed_limit"], "slow_down", ["proceed", "speed_through", "horn_and_go"],
     "비가 내려 노면이 젖어 있으면 최고속도의 100분의 20을 줄인 속도로 운행해야 해요. 80km/h 도로라면 64km/h 이하예요.",
     ("비에 젖은 노면이라 최고속도의 20%를 줄여야 해서",
      [("제한속도 80km/h를 넘지 않았으니 괜찮아서", "거친 날씨에는 표지의 최고속도에서 더 줄여야 해요 (시행규칙 제19조 ②)."),
       ("비 오는 날은 기분에 따라 줄이면 되어서", "줄이는 비율이 법령에 정해져 있어요.")],
      "도로교통법 시행규칙 제19조 ② 1호 가목: 비가 내려 노면이 젖어있는 경우 최고속도의 100분의 20을 줄인 속도로 운행."),
     "날씨와 제한속도 표지를 함께 보세요.",
     ("64km/h 이하로 속도를 줄입니다.", "젖은 노면에서 그대로 달리면 제동거리가 길어져 멈추기 어려워요."),
     ["SRC-RULE-19"], misconception="mc-rain-sign-only", critical=True,
     action_text={"slow_down": "최고속도의 20%를 줄인 64km/h 이하로 속도를 줄인다", "proceed": "제한속도를 넘지 않았으니 80km/h 그대로 달린다", "speed_through": "빨리 빗길을 벗어나려고 속도를 높인다", "horn_and_go": "경적을 울리며 그대로 달린다"})

scen("rain-ok", "fam-rain-ok", "prep", "비 오는 날, 이미 줄인 속도",
     "비가 내려 노면이 젖음, 최고속도 80km/h 표지, 지금 60km/h",
     road("straight_road", ego=dict(position="mid_road", speedKmh=60), nearIntersection=False, signs=[dict(kind="speed_limit", value=80)], conditions=dict(weather="rain", time="day")),
     ["weather_speed"], "proceed", ["stop_and_wait", "speed_through", "horn_and_go"],
     "80km/h 도로에서 비가 오면 64km/h 이하로 달려야 해요. 지금 60km/h라 이 기준 안이에요. 앞을 살피며 진행해요.",
     ("젖은 노면 기준(64km/h) 안의 속도라서",
      [("비가 오면 도로에서 멈춰 기다려야 해서", "도로 한가운데 멈추면 오히려 위험해요."),
       ("비가 와도 제한속도까지는 올려도 되어서", "젖은 노면에서는 80km/h가 아니라 64km/h가 상한이에요.")],
      "앞 장면과 '내 차 속도' 하나만 달라요 (시행규칙 제19조 ② 1호 가목)."),
     "내 속도와, 비 오는 날 줄여야 하는 기준을 비교하세요.",
     ("지금 속도로 조심해서 진행합니다.", "속도를 높이면 젖은 노면에서 멈추기 어려워요."),
     ["SRC-RULE-19"],
     action_text={"proceed": "앞을 살피며 지금 속도로 진행한다", "stop_and_wait": "비가 그칠 때까지 도로에 멈춰 기다린다", "speed_through": "제한속도 80km/h까지 속도를 높인다", "horn_and_go": "경적을 울리며 진행한다"})

scen("limit-over", "fam-limit-over", "prep", "제한속도 표지보다 빨라요",
     "맑은 날, 제한속도 50km/h 표지, 지금 60km/h",
     road("straight_road", ego=dict(position="mid_road", speedKmh=60), nearIntersection=False, signs=[dict(kind="speed_limit", value=50)]),
     ["speed_limit"], "slow_down", ["proceed", "speed_through", "horn_and_go"],
     "제한속도 표지가 50km/h인데 지금 60km/h예요. 표지의 속도 이하로 줄여요.",
     ("제한속도 표지보다 빠르게 달리고 있어서",
      [("다른 차도 비슷하게 달려서", "다른 차의 속도는 이유가 될 수 없어요."),
       ("10km/h 정도는 넘어도 되어서", "표지의 최고속도를 넘지 않아요.")],
      "제한속도는 표지와 도로별 최고속도(시행규칙 제19조 ①)를 따라요. 앞 비 오는 날 장면과 함께 '최고속도' 개념을 익혀요."),
     "표지의 숫자와 내 속도를 비교하세요.",
     ("50km/h 이하로 줄입니다.", "빠르면 갑자기 나오는 보행자·차에 대응하기 어려워요."),
     ["SRC-RULE-19"],
     action_text={"slow_down": "제한속도 50km/h 이하로 속도를 줄인다", "proceed": "흐름에 맞춰 60km/h 그대로 달린다", "speed_through": "앞이 비었으니 속도를 더 높인다", "horn_and_go": "경적을 울리며 그대로 달린다"})

STOP_S = ["SRC-LAW-25", "SRC-LAW-31", "SRC-BANK-SIGN-227"]
scen("stop-sign-moving", "fam-stop-sign-moving", "prep", "일시정지 표지가 있는 교차로",
     "신호 없는 교차로, 내 쪽에 일시정지 표지, 아직 멈추지 않음",
     road("unsignal_intersection", ego=dict(position="approaching", speedKmh=20), signs=[dict(kind="stop")]),
     ["stop_sign"], "stop_then_proceed", ["proceed_slowly", "speed_through", "horn_and_go"],
     "일시정지 표지가 있는 곳에서는 바퀴를 완전히 멈춘 뒤, 다른 차의 진행을 방해하지 않을 때 진행해요.",
     ("일시정지 표지가 있는 교차로라서",
      [("다른 차가 안 보이면 속도만 줄이면 되어서", "일시정지 표지에서는 다른 차가 없어도 멈춰요 (제31조 ② 2호)."),
       ("표지는 참고용이라서", "안전표지로 지정한 곳은 일시정지 의무가 있어요.")],
      "도로교통법 제31조 ② 2호: 시·도경찰청장이 안전표지로 지정한 곳에서는 일시정지. 제25조 ⑥: 일시정지나 양보를 표시하는 안전표지가 있는 교차로에서는 다른 차의 진행을 방해하지 않도록 일시정지하거나 양보."),
     "내 쪽 표지(빨간 팔각형)를 보세요.",
     ("교차로 앞에서 완전히 멈춘 뒤 좌우를 보고 진행합니다.", "멈추지 않고 들어가면 옆 도로 차와 만나요."),
     STOP_S, misconception="mc-stop-sign-slow", critical=True,
     action_text={"proceed_slowly": "다른 차가 안 보이니 속도만 줄이고 지나간다"})

scen("stop-sign-stopped", "fam-stop-sign-stopped", "prep", "멈춘 뒤, 좌우가 비어 있어요",
     "일시정지 표지 앞에서 이미 멈췄고, 교차로에 다른 차·보행자 없음",
     road("unsignal_intersection", ego=dict(position="stopped_at_line", speedKmh=0), signs=[dict(kind="stop")]),
     ["stop_sign"], "proceed_slowly", ["stop_and_wait", "speed_through", "horn_and_go"],
     "이미 일시정지했고 다른 차의 진행을 방해할 일이 없어요. 교통정리가 없는 교차로이니 서행하며 진행해요.",
     ("이미 멈췄고 방해할 다른 차가 없어서",
      [("일시정지 표지가 있으면 계속 서 있어야 해서", "일시정지는 '멈춘 뒤 확인'이에요. 계속 서 있으라는 뜻이 아니에요."),
       ("멈췄으니 이제 빨리 가도 되어서", "교통정리가 없는 교차로에서는 서행해요 (제31조 ① 1호).")],
      "앞 장면과 '이미 멈췄는지' 하나만 달라요. 제31조 ① 1호: 교통정리를 하고 있지 아니하는 교차로에서는 서행."),
     "내 차가 이미 멈췄는지, 좌우에 차가 있는지 보세요.",
     ("서행하며 교차로를 지나갑니다.", "빠르게 나가면 가려진 곳에서 나오는 차를 피하기 어려워요."),
     STOP_S,
     action_text={"stop_and_wait": "좌우가 비었어도 계속 멈춰 있는다"})

scen("stop-sign-cross", "fam-stop-sign-cross", "prep", "멈췄는데 오른쪽에서 차가 와요",
     "일시정지 표지 앞에서 멈췄고, 오른쪽 도로에서 차가 다가옴",
     road("unsignal_intersection", ego=dict(position="stopped_at_line", speedKmh=0), signs=[dict(kind="stop")], vehicles=[car("v1", "right", "straight", "approaching")]),
     ["stop_sign", "unsignal_priority"], "yield_then_proceed", ["proceed_slowly", "speed_through", "horn_and_go"],
     "일시정지 표지가 있는 교차로에서는 다른 차의 진행을 방해하지 않아야 해요. 오른쪽 차가 지나간 뒤 진행해요.",
     ("다른 차의 진행을 방해하지 않아야 해서",
      [("이미 한 번 멈췄으니 내가 먼저 가도 되어서", "멈춘 뒤에도 다른 차의 진행을 방해하면 안 돼요 (제25조 ⑥)."),
       ("경적을 울리면 상대가 기다려 줘서", "경적은 우선권을 만들지 않아요.")],
      "도로교통법 제25조 ⑥: 일시정지나 양보를 표시하는 안전표지가 설치된 교차로에서는 다른 차의 진행을 방해하지 아니하도록 일시정지하거나 양보."),
     "오른쪽 도로에서 오는 차를 보세요.",
     ("오른쪽 차를 먼저 보낸 뒤 진행합니다.", "먼저 나가면 오른쪽 차의 앞을 막아요."),
     STOP_S, critical=True,
     action_text={"proceed_slowly": "이미 멈췄으니 서행하며 먼저 나간다"})

# ---------------- 법령 대조 기록 (AI 1차 대조 · 전문가 검수 필요) ----------------
# 2026-12-23: 국가법령정보센터 도로교통법(법률 제21728호, 시행 2026.12.3.) 전문, 시행규칙(행정안전부령 제658호, 시행 2026.12.3.) 전문,
# 시행규칙 별표2 원문 파일, 서울시 자치경찰위원회 카드뉴스, 공식 문제은행 해설을 web_fetch 로 열어 장면별 조건·정답과 대조했다.
# 사람 법규 전문가의 검수는 아니다. 대조할 수 없는 장면은 withdrawn(자료 점검 중)으로 숨긴다.
SOURCES_FIX = {
    "SRC-LAW-5": law("SRC-LAW-5", "도로교통법 제5조 ② 신호와 경찰공무원등의 신호·지시가 다르면 경찰공무원등의 신호·지시에 따름", "조문 본문 (법률 제21728호, 시행 2026. 12. 3.)"),
    "SRC-LAW-12": law("SRC-LAW-12", "도로교통법 제12조 ① 어린이 보호구역 (통행속도 시속 30킬로미터 이내 제한)", "조문 본문"),
    "SRC-LAW-14": law("SRC-LAW-14", "도로교통법 제14조 ⑤ 안전표지로 특별히 진로 변경이 금지된 곳", "조문 본문"),
    "SRC-LAW-19": law("SRC-LAW-19", "도로교통법 제19조 안전거리 확보 등 (① 앞차와의 거리 ② 자전거 옆 거리 ③ 진로 변경 시 장애 우려 ④ 급제동 금지)", "조문 본문"),
    "SRC-LAW-31": law("SRC-LAW-31", "도로교통법 제31조 서행 또는 일시정지할 장소 (① 1호 교통정리가 없는 교차로 서행, ② 2호 안전표지로 지정한 곳 일시정지)", "조문 본문"),
    "SRC-LAW-38": law("SRC-LAW-38", "도로교통법 제38조 ① 차의 신호 (진로를 바꾸려는 경우, 회전교차로 진입·진출 시 신호)", "조문 본문"),
    "SRC-LAW-65": law("SRC-LAW-65", "도로교통법 제65조 ① 고속도로에 들어가려는 경우 다른 자동차의 통행을 방해하지 않음", "조문 본문"),
}
SOURCES[:] = [SOURCES_FIX.get(x["id"], x) for x in SOURCES]
for x in SOURCES:
    if x["id"] in ("SRC-LAW-25", "SRC-LAW-25-2", "SRC-LAW-26", "SRC-LAW-27", "SRC-LAW-29"):
        x["evidence"] = "조문 본문 · 2026-12-23 도로교통법 전문(lsiSeq=286419, 시행 2026.12.3.)으로 다시 대조"
    if x["id"] == "SRC-RULE-T2":
        x["evidence"] = "별표2 원문 파일 (녹색·황색·적색 등화, 점멸, 화살표, 비고 3 우회전 삼색등) · 2026-12-23 다시 열어 대조"
SOURCES += [
    law("SRC-LAW-17", "도로교통법 제17조 ③ 최고속도보다 빠르게 운전하지 않음 (② 경찰청장·시·도경찰청장의 구간 속도 제한)", "조문 본문"),
    dict(id="SRC-BANK-LANE", title="공식 문제은행 217번·738번 해설 (차로변경 금지선은 실선, 시행규칙 별표6 진로변경제한선표시)", url=BANK_URL, publisher="한국도로교통공단", retrievedAt=CHECKED, effectiveFrom="2026-11-30", rightsStatus="fact_reference_only", verification="fetched_and_checked", evidence="해설 원문: '차로변경 금지선은 실선으로 표시한다'(217), '실선이 있는 쪽에서는 진로변경이 제한된다(시행규칙 별표6 진로변경제한선표시)'(738)"),
]

T2 = "SRC-RULE-T2"
Q = {
    "green": (T2, "별표2 차량신호등 녹색의 등화 1", "차마는 직진 또는 우회전할 수 있다."),
    "yellow": (T2, "별표2 황색의 등화 1", "정지선이 있거나 횡단보도가 있을 때에는 그 직전이나 교차로의 직전에 정지하여야 하며, 이미 교차로에 차마의 일부라도 진입한 경우에는 신속히 교차로 밖으로 진행하여야 한다."),
    "red1": (T2, "별표2 적색의 등화 1", "차마는 정지선, 횡단보도 및 교차로의 직전에서 정지해야 한다."),
    "red2": (T2, "별표2 적색의 등화 2", "우회전하려는 경우 정지선, 횡단보도 및 교차로의 직전에서 정지한 후 신호에 따라 진행하는 다른 차마의 교통을 방해하지 않고 우회전할 수 있다."),
    "red3": (T2, "별표2 적색의 등화 3", "차마는 우회전 삼색등이 적색의 등화인 경우 우회전할 수 없다."),
    "note3": (T2, "별표2 비고 3", "우회전하려는 차마는 우회전 삼색등이 있는 경우 다른 신호등에도 불구하고 이에 따라야 한다."),
    "garrow": (T2, "별표2 녹색화살표의 등화", "차마는 화살표시 방향으로 진행할 수 있다."),
    "fy": (T2, "별표2 황색 등화의 점멸", "차마는 다른 교통 또는 안전표지의 표시에 주의하면서 진행할 수 있다."),
    "fr": (T2, "별표2 적색 등화의 점멸", "그 직전이나 교차로의 직전에 일시정지한 후 다른 교통에 주의하면서 진행할 수 있다."),
    "seoul": ("SRC-SEOUL-RIGHT", "카드뉴스 본문", "정지 후에는, 주변에 건너(려)는 보행자가 없으면 서행하며 다른 차에 방해되지 않도록 우회전 합니다."),
    "25-1": ("SRC-LAW-25", "제25조 ①", "미리 도로의 우측 가장자리를 서행하면서 우회전하여야 한다."),
    "25-5": ("SRC-LAW-25", "제25조 ⑤", "교차로에 정지하게 되어 다른 차 또는 노면전차의 통행에 방해가 될 우려가 있는 경우에는 그 교차로에 들어가서는 아니 된다."),
    "25-6": ("SRC-LAW-25", "제25조 ⑥", "일시정지나 양보를 표시하는 안전표지가 설치되어 있는 교차로에 들어가려고 할 때에는 다른 차의 진행을 방해하지 아니하도록 일시정지하거나 양보하여야 한다."),
    "25-2-2": ("SRC-LAW-25-2", "제25조의2 ②", "회전교차로에 진입하려는 경우에는 서행하거나 일시정지하여야 하며, 이미 진행하고 있는 다른 차가 있는 때에는 그 차에 진로를 양보하여야 한다."),
    "26-1": ("SRC-LAW-26", "제26조 ①", "이미 교차로에 들어가 있는 다른 차가 있을 때에는 그 차에 진로를 양보하여야 한다."),
    "26-3": ("SRC-LAW-26", "제26조 ③", "교차로에 동시에 들어가려고 하는 차의 운전자는 우측도로의 차에 진로를 양보하여야 한다."),
    "26-4": ("SRC-LAW-26", "제26조 ④", "좌회전하려고 하는 차의 운전자는 그 교차로에서 직진하거나 우회전하려는 다른 차가 있을 때에는 그 차에 진로를 양보하여야 한다."),
    "27-1": ("SRC-LAW-27", "제27조 ①", "보행자가 횡단보도를 통행하고 있거나 통행하려고 하는 때에는 … 그 횡단보도 앞(정지선이 설치되어 있는 곳에서는 그 정지선을 말한다)에서 일시정지하여야 한다."),
    "27-2": ("SRC-LAW-27", "제27조 ②", "교통정리를 하고 있는 교차로에서 좌회전이나 우회전을 하려는 경우에는 신호기 또는 경찰공무원등의 신호나 지시에 따라 도로를 횡단하는 보행자의 통행을 방해하여서는 아니 된다."),
    "27-7": ("SRC-LAW-27", "제27조 ⑦", "어린이 보호구역 내에 설치된 횡단보도 중 신호기가 설치되지 아니한 횡단보도 앞 … 에서는 보행자의 횡단 여부와 관계없이 일시정지하여야 한다."),
    "29-4": ("SRC-LAW-29", "제29조 ④", "교차로나 그 부근에서 긴급자동차가 접근하는 경우에는 차마와 노면전차의 운전자는 교차로를 피하여 일시정지하여야 한다."),
    "29-5": ("SRC-LAW-29", "제29조 ⑤", "제4항에 따른 곳 외의 곳에서 긴급자동차가 접근한 경우에는 긴급자동차가 우선통행할 수 있도록 진로를 양보하여야 한다."),
    "5-2": ("SRC-LAW-5", "제5조 ②", "교통안전시설이 표시하는 신호 또는 지시와 … 경찰공무원등의 신호 또는 지시가 서로 다른 경우에는 경찰공무원등의 신호 또는 지시에 따라야 한다."),
    "12-1": ("SRC-LAW-12", "제12조 ①", "어린이 보호구역으로 지정하여 자동차등과 노면전차의 통행속도를 시속 30킬로미터 이내로 제한할 수 있다."),
    "14-5": ("SRC-LAW-14", "제14조 ⑤", "안전표지가 설치되어 특별히 진로 변경이 금지된 곳에서는 차마의 진로를 변경하여서는 아니 된다."),
    "lane-bank": ("SRC-BANK-LANE", "공식 문제은행 217번·738번 해설", "차로변경 금지선은 실선으로 표시한다. / 실선이 있는 쪽에서는 진로변경이 제한된다(｢도로교통법 시행규칙｣ [별표6] 진로변경제한선표시)."),
    "17-3": ("SRC-LAW-17", "제17조 ③", "제1항과 제2항에 따른 최고속도보다 빠르게 운전하거나 최저속도보다 느리게 운전하여서는 아니 된다."),
    "19-1": ("SRC-LAW-19", "제19조 ①", "앞차가 갑자기 정지하게 되는 경우 그 앞차와의 충돌을 피할 수 있는 필요한 거리를 확보하여야 한다."),
    "19-3": ("SRC-LAW-19", "제19조 ③", "그 변경하려는 방향으로 오고 있는 다른 차의 정상적인 통행에 장애를 줄 우려가 있을 때에는 진로를 변경하여서는 아니 된다."),
    "19-4": ("SRC-LAW-19", "제19조 ④", "위험방지를 위한 경우와 그 밖의 부득이한 경우가 아니면 운전하는 차를 갑자기 정지시키거나 속도를 줄이는 등의 급제동을 하여서는 아니 된다."),
    "31-1": ("SRC-LAW-31", "제31조 ① 1호", "교통정리를 하고 있지 아니하는 교차로 (서행하여야 하는 곳)"),
    "31-2": ("SRC-LAW-31", "제31조 ② 2호", "시ㆍ도경찰청장이 … 필요하다고 인정하여 안전표지로 지정한 곳 (일시정지하여야 하는 곳)"),
    "38-1": ("SRC-LAW-38", "제38조 ①", "같은 방향으로 진행하면서 진로를 바꾸려고 하는 경우와 회전교차로에 진입하거나 회전교차로에서 진출하는 경우에는 손이나 방향지시기 또는 등화로써 그 행위가 끝날 때까지 신호를 하여야 한다."),
    "49-7": ("SRC-LAW-49", "제49조 ① 7호", "운전자는 안전을 확인하지 아니하고 차 또는 노면전차의 문을 열거나 내려서는 아니 되며, 동승자가 교통의 위험을 일으키지 아니하도록 필요한 조치를 할 것"),
    "50-1": ("SRC-LAW-50", "제50조 ①", "자동차를 운전할 때에는 좌석안전띠를 매어야 하며, 모든 좌석의 동승자에게도 좌석안전띠(영유아인 경우에는 유아보호용 장구를 장착한 후의 좌석안전띠를 말한다 …)를 매도록 하여야 한다."),
    "65-1": ("SRC-LAW-65", "제65조 ①", "고속도로에 들어가려고 하는 경우에는 그 고속도로를 통행하고 있는 다른 자동차의 통행을 방해하여서는 아니 된다."),
    "r19-1": ("SRC-RULE-19", "시행규칙 제19조 ①", "자동차등 … 의 도로 통행 속도는 다음 각 호와 같다. (도로별 최고속도)"),
    "r19-2": ("SRC-RULE-19", "시행규칙 제19조 ② 1호 가목", "최고속도의 100분의 20을 줄인 속도로 운행하여야 하는 경우 가. 비가 내려 노면이 젖어있는 경우"),
    "sign227": ("SRC-BANK-SIGN-227", "공식 문제은행 899번 해설·그림", "도로교통법 시행규칙 [별표6] 규제표지 227, 일시정지표지 (그림: 빨간 팔각형 '정지 STOP')"),
}
LEGAL = {
    "sig-red-right-moving": ["red2", "seoul"],
    "sig-red-right-stopped-clear": ["red2", "seoul", "25-1"],
    "sig-red-right-ped-waiting": ["red2", "27-1"],
    "sig-right-signal-red": ["red3", "note3"],
    "sig-right-signal-green": ["note3", "garrow", "25-1"],
    "sig-green-right-ped-after": ["green", "27-2", "27-1"],
    "sig-green-right-ped-gone": ["green", "27-2", "25-1"],
    "sig-green-blocked": ["25-5"],
    "sig-green-clear": ["green", "25-5"],
    "sig-yellow-before": ["yellow"],
    "sig-yellow-inside": ["yellow"],
    "sig-flash-red": ["fr"],
    "sig-flash-yellow": ["fy"],
    "sig-officer-stop": ["5-2"],
    "sig-officer-go": ["5-2"],
    "uns-already-in": ["26-1"],
    "uns-same-time-right": ["26-3"],
    "uns-same-time-left": ["26-3", "31-1"],
    "uns-left-turn": ["26-4"],
    "rb-circulating": ["25-2-2"],
    "rb-clear": ["25-2-2"],
    "sz-crosswalk-empty": ["27-7", "12-1"],
    "road-crosswalk-empty": ["27-1"],
    "road-crosswalk-ped": ["27-1"],
    "lane-solid": ["14-5", "lane-bank"],
    "lane-dashed": ["19-3", "38-1", "lane-bank"],
    "emg-near-intersection": ["29-4"],
    "emg-road": ["29-5"],
    "hw-merge-gap": ["65-1", "38-1"],
    "hw-merge-no-gap": ["65-1", "19-3"],
    "tut-green-go": ["green"],
    "tut-red-stop": ["red1"],
    "pre-belt-rear": ["50-1"],
    "pre-infant": ["50-1"],
    "pre-all-belted": ["50-1"],
    "door-bike": ["49-7"],
    "door-clear": ["49-7"],
    "dist-close": ["19-1"],
    "dist-far": ["19-1", "19-4"],
    "rain-speed": ["r19-2"],
    "rain-ok": ["r19-2"],
    "limit-over": ["17-3", "r19-1"],
    "stop-sign-moving": ["31-2", "25-6", "sign227"],
    "stop-sign-stopped": ["31-2", "31-1"],
    "stop-sign-cross": ["25-6"],
}
EXTRA_SRC = {"lane-solid": ["SRC-BANK-LANE"], "lane-dashed": ["SRC-BANK-LANE"], "limit-over": ["SRC-LAW-17"], "dist-far": []}
for sc in S:
    keys = LEGAL.get(sc["id"])
    if not keys:
        sc["legalReview"] = dict(status="unverifiable", checkedAt=CHECKED, checkedBy="AI 1차 대조", refs=[], note="공식 원문으로 대조하지 못함")
        sc["status"] = "withdrawn"
        sc["withdrawnReason"] = "자료 점검 중"
        continue
    refs = [dict(sourceId=Q[k][0], article=Q[k][1], quote=Q[k][2]) for k in keys]
    sc["legalReview"] = dict(status="ai_first_check_done", checkedAt=CHECKED, checkedBy="AI 1차 대조", refs=refs)
    sc["review"]["factualStatus"] = "ai_first_check_needs_expert"
    for extra in EXTRA_SRC.get(sc["id"], []):
        if extra not in sc["sourceRefs"]:
            sc["sourceRefs"].append(extra)
    for r in refs:
        if r["sourceId"] not in sc["sourceRefs"]:
            sc["sourceRefs"].append(r["sourceId"])

# ---------------- 핵심 카드 / 이론 도감 (§5 표) ----------------
# points 는 출처 원문에서 옮긴 사실만 쓴다. 수치는 조문 그대로.
CARDS = [
    dict(id="card-signal-meaning", domain="기본 신호", title="신호의 뜻: 녹색·황색·적색", core=True,
         points=["녹색 등화: 직진 또는 우회전할 수 있다. 비보호좌회전 표지·표시가 있는 곳에서는 좌회전할 수 있다.",
                 "황색 등화: 정지선·횡단보도·교차로 직전에 정지한다. 이미 교차로에 차의 일부라도 진입했으면 신속히 교차로 밖으로 진행한다.",
                 "적색 등화: 정지선·횡단보도·교차로 직전에서 정지한다. 우회전하려면 그 직전에서 정지한 후 신호에 따라 진행하는 다른 차마의 교통을 방해하지 않고 우회전할 수 있다.",
                 "우회전 삼색등이 있으면 다른 신호등에도 불구하고 그 신호를 따르고, 적색이면 우회전할 수 없다."],
         sourceRefs=["SRC-RULE-T2"], bankConceptIds=["right_turn_red", "yellow_signal", "right_turn_signal"], conceptIds=["basic_signal_colors", "yellow_signal", "right_turn_red", "right_turn_signal"]),
    dict(id="card-flashing", domain="기본 신호", title="점멸 신호", core=False,
         points=["황색 등화의 점멸: 다른 교통 또는 안전표지의 표시에 주의하면서 진행할 수 있다.",
                 "적색 등화의 점멸: 정지선이나 횡단보도가 있으면 그 직전이나 교차로 직전에 일시정지한 후 다른 교통에 주의하면서 진행할 수 있다."],
         sourceRefs=["SRC-RULE-T2"], bankConceptIds=["flashing_signals"], conceptIds=["flashing_signals"]),
    dict(id="card-officer", domain="기본 신호", title="경찰공무원등의 신호·지시가 우선", core=False,
         points=["교통안전시설의 신호·지시와 교통정리를 하는 경찰공무원등의 신호·지시가 서로 다르면 경찰공무원등의 신호·지시에 따라야 한다."],
         sourceRefs=["SRC-LAW-5"], bankConceptIds=["officer_priority"], conceptIds=["officer_priority"]),
    dict(id="card-crosswalk", domain="보행자 보호", title="횡단보도 앞 일시정지", core=True,
         points=["보행자가 횡단보도를 통행하고 있거나 통행하려고 하는 때에는 횡단보도 앞(정지선이 있으면 정지선)에서 일시정지한다.",
                 "교통정리를 하는 교차로에서 좌·우회전할 때 신호·지시에 따라 횡단하는 보행자의 통행을 방해하지 않는다.",
                 "어린이 보호구역 내 신호기가 없는 횡단보도 앞에서는 보행자의 횡단 여부와 관계없이 일시정지한다."],
         sourceRefs=["SRC-LAW-27"], bankConceptIds=["ped_crosswalk", "school_zone_crosswalk"], conceptIds=["ped_crosswalk", "school_zone_crosswalk"]),
    dict(id="card-children", domain="보행자 보호", title="어린이·장애인·노인 보호", core=False,
         points=["어린이가 보호자 없이 도로를 횡단하거나 도로에서 놀이를 하는 등 교통사고 위험이 있는 것을 발견하면 일시정지한다.",
                 "흰색 지팡이를 가지거나 장애인보조견을 동반하는 등의 조치를 하고 도로를 횡단하는 사람이 있으면 일시정지한다.",
                 "시장등은 어린이 보호구역에서 자동차등의 통행속도를 시속 30킬로미터 이내로 제한할 수 있다."],
         sourceRefs=["SRC-LAW-49", "SRC-LAW-12"], bankConceptIds=["vulnerable_users", "school_zone_crosswalk"], conceptIds=["school_zone_crosswalk"]),
    dict(id="card-unsignal", domain="진로와 우선관계", title="신호 없는 교차로의 양보 순서", core=True,
         points=["이미 교차로에 들어가 있는 다른 차가 있으면 그 차에 진로를 양보한다.",
                 "내 도로보다 교차하는 도로의 폭이 넓으면 서행하고, 넓은 도로에서 들어오려는 차에 양보한다.",
                 "동시에 들어가려고 하면 우측도로의 차에 진로를 양보한다.",
                 "좌회전하려는 차는 직진하거나 우회전하려는 다른 차에 진로를 양보한다."],
         sourceRefs=["SRC-LAW-26"], bankConceptIds=["unsignal_priority", "left_turn_yield"], conceptIds=["unsignal_priority", "left_turn_yield"]),
    dict(id="card-blocking", domain="진로와 우선관계", title="꼬리물기 금지", core=False,
         points=["신호기로 교통정리를 하는 교차로에서, 앞쪽 상황 때문에 교차로(정지선을 넘은 부분) 안에 정지하게 되어 다른 차의 통행에 방해가 될 우려가 있으면 그 교차로에 들어가서는 안 된다."],
         sourceRefs=["SRC-LAW-25"], bankConceptIds=["intersection_blocking"], conceptIds=["intersection_blocking"]),
    dict(id="card-roundabout", domain="회전교차로", title="회전교차로 통행", core=True,
         points=["회전교차로에서는 반시계방향으로 통행한다.",
                 "진입하려면 서행하거나 일시정지하고, 이미 진행하고 있는 다른 차가 있으면 그 차에 진로를 양보한다.",
                 "회전교차로에 진입하거나 진출할 때는 손이나 방향지시기 또는 등화로 신호한다."],
         sourceRefs=["SRC-LAW-25-2", "SRC-LAW-38"], bankConceptIds=["roundabout_entry"], conceptIds=["roundabout_entry"]),
    dict(id="card-lane-change", domain="차로와 표지", title="진로 변경", core=False,
         points=["안전표지로 특별히 진로 변경이 금지된 곳에서는 진로를 변경하지 않는다. 다만 도로 파손·공사 등으로 장애물이 있으면 예외.",
                 "변경하려는 방향으로 오고 있는 다른 차의 정상적인 통행에 장애를 줄 우려가 있으면 진로를 변경하지 않는다.",
                 "진로를 바꾸려는 경우 그 행위가 끝날 때까지 손이나 방향지시기 또는 등화로 신호한다."],
         sourceRefs=["SRC-LAW-14", "SRC-LAW-19", "SRC-LAW-38"], bankConceptIds=["lane_change_lines"], conceptIds=["lane_change_lines"]),
    dict(id="card-stop-sign", domain="차로와 표지", title="일시정지 표지 (규제표지 227)", core=True,
         points=["일시정지 표지는 빨간 팔각형에 '정지 STOP'이라고 쓰여 있다 (공식 문제은행 899번 그림·해설).",
                 "시·도경찰청장이 안전표지로 지정한 곳에서는 일시정지한다.",
                 "교통정리가 없고 일시정지나 양보를 표시하는 안전표지가 있는 교차로에서는 다른 차의 진행을 방해하지 않도록 일시정지하거나 양보한다."],
         sourceRefs=["SRC-BANK-SIGN-227", "SRC-LAW-31", "SRC-LAW-25"], bankConceptIds=["stop_sign"], conceptIds=["stop_sign"]),
    dict(id="card-safe-distance", domain="속도와 제동", title="안전거리와 급제동", core=True,
         points=["같은 방향 앞차를 따를 때는 앞차가 갑자기 정지해도 충돌을 피할 수 있는 필요한 거리를 확보한다.",
                 "같은 방향으로 가는 자전거등 옆을 지날 때는 충돌을 피할 수 있는 필요한 거리를 확보한다.",
                 "위험방지를 위한 경우와 그 밖의 부득이한 경우가 아니면 급제동하지 않는다."],
         sourceRefs=["SRC-LAW-19"], bankConceptIds=["speed_distance"], conceptIds=["safe_distance"]),
    dict(id="card-speed-limits", domain="속도와 제동", title="도로별 최고속도", core=False,
         points=["일반도로: 주거·상업·공업지역은 매시 50km 이내(지정 구간 60km 이내), 그 밖의 일반도로는 60km 이내(편도 2차로 이상 80km 이내).",
                 "자동차전용도로: 최고 90km, 최저 30km.",
                 "고속도로 편도 1차로: 최고 80km, 최저 50km. 편도 2차로 이상: 최고 100km(적재중량 1.5톤 초과 화물자동차 등 80km), 최저 50km."],
         sourceRefs=["SRC-RULE-19"], bankConceptIds=["speed_distance"], conceptIds=["speed_limit"]),
    dict(id="card-no-stopping", domain="주정차", title="정차·주차 금지 장소", core=True,
         points=["교차로·횡단보도·건널목, 보도와 차도가 구분된 도로의 보도.",
                 "교차로 가장자리나 도로 모퉁이로부터 5미터 이내, 소방용수시설 등으로부터 5미터 이내.",
                 "안전지대 사방 10미터 이내, 버스 정류지 표시로부터 10미터 이내, 건널목 가장자리나 횡단보도로부터 10미터 이내.",
                 "어린이 보호구역 (시장등이 지정한 곳)."],
         sourceRefs=["SRC-LAW-32"], bankConceptIds=["parking_stopping"], conceptIds=[]),
    dict(id="card-no-parking", domain="주정차", title="주차 금지 장소와 문 열기", core=False,
         points=["터널 안 및 다리 위에는 주차하지 않는다.",
                 "도로공사 구역의 양쪽 가장자리로부터 5미터 이내에는 주차하지 않는다.",
                 "안전을 확인하지 않고 차의 문을 열거나 내리지 않는다."],
         sourceRefs=["SRC-LAW-33", "SRC-LAW-49"], bankConceptIds=["parking_stopping"], conceptIds=["door_opening"]),
    dict(id="card-highway", domain="고속도로", title="고속도로 진입과 통행", core=True,
         points=["고속도로에 들어갈 때는 그 고속도로를 통행하는 다른 자동차의 통행을 방해하지 않는다. 긴급자동차의 진입도 방해하지 않는다.",
                 "고장 등 부득이한 사정이 아니면 갓길로 통행하지 않는다.",
                 "고속도로등을 횡단하거나 유턴 또는 후진하지 않는다.",
                 "고속도로등에서는 원칙적으로 정차·주차하지 않는다 (고장 등 부득이한 사유로 길가장자리구역에 세우는 경우 등 예외)."],
         sourceRefs=["SRC-LAW-65", "SRC-LAW-60-62"], bankConceptIds=["highway_merge"], conceptIds=["highway_merge"]),
    dict(id="card-breakdown", domain="고속도로", title="고속도로에서 고장 났을 때", core=False,
         points=["고장자동차의 표지를 항상 비치하고, 운행할 수 없게 되면 차를 도로 우측 가장자리에 정지시키고 표지를 설치한다.",
                 "표지: 안전삼각대. 밤에는 사방 500미터 지점에서 식별할 수 있는 적색의 섬광신호·전기제등 또는 불꽃신호도 설치한다.",
                 "표지는 뒤에서 접근하는 자동차의 운전자가 확인할 수 있는 위치에 설치하고, 차를 고속도로등이 아닌 곳으로 옮기는 등 필요한 조치를 한다."],
         sourceRefs=["SRC-LAW-66-67", "SRC-RULE-40"], bankConceptIds=["highway_merge", "accident_response"], conceptIds=[]),
    dict(id="card-weather", domain="악조건", title="비·눈·안개일 때 감속 기준", core=True,
         points=["최고속도의 100분의 20을 줄인 속도: 비가 내려 노면이 젖어 있는 경우, 눈이 20밀리미터 미만 쌓인 경우.",
                 "최고속도의 100분의 50을 줄인 속도: 폭우·폭설·안개 등으로 가시거리가 100미터 이내인 경우, 노면이 얼어붙은 경우, 눈이 20밀리미터 이상 쌓인 경우.",
                 "가변형 속도제한표지로 최고속도를 정한 경우에는 그 표지를 따른다."],
         sourceRefs=["SRC-RULE-19"], bankConceptIds=["adverse_conditions"], conceptIds=["weather_speed"]),
    dict(id="card-bicycle", domain="다양한 이용자", title="자전거·보행자 옆을 지날 때", core=False,
         points=["같은 방향으로 가는 자전거등 옆을 지날 때는 충돌을 피할 수 있는 필요한 거리를 확보한다.",
                 "우회전할 때는 신호에 따라 정지하거나 진행하는 보행자 또는 자전거등에 주의한다.",
                 "차로가 없는 좁은 도로에서 보행자 옆을 지날 때는 안전한 거리를 두고 서행한다."],
         sourceRefs=["SRC-LAW-19", "SRC-LAW-25", "SRC-LAW-27"], bankConceptIds=["vulnerable_users"], conceptIds=[]),
    dict(id="card-alcohol", domain="운전자 의무", title="음주·약물·과로 운전 금지", core=True,
         points=["술에 취한 상태에서 자동차등을 운전하지 않는다. 운전이 금지되는 기준은 혈중알코올농도 0.03퍼센트 이상이다.",
                 "경찰공무원의 호흡조사 측정에 응해야 한다.",
                 "과로·질병·약물의 영향 등으로 정상적으로 운전하지 못할 우려가 있는 상태에서 운전하지 않는다."],
         sourceRefs=["SRC-LAW-44", "SRC-LAW-45"], bankConceptIds=["impaired_driving"], conceptIds=[]),
    dict(id="card-belt-phone", domain="운전자 의무", title="안전띠와 휴대전화", core=True,
         points=["운전자는 좌석안전띠를 매고, 모든 좌석의 동승자에게도 매도록 한다. 영유아는 유아보호용 장구를 장착한 후 안전띠를 맨다.",
                 "운전 중에는 휴대용 전화를 사용하지 않는다. 자동차가 정지하고 있는 경우, 긴급자동차 운전, 범죄·재해 신고 등 긴급한 경우 등은 예외.",
                 "운전 중 영상표시장치를 조작하지 않는다 (정지하고 있는 경우 등 예외)."],
         sourceRefs=["SRC-LAW-50", "SRC-LAW-49"], bankConceptIds=["seatbelt_phone"], conceptIds=["seatbelt_all_seats"]),
    dict(id="card-accident", domain="사고와 차량관리", title="교통사고가 났을 때", core=True,
         points=["즉시 정차하여 사상자를 구호하는 등 필요한 조치를 하고, 피해자에게 인적 사항(성명·전화번호·주소 등)을 제공한다.",
                 "경찰공무원이 현장에 있으면 그에게, 없으면 가장 가까운 국가경찰관서에 사고가 일어난 곳, 사상자 수와 부상 정도, 손괴한 물건과 정도, 그 밖의 조치사항을 지체 없이 신고한다.",
                 "차만 손괴된 것이 분명하고 도로에서의 위험방지와 원활한 소통을 위한 조치를 한 경우에는 신고 의무의 예외가 있다."],
         sourceRefs=["SRC-LAW-54"], bankConceptIds=["accident_response"], conceptIds=[]),
    dict(id="card-vehicle-care", domain="사고와 차량관리", title="자동차 관리·점검 문항", core=False,
         points=["학과시험에서 도로교통법령 등에 관한 시험과 자동차등의 점검 요령 등에 관한 시험을 병합하면 출제비율은 95퍼센트와 5퍼센트다.",
                 "공식 문제은행 해설 예: 냉각수 점검은 반드시 엔진이 차가울 때 한다 (43번).",
                 "점검 문항은 공식 문제은행 해설로 익혀요. 실제 차량 정비는 이 앱의 범위가 아니에요."],
         sourceRefs=["SRC-RULE-63", "SRC-BANK-CARE"], bankConceptIds=["vehicle_care"], conceptIds=[]),
    dict(id="card-license", domain="면허·행정", title="운전면허의 종류와 학과시험 기준", core=True,
         points=["운전면허는 제1종(대형·보통·소형·특수), 제2종(보통·소형·원동기장치자전거), 연습운전면허(제1종 보통연습·제2종 보통연습)로 구분한다. 면허별로 운전할 수 있는 차의 종류는 행정안전부령으로 정한다.",
                 "학과시험: 공개된 문제은행 중 40문제, 시험시간 40분, 1종 보통 70점 이상·2종 보통 60점 이상 합격 (공단 안내).",
                 "유형별 출제 수와 배점은 공식 자료에서 확인하지 못해 이 앱은 실전 모의고사를 잠가 두었어요."],
         sourceRefs=["SRC-LAW-80", "SRC-KOROAD-EXAM"], bankConceptIds=["license_admin"], conceptIds=[]),
]

# ---------------- 출발과 진단: 6문항 초기 오개념 진단 ----------------
def dq(id, based_on, prompt, choices, correct, explanation):
    letters = "abcd"
    ch = []
    for i, c in enumerate(choices):
        text, action, mc = (c + (None,))[:3]
        d = dict(id=letters[i], text=text, action=action)
        if mc:
            d["misconceptionId"] = mc
        ch.append(d)
    sc = next(x for x in S if x["id"] == based_on)
    return dict(id=id, basedOn=based_on, prompt=prompt, choices=ch, correctChoiceId=letters[correct], explanation=explanation, conceptIds=sc["conceptIds"])


DIAGNOSIS = [
    dq("dx-red-right", "sig-red-right-moving", "앞 신호가 빨간불이고 우회전 신호등은 없어요. 아직 멈추지 않았어요. 우회전하려면?",
       [("정지선 앞에서 먼저 완전히 멈춘 뒤, 방해가 없을 때 우회전한다", "stop_then_proceed"),
        ("보행자가 안 보이면 서행하며 바로 우회전한다", "proceed_slowly", "mc-red-right-no-stop"),
        ("빨간불에는 녹색이 될 때까지 우회전할 수 없다", "stop_and_wait", "mc-red-right-never")], 0,
       "시행규칙 별표2 적색 2호: 정지선 직전에서 정지한 후 다른 차마의 교통을 방해하지 않고 우회전할 수 있어요."),
    dq("dx-yellow", "sig-yellow-before", "정지선을 넘기 전에 신호가 노란불로 바뀌었어요.",
       [("속도를 높여 빨리 지나간다", "speed_through", "mc-yellow-means-hurry"),
        ("정지선 직전에 정지한다", "stop_and_wait"),
        ("평소 속도 그대로 지나간다", "proceed", "mc-yellow-means-hurry")], 1,
       "별표2 황색 1호: 진입 전이면 정지선 직전에 정지, 이미 일부라도 진입했을 때만 신속히 교차로 밖으로."),
    dq("dx-ped-waiting", "road-crosswalk-ped", "신호 없는 횡단보도 끝에 사람이 건너려고 서 있어요. 아직 차도에 발을 딛지 않았어요.",
       [("아직 차도에 들어오지 않았으니 지나간다", "proceed", "mc-ped-not-yet-on-road"),
        ("경적으로 알리고 지나간다", "horn_and_go", "mc-ped-not-yet-on-road"),
        ("횡단보도 앞에서 일시정지한다", "stop_and_wait")], 2,
       "도로교통법 제27조 ①: 보행자가 횡단보도를 통행하려고 하는 때에도 일시정지해요."),
    dq("dx-school", "sz-crosswalk-empty", "어린이 보호구역 안, 신호기가 없는 횡단보도예요. 지금 보행자는 아무도 없어요.",
       [("횡단보도 앞에서 일시정지한 뒤 지나간다", "stop_then_proceed"),
        ("보행자가 없으니 서행하며 지나간다", "proceed_slowly", "mc-empty-crosswalk"),
        ("제한속도 이하라면 그대로 지나간다", "proceed", "mc-empty-crosswalk")], 0,
       "도로교통법 제27조 ⑦: 보호구역 내 신호기 없는 횡단보도 앞에서는 보행자의 횡단 여부와 관계없이 일시정지해요."),
    dq("dx-right-car", "uns-same-time-right", "신호 없는 교차로에 오른쪽 도로의 차와 동시에 들어가려고 해요. 둘 다 직진이에요.",
       [("내가 먼저 출발했다고 보고 서행하며 들어간다", "proceed_slowly", "mc-right-car-priority"),
        ("오른쪽 도로의 차에 양보하고, 지나간 뒤 진행한다", "yield_then_proceed"),
        ("경적을 울려 먼저 간다고 알린다", "horn_and_go", "mc-right-car-priority")], 1,
       "도로교통법 제26조 ③: 동시에 들어가려고 하는 차의 운전자는 우측도로의 차에 진로를 양보해요."),
    dq("dx-emergency", "emg-near-intersection", "교차로 바로 앞인데 뒤에서 구급차가 사이렌을 켜고 다가와요.",
       [("그 자리에서 도로 오른쪽 가장자리로 붙어 양보한다", "pull_right_yield", "mc-emergency-same-everywhere"),
        ("교차로를 빨리 통과해 길을 비켜 준다", "speed_through", "mc-emergency-same-everywhere"),
        ("교차로에 들어가지 않고, 교차로를 피하여 일시정지한다", "avoid_intersection_stop")], 2,
       "도로교통법 제29조 ④: 교차로나 그 부근에서는 교차로를 피하여 일시정지해요. 그 밖의 곳에서는 진로를 양보해요 (⑤)."),
]

PACK = dict(
    id="kr-dev-example", version="dev-example-v2", jurisdiction="KR", effectiveFrom="2026-12-03", status="dev_example",
    label="개발용 예시 · 법규 검수 필요",
    concepts=[dict(id=i, title=t, domain=d, criticalSafety=c, summary=s) for i, t, d, c, s in CONCEPTS],
    sources=SOURCES,
    zones=[dict(id=i, order=o, title=t, minutes=m, window=w, summary=s, decisionBudget=b, status=st) for i, o, t, m, w, s, b, st in ZONES],
    scenarios=S,
    cards=CARDS,
    diagnosis=DIAGNOSIS,
    blueprint={
        "id": "kr-car-official-profile-pending", "jurisdiction": "KR", "licenseTypes": ["KR_CLASS_1_ORDINARY", "KR_CLASS_2_ORDINARY"],
        "questionCount": 40, "durationSeconds": 2400, "passScore": {"KR_CLASS_1_ORDINARY": 70, "KR_CLASS_2_ORDINARY": 60},
        "blueprintStatus": "pending_verification", "groups": [], "scoringPolicy": None, "verificationEvidence": [
            "2026-12-23 SRC-KOROAD-EXAM (safedriving.or.kr 학과시험 안내): 시험시간 40분, 객관식(선다형), 공개 문제은행 중 40문제, 1종 보통 70점·2종 보통 60점. 유형별 문항 수·배점 없음.",
            "2026-12-23 SRC-KOROAD-BANK (2026.11.30 시행 문제은행 공지): '총 40문항이 임의 방식으로 출제됩니다.' 유형별 구성·배점 없음.",
            "2026-12-23 문제은행 PDF 본문 전체 검색('배점'·'출제 비율'·'문항 구성'): 출제 구성·배점 표 없음.",
            "2026-12-23 도로교통법 시행령 제50조 ②: 필기시험 100점 만점, 1종 70점·2종 60점 이상 합격. 유형별 배점 규정 없음.",
            "2026-12-23 도로교통법 시행규칙 제62조(학과시험문제의 출제와 관리)·제63조(필기시험의 출제비율: 법령 95%·점검 요령 5%): 문항 유형별 수·배점 규정 없음.",
            "2026-12-23 웹 검색: 유형별 구성(문장형 2점·사진/일러스트 3점·동영상 5점 등)은 민간 사이트에만 있고 서로 다르며(예: 17/4/5/7/6/1, 18/3/4/6/8/1), 한 곳은 '공단의 공식 발표가 아님'이라고 밝힘. 공식 근거로 쓰지 않음.",
        ],
    },
)

OUT.write_text(json.dumps(PACK, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(f"wrote {OUT} with {len(S)} scenarios")
