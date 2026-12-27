#!/usr/bin/env python3
"""묵상 글을 모두가 보는 목록에 올리고, 낮고 차분한 남성 목소리로 녹음한다.

사용법:  python publish.py 글.txt          (직접 실행)
         python publish.py --event 이벤트.json   (GitHub 이슈에서 자동 실행)
         python publish.py --inbox              (앱에서 올린 inbox/*.json 처리)

글 형식:  제목: ... / 날짜: 2026-12-24 / 신부님: 1  (빈 줄)  본문
"""
import base64, hashlib, json, re, subprocess, sys, tempfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA, AUDIO = ROOT / "data", ROOT / "audio"
KEEP_AUDIO = 200          # 녹음은 최근 200편만 보관(저장 공간 제한). 글은 지우지 않는다.
VOICE, SPEED, STEPS = "M5", 0.88, 10

# 인터넷 주소와 이메일. 화면에는 그대로 보이고 음성에서는 건너뛴다 (js/voice.js의 URL과 같게 유지)
URL = r"""(?:(?:https?://|www\.)[^\s/가-힣<>"'“”‘’()]*[^\s/가-힣<>"'“”‘’().,!?…](?:/(?:[^\s<>"'“”‘’()]*[^\s<>"'“”‘’().,!?…])?)?|(?:[A-Za-z0-9_.-]+@)?(?:[A-Za-z0-9-]+\.)+(?:com|net|org|kr|me|be|io|gl|ly|tv|app|site)(?![A-Za-z0-9-])(?:/(?:[^\s<>"'“”‘’()]*[^\s<>"'“”‘’().,!?…])?)?)"""
SENT = re.compile(rf"(?:{URL}|[^.!?…])+(?:[.!?…]+[\"”’')\]]*\s*|$)|[.!?…]+\s*")


def parse(text, fallback_title=""):
    text = text.replace("\r", "").strip()
    urls = [a or b for a, b in PIC.findall(text)]
    text = PIC.sub("\n", text).strip()
    meta, lines = {}, text.split("\n")
    while lines:
        m = re.match(r"^\s*(제목|날짜|신부님)\s*[::]\s*(.*)$", lines[0])
        if not m:
            break
        meta[m[1]] = m[2].strip()
        lines.pop(0)
    title = meta.get("제목") or fallback_title
    paras = [" ".join(p.split()) for p in re.split(r"\n\s*\n|\n", "\n".join(lines)) if p.strip()]
    if not title and paras:
        title = paras.pop(0)
    date = meta.get("날짜", "")
    try:
        date = datetime.strptime(date, "%Y-%m-%d").strftime("%Y-%m-%d")
    except ValueError:
        date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    priest = meta.get("신부님", "1")
    if not title or not paras:
        sys.exit("제목과 본문이 필요합니다.")
    return {"title": title[:120], "date": date, "priest": priest if priest in ("1", "2") else "1", "urls": urls,
            "paras": [[s.strip() for s in SENT.findall(p) if s.strip()] for p in paras]}


# ---------- 읽기용 글 다듬기 ----------
# 이슈에 첨부한 그림만 받는다: ![설명](주소) 또는 <img src="주소">
PIC = re.compile(r"""!\[[^\]]*\]\(([^)\s]+)[^)]*\)|<img\b[^>]*?\bsrc=["']([^"']+)["'][^>]*>""", re.I)
PIC_FROM = ("https://github.com/user-attachments/assets/", "https://user-images.githubusercontent.com/")


def save_pics(urls, hid):
    import io, urllib.request
    rev = int(datetime.now().timestamp())
    from PIL import Image, ImageOps
    out, folder = [], DATA / "pics"
    kept = {}
    for u in urls:                                   # 고칠 때 그대로 둔 그림은 먼저 읽어 둔다
        if m := re.fullmatch(r"data/pics/([\w-]+\.webp)(\?.*)?", u):
            if (folder / m[1]).exists():
                kept[u] = (folder / m[1]).read_bytes()
    for u in [u for u in urls if u in kept or u.startswith(PIC_FROM + ("data:image/",))][:4]:
        if u in kept:
            raw = kept[u]
        elif u.startswith("data:"):
            raw = base64.b64decode(u.split(",", 1)[1])
        else:
            with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "cathedral-app"}), timeout=60) as r:
                raw = r.read(25_000_001)
        if len(raw) > 25_000_000:
            sys.exit("그림이 너무 큽니다(25MB 초과).")
        im = ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert("RGBA")
        im = Image.alpha_composite(Image.new("RGBA", im.size, "white"), im).convert("RGB")
        im.thumbnail((1600, 1600))
        folder.mkdir(parents=True, exist_ok=True)
        name = f"{hid}-{len(out) + 1}.webp"
        im.save(folder / name, quality=84)
        out.append(f"data/pics/{name}?v={rev}")
    return out


D = "영일이삼사오육칠팔구"
N1 = ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉"]
N10 = ["", "열", "스물", "서른", "마흔", "쉰", "예순", "일흔", "여든", "아흔"]


def sino(n):
    if n == 0:
        return "영"
    out = ""
    for unit, name in ((10**8, "억"), (10**4, "만")):
        if n >= unit:
            q = n // unit
            out += ("" if q == 1 else sino(q)) + name
            n %= unit
    for unit, name in ((1000, "천"), (100, "백"), (10, "십")):
        q, n = divmod(n, unit)
        if q:
            out += ("" if q == 1 else D[q]) + name
    return out + (D[n] if n else "")


def spoken(s):
    s = re.sub(URL, " ", s)
    s = re.sub(r"\([A-Za-z ,.'-]+\)", "", s)           # (Ecclesia) 같은 원어 표기
    s = re.sub(r"[†✝*#_•]", " ", s)
    s = re.sub(r"(\d+)\s*,\s*(\d+)\s*[-–]\s*(\d+)", lambda m: f"{sino(int(m[1]))}장 {sino(int(m[2]))}절에서 {sino(int(m[3]))}절", s)
    s = re.sub(r"(?<=\d),(?=\d{3})", "", s)

    def num(m):
        n, unit = int(m[1]), m[2]
        if unit and n < 100:
            w = "스무" if n == 20 else N10[n // 10] + N1[n % 10]
            return w + " " + unit
        return sino(n) + (unit or "")
    s = re.sub(r"(\d+)\s*(명|사람|분(?!의)|살|시간|시(?!대)|개(?!월|년)|번째|마리|가지)?", num, s)
    s = re.sub(r"[“”‘’\"'「」『』]", "", s)
    return " ".join(s.split())


def record(h, out):
    import numpy as np
    from scipy.signal import fftconvolve
    from supertonic import TTS
    tts = TTS(auto_download=True)
    sr = int(getattr(tts, "sample_rate", 44100))
    style = tts.get_voice_style(voice_name=VOICE)
    buf, marks, t = [], [], 0.0

    def add(x):
        nonlocal t
        buf.append(x.astype(np.float32)); t += len(x) / sr

    def say(text):
        w, d = tts.synthesize(text, voice_style=style, lang="ko", speed=SPEED, total_steps=STEPS)
        w = np.asarray(w).squeeze()[: int(float(np.ravel(d)[0]) * sr)]
        loud = np.flatnonzero(np.abs(w) > 0.01)          # 앞뒤 무음 정리
        add(w[max(0, loud[0] - 1500): loud[-1] + 3000] if len(loud) else w)

    pause = lambda s: add(np.zeros(int(s * sr)))
    pause(0.4); say(spoken(h["title"]) + "."); pause(1.4)
    for para in h["paras"]:
        row = []
        for s in para:
            row.append(round(t, 2))
            if (sp := spoken(s)) and re.search(r"\w", sp):
                say(sp)
                pause(0.55)
        marks.append(row)
        pause(0.9)
    dry = np.concatenate(buf + [np.zeros(int(2.5 * sr), np.float32)])
    # 석조 성당의 잔향: 부드럽게 어두워지는 2.6초 울림
    rng = np.random.default_rng(7)
    n = int(2.6 * sr)
    ir = rng.standard_normal(n) * np.exp(-6.2 * np.arange(n) / n)
    ir = np.convolve(ir, np.ones(14) / 14, "same")
    ir = np.concatenate([np.zeros(int(0.028 * sr)), ir]); ir /= np.sqrt((ir**2).sum())
    wet = fftconvolve(dry, ir)[: len(dry)]
    mix = dry + 0.16 * wet
    mix = mix / np.abs(mix).max() * 0.92
    with tempfile.NamedTemporaryFile(suffix=".pcm") as f:
        f.write((mix * 32767).astype("<i2").tobytes()); f.flush()
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "s16le", "-ar", str(sr), "-ac", "1", "-i", f.name,
                        "-af", "highpass=f=55,bass=g=2.5:f=140,treble=g=-2:f=6500,loudnorm=I=-17:TP=-1.5",
                        "-ar", "32000", "-c:a", "aac", "-b:a", "48k", "-movflags", "+faststart", str(out)], check=True)
    return marks, round(len(mix) / sr, 1)


def main():
    a = sys.argv[1:]
    if a[:1] == ["--inbox"]:
        for f in sorted((ROOT / "inbox").glob("*.json")):
            try:
                x = json.loads(f.read_text("utf-8"))
                old = str(x.get("id", ""))
                old = old if re.fullmatch(r"\d{4}-\d\d-\d\d-[0-9a-f]{6}", old) else None
                if "social" in x:                # 좋아요와 댓글 저장소 켜기(빈 값이면 끄기)
                    if not re.fullmatch(r"([a-z][a-z0-9-]{4,28}[a-z0-9])?", str(x["social"])):
                        sys.exit("프로젝트 ID가 잘못되었습니다.")
                    (DATA / "social.json").write_text(json.dumps({"project": x["social"]}), "utf-8")
                    f.unlink()
                    continue
                if x.get("delete"):
                    remove(old)
                    f.unlink()
                    continue
                if x.get("refresh"):
                    refresh(old)
                    f.unlink()
                    continue
                h = parse(f"날짜: {x.get('date', '')}\n신부님: {x.get('priest', '')}\n제목: {' '.join(str(x['title']).split())}\n\n{x['text']}")
                h["urls"] = [u for u in x.get("pics", []) if isinstance(u, str)]
                h["rev"] = int(x.get("rev", 0))
                publish(h, old)
                f.unlink()
            except (Exception, SystemExit) as e:      # 한 편이 잘못돼도 다음 글을 막지 않는다
                print(f"::error::{f.name} 발행 실패: {e!r}")   # 파일은 남겨 다음 발행 때 다시 시도한다
        return
    if a[:1] == ["--event"]:
        issue = json.loads(Path(a[1]).read_text("utf-8"))["issue"]
        h = parse(issue["body"] or "", re.sub(r"^\[묵상\]\s*", "", issue["title"]))
    else:
        h = parse(Path(a[0]).read_text("utf-8"))
    publish(h)


def remove(hid):
    if not hid:
        sys.exit("지울 글의 번호가 잘못되었습니다.")
    p = DATA / "list.json"
    items = [x for x in json.loads(p.read_text("utf-8")) if x["id"] != hid]
    p.write_text(json.dumps(items, ensure_ascii=False, indent=1), "utf-8")
    for f in [DATA / "homilies" / f"{hid}.json", AUDIO / f"{hid}.m4a", *(DATA / "pics").glob(f"{hid}-*.webp")]:
        f.unlink(missing_ok=True)
    print(f"지움 · {hid}")


def refresh(hid):
    """이미 공개된 글의 음성을 지금 규칙으로 다시 만든다. 그사이 지워진 글이면 아무것도 하지 않는다."""
    f = DATA / "homilies" / f"{hid}.json"
    if not hid or not f.exists():
        return
    h = json.loads(f.read_text("utf-8"))
    paras = []
    for p in h["paras"]:
        t, was = " ".join(p), None
        while t != was:                              # 예전에 여러 문장으로 쪼개진 주소를 다시 붙인다
            was, t = t, re.sub(r"((?:https?://|www\.)\S*\.) (?=[a-z0-9])", r"\1", t)
        paras.append([s.strip() for s in SENT.findall(t) if s.strip()])
    publish({k: v for k, v in h.items() if k in ("title", "date", "priest", "pics", "rev")} | {"paras": paras}, hid)


def publish(h, hid=None):
    hid = hid or h["date"] + "-" + hashlib.sha1((h["date"] + h["title"]).encode()).hexdigest()[:6]
    pics = h.pop("pics", None) or save_pics(h.pop("urls", []), hid)
    AUDIO.mkdir(exist_ok=True)
    marks, secs = record(h, AUDIO / f"{hid}.m4a")
    h = {"id": hid, **h, "audio": f"audio/{hid}.m4a?v={int(datetime.now().timestamp())}", "secs": secs, "marks": marks, **({"pics": pics} if pics else {})}
    (DATA / "homilies" / f"{hid}.json").write_text(json.dumps(h, ensure_ascii=False, separators=(",", ":")), "utf-8")
    p = DATA / "list.json"
    items = json.loads(p.read_text("utf-8")) if p.exists() else []
    at = next((i for i, x in enumerate(items) if x["id"] == hid), len(items))     # 고친 글은 제자리에 둔다
    items[at:at + 1] = [{"id": hid, "date": h["date"], "title": h["title"], "priest": h["priest"], "secs": secs,
                  "excerpt": " ".join(h["paras"][0])[:90], **({"pic": pics[0]} if pics else {}), **({"rev": h["rev"]} if h.get("rev") else {})}]
    items.sort(key=lambda x: x["date"], reverse=True)
    p.write_text(json.dumps(items, ensure_ascii=False, indent=1), "utf-8")
    for old in items[KEEP_AUDIO:]:
        (AUDIO / f"{old['id']}.m4a").unlink(missing_ok=True)
    print(f"{h['title']} · {secs / 60:.1f}분 · {hid}")


if __name__ == "__main__":
    main()
