#!/usr/bin/env python3
"""Ranking video theo view, bỏ video đã có bài viết, xuất top N.

- Nguồn: _meta.jsonl (id,title,views,likes,comments,upload_date,duration) + _have.tsv (file .vtt)
- Bỏ id đã xuất hiện trong source của src/content/bai-viet/*.md
- Xuất _ranking100.md (bảng đọc) và _jobs100.json (đầu vào cho bước viết bài)

Chạy: python3 rank.py [N]   (mặc định 100)
"""
import glob, json, os, re, sys

BASE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(BASE, "..", "..", ".."))
META = os.path.join(BASE, "_meta.jsonl")
HAVE = os.path.join(BASE, "_have.tsv")
N = int(sys.argv[1]) if len(sys.argv) > 1 else 100


def used_ids():
    ids = set()
    for p in glob.glob(os.path.join(REPO, "src/content/bai-viet/*.md")):
        head = open(p, encoding="utf-8").read(4000)
        for m in re.finditer(r"youtu\.be/([A-Za-z0-9_-]{11})", head):
            ids.add(m.group(1))
    return ids


def main():
    meta = {}
    for line in open(META, encoding="utf-8"):
        try:
            d = json.loads(line)
            meta[d["id"]] = d
        except Exception:
            pass
    files = {}
    for line in open(HAVE, encoding="utf-8"):
        vid = line.split("\t")[0].strip()
        if len(vid) == 11:
            files[vid] = line.split("\t")[1].strip()
    skip = used_ids()
    rows = [m for vid, m in meta.items()
            if vid not in skip and vid in files and (m.get("view_count") or 0) > 0]
    rows.sort(key=lambda m: m["view_count"], reverse=True)
    top = rows[:N]
    with open(os.path.join(BASE, f"_ranking{N}.md"), "w", encoding="utf-8") as f:
        f.write(f"# Top {len(top)} video nhiều view nhất (chưa có bài viết)\n\n")
        f.write("| # | views | likes | cmt | ngày | dài | tiêu đề | id |\n")
        f.write("|---|-------|-------|-----|------|-----|---------|----|\n")
        for i, m in enumerate(top, 1):
            mins = int((m.get("duration") or 0) // 60)
            f.write(f"| {i} | {m['view_count']:,} | {m.get('like_count') or 0:,} | "
                    f"{m.get('comment_count') or 0} | {m.get('upload_date') or ''} | "
                    f"{mins}p | {m.get('title','').replace('|','/')} | {m['id']} |\n")
    jobs = [{"rank": i, "id": m["id"], "title": m.get("title"), "views": m["view_count"],
             "likes": m.get("like_count"), "comments": m.get("comment_count"),
             "upload_date": m.get("upload_date"), "duration": m.get("duration"),
             "vtt": files[m["id"]]}
            for i, m in enumerate(top, 1)]
    json.dump(jobs, open(os.path.join(BASE, f"_jobs{N}.json"), "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)
    print(f"top {len(top)} (đã loại {len(skip)} video có bài) → _ranking{N}.md, _jobs{N}.json")


if __name__ == "__main__":
    main()
