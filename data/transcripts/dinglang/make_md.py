#!/usr/bin/env python3
"""Tạo file .md transcript (frontmatter metadata + nội dung) từ .vtt + _meta.jsonl.

Chạy: python3 make_md.py [id ...]   (không tham số = tất cả)
Ghi ra md/<id>.md, giữ nguyên .vtt gốc.
"""
import json, os, re, sys

BASE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(BASE, "md")
META = os.path.join(BASE, "_meta.jsonl")
TAG = re.compile(r"<[^>]+>")


def load_meta():
    meta = {}
    if os.path.exists(META):
        with open(META, encoding="utf-8") as f:
            for line in f:
                try:
                    d = json.loads(line)
                    meta[d["id"]] = d
                except Exception:
                    pass
    return meta


def vtt_to_text(path):
    """Bỏ header/cue/tag, gộp các dòng lặp kiểu caption cuốn."""
    text, prev = [], ""
    try:
        raw = open(path, encoding="utf-8", errors="replace").read().splitlines()
    except OSError:
        return ""
    block = []
    for line in raw:
        if "-->" in line:
            if block:
                emit(block, text)
                block = []
            continue
        if line.startswith(("WEBVTT", "Kind:", "Language:", "NOTE")):
            continue
        if not line.strip():
            if block:
                emit(block, text)
                block = []
            continue
        block.append(line)
    if block:
        emit(block, text)
    # gộp mảnh thành đoạn: cắt câu theo dấu . ! ?
    joined = " ".join(text)
    joined = re.sub(r"\s+", " ", joined).strip()
    return joined


def emit(block, out):
    s = TAG.sub("", " ".join(block))
    s = re.sub(r"\s+", " ", s).strip()
    if not s:
        return
    prev = out[-1] if out else ""
    if s == prev or (prev and prev.startswith(s)):
        return
    if prev and s.startswith(prev):
        out.append(s[len(prev):].strip())
    else:
        out.append(s)


def hms(sec):
    if not sec:
        return ""
    sec = int(sec)
    return f"{sec // 3600}:{sec % 3600 // 60:02d}:{sec % 60:02d}" if sec >= 3600 else f"{sec // 60}:{sec % 60:02d}"


def build(vid, meta, vtt_path):
    m = meta.get(vid, {})
    lang = vtt_path.split(".")[-2]
    body = vtt_to_text(vtt_path)
    fm = [
        "---",
        f'id: "{vid}"',
        f'title: {json.dumps(m.get("title") or "", ensure_ascii=False)}',
        f'channel: {json.dumps(m.get("channel") or "DINGLANG FOOD AND HORROR", ensure_ascii=False)}',
        f'url: "https://youtu.be/{vid}"',
        f'upload_date: "{m.get("upload_date") or ""}"',
        f'duration: "{hms(m.get("duration"))}"',
        f'duration_s: {m.get("duration") or 0}',
        f'views: {m.get("view_count") if m.get("view_count") is not None else "null"}',
        f'likes: {m.get("like_count") if m.get("like_count") is not None else "null"}',
        f'comments: {m.get("comment_count") if m.get("comment_count") is not None else "null"}',
        f'lang: "{lang}"',
        "---",
        "",
    ]
    return "\n".join(fm) + body + "\n"


def main():
    meta = load_meta()
    os.makedirs(OUT_DIR, exist_ok=True)
    want = set(sys.argv[1:])
    vtts = [f for f in os.listdir(BASE) if f.endswith(".vtt")]
    n = 0
    for f in vtts:
        vid = f.split(".")[0]
        if want and vid not in want:
            continue
        md = build(vid, meta, os.path.join(BASE, f))
        open(os.path.join(OUT_DIR, vid + ".md"), "w", encoding="utf-8").write(md)
        n += 1
    print("đã ghi", n, "file md")


if __name__ == "__main__":
    main()
