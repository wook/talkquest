#!/usr/bin/env python3
"""Imports the KoROAD public question bank PDF into structured DRAFT content (guide §3-4).

    python3 content/license/tools/import_bank.py <bank.pdf> [--retrieved 2026-12-23]
    node scripts/bank-finalize.mjs          # applies the shared TS validator, writes issues + report

Requires poppler-utils (pdftohtml) and Pillow (webp). Works on the HWP-exported text PDF; for an
HWP/ZIP original, export to PDF first. Output:
    content/license/bank/koroad-2026-11-30.json   (items, answers, official 해설, media refs, parse issues)
    public/media/bank/*.webp                      (images whose position lies inside one item's block)

Image mapping rule: an image is attached to an item only when, in reading order, it sits after that
item's header and before its "■ 정답" line. Anything else (explanation icons, ambiguous placement,
visual items with no raster image) is NOT guessed: the item is marked mediaStatus="pending"
(미디어 준비 중) and is excluded from assessments.
"""
import argparse, hashlib, json, pathlib, re, subprocess, sys, tempfile
import xml.etree.ElementTree as ET
from PIL import Image

REPO = pathlib.Path(__file__).resolve().parents[3]
OUT_JSON = REPO / "content/license/bank/koroad-2026-11-30.json"
MEDIA_DIR = REPO / "public/media/bank"
BOARD_URL = "https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardKor.do?bbscttSn=1955"
LABEL = "공식 문제은행 (2026-11-30 시행)"
CIRCLED = "①②③④⑤"

HEADER = re.compile(r"^\s*(\d{1,4})\s*\.\s*(.*)$")
ANSWER = re.compile(r"^\s*■\s*정답\s*[:：]?\s*(.*)$")
EXPLAIN = re.compile(r"^\s*■\s*해설\s*[:：]?\s*(.*)$")
CONDITION = re.compile(r"^\s*■\s*(.*)$")
VISUAL_CUE = re.compile(r"(다음|아래)\s*(의\s*)?(\S*표지|노면표시|사진|그림|상황|도로|교차로|신호)|이\s*(표지|노면표시)|(?<!경)사진(과|에서|의|을|속|처럼)|그림(과|에서|의|을|처럼)|동영상")

CONCEPT_KEYWORDS = [
    ("right_turn_red", r"우회전"),
    ("right_turn_signal", r"우회전\s*(신호등|삼색등|화살표)"),
    ("ped_crosswalk", r"횡단보도|보행자"),
    ("school_zone_crosswalk", r"어린이\s*보호구역|어린이보호구역"),
    ("intersection_blocking", r"교차로.{0,20}(정체|정지하게 되어|들어가서는)"),
    ("yellow_signal", r"황색\s*(등화|신호)(?!의 점멸)"),
    ("flashing_signals", r"점멸"),
    ("officer_priority", r"경찰공무원|수신호"),
    ("unsignal_priority", r"교통정리(를|가)\s*(하고 있지|없는)|신호(기|등)가? 없는 교차로"),
    ("left_turn_yield", r"좌회전"),
    ("roundabout_entry", r"회전교차로"),
    ("lane_change_lines", r"진로\s*변경|차로\s*변경|백색\s*실선"),
    ("emergency_vehicle", r"긴급자동차|구급차|소방차"),
    ("highway_merge", r"고속도로"),
    ("license_admin", r"운전면허|면허증|벌점|범칙금|과태료|면허\s*(정지|취소)"),
    ("impaired_driving", r"음주|술에 취한|약물|졸음|휴대(용 )?전화"),
    ("speed_distance", r"제한속도|최고속도|안전거리|제동거리|감속"),
    ("parking_stopping", r"주차|정차"),
    ("adverse_conditions", r"빗길|눈길|안개|야간|결빙|수막|폭우|터널"),
    ("vehicle_care", r"타이어|엔진|점검|브레이크|배터리|냉각수|엔진오일"),
    ("accident_response", r"사고|응급|부상자|구호"),
    ("vulnerable_users", r"자전거|이륜|개인형 이동장치|노인|장애인"),
]


def run_pdftohtml(pdf, tmp):
    subprocess.run(["pdftohtml", "-xml", "-q", "-fmt", "png", str(pdf), str(tmp / "b")], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return tmp / "b.xml"


def text_of(el):
    return "".join(el.itertext())


def page_events(xml_path):
    """Yields ('line', page, top, left, text) and ('image', page, top, left, w, h, src) in reading order."""
    raw = pathlib.Path(xml_path).read_bytes().decode("utf-8", errors="replace")
    raw = re.sub(r"<fontspec[^>]*/>", "", raw)  # font names carry undecodable bytes
    raw = re.sub(r"<!DOCTYPE[^>]*>", "", raw)
    raw = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", raw)
    root = ET.fromstring(raw)
    for page in root.iter("page"):
        pno = int(page.get("number"))
        texts = [(int(t.get("top")), int(t.get("left")), int(t.get("width")), text_of(t)) for t in page.iter("text")]
        images = [(int(i.get("top")), int(i.get("left")), int(i.get("width")), int(i.get("height")), i.get("src")) for i in page.iter("image")]
        # merge fragments on the same visual line (±4px), ordered by left
        texts.sort(key=lambda x: (x[0], x[1]))
        lines = []
        for top, left, width, txt in texts:
            if lines and abs(lines[-1]["top"] - top) <= 4 and left >= lines[-1]["left"]:
                gap = left - lines[-1]["right"]
                lines[-1]["text"] += ("" if gap < 12 else " ") + txt
                lines[-1]["right"] = left + width
                lines[-1]["parts"].append((left, txt))
            else:
                lines.append(dict(top=top, left=left, right=left + width, text=txt, parts=[(left, txt)]))
        events = [("line", pno, l["top"], l["left"], l) for l in lines] + [("image", pno, im[0], im[1], im) for im in images]
        # images sort before text at the same top
        events.sort(key=lambda e: (e[2], 0 if e[0] == "image" else 1, e[3]))
        for e in events:
            yield e


def split_choices(text):
    """'① a   ② b' -> [(1,'a'),(2,'b')]"""
    out = []
    idx = [i for i, ch in enumerate(text) if ch in CIRCLED]
    for k, i in enumerate(idx):
        end = idx[k + 1] if k + 1 < len(idx) else len(text)
        out.append((CIRCLED.index(text[i]) + 1, text[i + 1:end].strip()))
    return out


PAGE_H = 1785


def parse(xml_path):
    items = []
    images = []
    cur = None
    expected = 1
    state = None
    last_page = None
    prev_raw = " "
    for kind, pno, top, left, payload in page_events(xml_path):
        if cur is not None and state in ("prompt", "choices", "conditions") and pno != last_page and last_page is not None:
            cur["segments"][-1][2] = PAGE_H
            cur["segments"].append([pno, 0, PAGE_H])
        last_page = pno
        if kind == "image":
            _, _, w, h, src = payload
            images.append(dict(page=pno, top=top, h=h, w=w, src=src))
            continue
        line = payload
        raw_text = line["text"].replace("\u00a0", " ").replace("ⓛ", "①")  # source typo: circled l for ①
        text = raw_text.rstrip()
        # wrapped lines: HWP export keeps a trailing space at word ends; a line without one was cut mid-word
        sep = " " if (prev_raw.endswith(" ") or not re.match(r"[가-힣]", text.lstrip()[:1] or "a")) else ""
        prev_raw = raw_text
        if not text.strip():
            continue
        m = HEADER.match(text)
        if m and int(m.group(1)) == expected and left < 140 and state != "prompt":
            cur = dict(no=int(m.group(1)), page=pno, prompt=m.group(2).strip(), choices={}, conditions=[], answer_raw=None, explanation="", images=[], issues=[], segments=[[pno, top, PAGE_H]])
            items.append(cur)
            expected += 1
            state = "prompt"
            continue
        if cur is None:
            continue
        am = ANSWER.match(text)
        if am:
            if state in ("prompt", "choices", "conditions"):
                cur["segments"][-1][2] = top
            cur["answer_raw"] = am.group(1).strip()
            state = "answer"
            continue
        em = EXPLAIN.match(text)
        if em:
            cur["explanation"] = em.group(1).strip()
            state = "explanation"
            continue
        if state == "answer" and not cur["answer_raw"]:
            cur["answer_raw"] = text.strip()
            continue
        if state == "answer":
            # explanation printed without the "해설" label (e.g. "■ 행정안전부 국민행동요령 …")
            cur["explanation"] = re.sub(r"^\s*■\s*", "", text).strip()
            state = "explanation"
            continue
        if state == "explanation":
            cur["explanation"] += sep + text.strip()
            continue
        if state in ("choices", "conditions", "prompt") and CONDITION.match(text) and not any(c in text for c in CIRCLED):
            cur["conditions"].append(CONDITION.match(text).group(1).strip())
            state = "conditions"
            continue
        if any(c in text for c in CIRCLED):
            # a line can hold several choices; a right-hand caption may share the line
            for n, t in split_choices(text):
                if n in cur["choices"]:
                    cur["issues"].append(f"duplicate_choice_marker:{n}")
                cur["choices"][n] = t
            state = "choices"
            continue
        if state == "prompt":
            cur["prompt"] += sep + text.strip()
        elif state == "conditions" or (state == "choices" and left > 600):
            if cur["conditions"]:
                cur["conditions"][-1] += " " + text.strip()
            else:
                cur["conditions"].append(text.strip())
        elif state == "choices" and cur["choices"]:
            last = max(cur["choices"])
            cur["choices"][last] += sep + text.strip()
    assign_images(items, images)
    return items


def assign_images(items, images):
    """Attach an image to the item whose question block (header .. '■ 정답') overlaps it most on that page.
    Verified only if the overlap covers >= 50% of the image height and no other block overlaps >= 25%."""
    for im in images:
        if im["w"] < 60 or im["h"] < 40:
            continue  # inline icons inside 해설 text
        lo, hi = im["top"], im["top"] + im["h"]
        scores = []
        for it in items:
            ov = 0
            for page, a, b in it["segments"]:
                if page == im["page"]:
                    ov += max(0, min(hi, b) - max(lo, a))
            if ov > 0:
                scores.append((ov / im["h"], it))
        scores.sort(key=lambda x: -x[0])
        if not scores:
            continue  # image belongs to an explanation (해설 그림) — not used
        best, it = scores[0]
        runner = scores[1][0] if len(scores) > 1 else 0
        if best >= 0.5 and runner < 0.25:
            it["images"].append(im)
        else:
            it["issues"].append("image_mapping_ambiguous")


def norm(t):
    t = re.sub(r"\s+", " ", t).strip()
    return t


def build(items, media_dir, tmp):
    media_dir.mkdir(parents=True, exist_ok=True)
    for old in media_dir.glob("*.webp"):
        old.unlink()
    out = []
    total_bytes = 0
    for it in items:
        no = it["no"]
        prompt = norm(it["prompt"])
        choices = [dict(id=str(n), text=norm(t)) for n, t in sorted(it["choices"].items())]
        issues = list(dict.fromkeys(it["issues"]))
        nums = [int(x) for x in re.findall(r"[1-5]", it["answer_raw"] or "")]
        correct = [str(n) for n in dict.fromkeys(nums)]
        if not it["answer_raw"]:
            issues.append("answer_not_found")
        if [n for n, _ in sorted(it["choices"].items())] != list(range(1, len(it["choices"]) + 1)):
            issues.append("choice_numbers_not_sequential")
        has_cue = bool(VISUAL_CUE.search(prompt)) or bool(it["conditions"]) or bool(it["images"])
        # 동영상 문항: 질문에 '동영상'이 있거나, 영상 게시판을 가리키는 '(홈페이지 참조)'가 붙은 문항 (966~1000번).
        # PDF 에는 영상이 없으므로 텍스트 문항으로 바꾸지 않고 '영상 문항 준비 중'으로 둔다 (가이드 §2·§3).
        if "동영상" in prompt or "홈페이지 참조" in prompt:
            kind = "video"
        elif not has_cue:
            kind = "text"
        elif re.search(r"표지|노면표시", prompt):
            kind = "sign"
        elif re.search(r"(?<!경)사진", prompt):
            kind = "photo"
        else:
            kind = "illustration"
        media_file = None
        media_status = "ready"
        if kind == "video":
            media_status = "pending"
            issues.append("video_not_in_pdf")
        elif kind != "text":
            if len(it["images"]) == 1:
                im = it["images"][0]
                src = tmp / pathlib.Path(im["src"]).name
                name = f"q{no:04d}.webp"
                with Image.open(src) as img:
                    img = img.convert("RGB")
                    if img.width > 640:
                        img = img.resize((640, round(img.height * 640 / img.width)))
                    img.save(media_dir / name, "WEBP", quality=72, method=6)
                total_bytes += (media_dir / name).stat().st_size
                media_file = f"media/bank/{name}"
            elif len(it["images"]) > 1:
                media_status = "pending"
                issues.append(f"multiple_images:{len(it['images'])}")
            else:
                media_status = "pending"
                issues.append("media_not_found_in_pdf")
        elif it["images"]:
            issues.append("text_item_has_image")
        conc_text = prompt + " " + " ".join(c["text"] for c in choices) + " " + it["explanation"]
        concepts = [cid for cid, pat in CONCEPT_KEYWORDS if re.search(pat, conc_text)]
        out.append(dict(
            id=f"koroad-2026-11-30-{no:04d}", revision=1, origin="official", sourceId="SRC-KOROAD-BANK", sourceItemNo=no,
            sourceFamilyId=f"official:{no}", mediaKind=kind, mediaStatus=media_status, **({"mediaFile": media_file} if media_file else {}),
            conditions=[norm(c) for c in it["conditions"]], prompt=prompt, choices=choices, requiredSelectionCount=0,
            negation=False, correctChoiceIds=correct, explanation=norm(it["explanation"]), conceptIds=concepts or ["general"],
            licenseTypes=["KR_CLASS_1_ORDINARY", "KR_CLASS_2_ORDINARY"], extraction="draft_extracted", parseIssues=issues, issues=[], page=it["page"], label=LABEL,
        ))
    return out, total_bytes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pdf")
    ap.add_argument("--retrieved", default="2026-12-23")
    a = ap.parse_args()
    pdf = pathlib.Path(a.pdf)
    sha = hashlib.sha256(pdf.read_bytes()).hexdigest()
    with tempfile.TemporaryDirectory() as td:
        tmp = pathlib.Path(td)
        xml_path = run_pdftohtml(pdf, tmp)
        items = parse(xml_path)
        built, media_bytes = build(items, MEDIA_DIR, tmp)
    bank = dict(
        id="koroad-2026-11-30-ko",
        source=dict(
            id="SRC-KOROAD-BANK", title="(1·2종) 학과시험 문제은행 한국어 (2026.11.30 시행)", url=BOARD_URL, publisher="한국도로교통공단",
            retrievedAt=a.retrieved, effectiveFrom="2026-11-30", rightsStatus="public_download_unverified_commercial",
            verification="fetched_and_checked", evidence="공개 게시판 첨부 PDF (사용자가 브라우저로 내려받아 제공)", fileName=pdf.name, sha256=sha, itemCount=len(built),
        ),
        items=built,
    )
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(bank, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"items={len(built)} media={sum(1 for b in built if b.get('mediaFile'))} media_bytes={media_bytes} pending={sum(1 for b in built if b['mediaStatus']=='pending')}")


if __name__ == "__main__":
    sys.exit(main())
