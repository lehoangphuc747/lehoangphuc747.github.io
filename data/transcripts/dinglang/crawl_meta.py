#!/usr/bin/env python3
"""Cào metadata YouTube (view/like/comment/ngày/thời lượng) cho các video đã có transcript.

Đọc id từ _have.tsv, ghi vào _meta.jsonl (mỗi dòng 1 JSON), bỏ qua id đã có.
Chạy: python3 crawl_meta.py
"""
import json, os, subprocess, time

BASE = os.path.dirname(os.path.abspath(__file__))
HAVE = os.path.join(BASE, "_have.tsv")
META = os.path.join(BASE, "_meta.jsonl")
FIELDS = "id,title,upload_date,duration,view_count,like_count,comment_count,channel"


def ids():
    with open(HAVE, encoding="utf-8") as f:
        for line in f:
            vid = line.split("\t")[0].strip()
            if len(vid) == 11:
                yield vid


def done():
    out = set()
    if os.path.exists(META):
        with open(META, encoding="utf-8") as f:
            for line in f:
                try:
                    out.add(json.loads(line)["id"])
                except Exception:
                    pass
    return out


def fetch(vid):
    r = subprocess.run(
        ["yt-dlp", "--no-warnings", "--skip-download", "--dump-single-json",
         "--no-playlist", f"https://youtu.be/{vid}"],
        capture_output=True, text=True, timeout=120)
    if r.returncode != 0:
        return None, (r.stderr or "").strip().splitlines()[-1][:150]
    d = json.loads(r.stdout)
    return {k: d.get(k) for k in FIELDS.split(",")}, ""


def main():
    have = done()
    todo = [v for v in ids() if v not in have]
    print(f"cần cào metadata: {len(todo)}", flush=True)
    ok = err = 0
    with open(META, "a", encoding="utf-8") as out:
        for i, vid in enumerate(todo, 1):
            rec, e = fetch(vid)
            if rec:
                out.write(json.dumps(rec, ensure_ascii=False) + "\n")
                out.flush()
                ok += 1
            else:
                err += 1
                print(f"  lỗi {vid}: {e}", flush=True)
                if "429" in e or "Too Many" in e:
                    time.sleep(120)
            if i % 50 == 0:
                print(f"[{i}/{len(todo)}] ok={ok} err={err}", flush=True)
            time.sleep(1.5)
    print(f"XONG: ok={ok} err={err}", flush=True)


if __name__ == "__main__":
    main()
