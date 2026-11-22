#!/usr/bin/env python3
"""Grab one Facebook post (permalink URL) into a job file + cover SVG.

usage: fb-grab-post.py <url> <slug> [--author "Tên"] [--scrolls N]

Writes data/fb-harvest/jobs/<slug>.json  {slug,isodate,url,author,text,cover}
and     data/fb-harvest/jobs/<slug>-comments.json  [{who,when,text}]
and     src/assets/bai-viet/<slug>.svg

One bsk session per run (bsk dies with its caller and two scopes kill each
other's page state). Post date comes from the embedded creation_time, since the
profile/dialog timestamp is obfuscated.
"""
import json, os, re, subprocess, sys, time
from datetime import datetime, timezone, timedelta

B = "/run/media/phuclee/Cloud/A Web/PhucPhatPhap"
JOBS = f"{B}/data/fb-harvest/jobs"
SCOPE = "fbgrab"
NOISE = re.compile(r'^(React|Share|Comment|Like|Actions for|No photo description|Shared post|'
                   r'Facebook$|All reactions|Most relevant|Write a comment|View more|See who reacted|'
                   r'Follow$|Message$|Hide or report|Downvote|Reply$|Send message|Personal blog$|•$|…$|—+$)')


def sh(a, t=180):
    return subprocess.run(a, capture_output=True, text=True, timeout=t)


def jrun(a, t=180):
    r = sh(a, t)
    try:
        return json.loads(r.stdout)
    except Exception:
        return {}


def sync(tokens="60000"):
    for _ in range(4):
        d = jrun(["bsk", "sync", "--scope", SCOPE, "--json", "--max-tokens", tokens])
        if "vom" in d:
            return d
        time.sleep(2)
    return None


def clean(lines):
    out = []
    for x in lines:
        if NOISE.match(x) or x in ("…", "•"):
            continue
        out.append(x)
    return out


def grab(url, slug, author="", scrolls=10):
    sh(["bsk", "close", "--scope", SCOPE]); time.sleep(2)
    opened = sh(["bsk", "open", "--scope", SCOPE, url, "--max-tokens", "3000"], 240)
    if "error" in opened.stdout[:200]:
        print("open failed:", opened.stdout[:200]); return 1
    time.sleep(10)
    s = sync()
    if not s:
        print("sync failed"); return 1
    vom = s["vom"]
    i = vom.find('dialog "')
    seg = vom[i:] if i >= 0 else vom
    cut = seg.find('article "Comment by')
    head = seg[:cut] if cut > 0 else seg
    text = "\n".join(clean(re.findall(r'StaticText "(.*)"', head)))
    text = re.sub(r"^.{0,40}'s Post\s*\n", "", text)
    text = re.sub(r"^Đỗ Chân Đức\s*\n", "", text)

    comments, seen = [], set()
    def parse(v):
        for m in re.finditer(r'article "Comment by ([^"]+?) (\d+ \w+ ago|\d+ (?:hour|min)s? ago)?"(.*?)(?=article "Comment by|$)', v, re.S):
            body = [x for x in re.findall(r'StaticText "(.*)"', m.group(3))
                    if not re.match(r'^(React|Like|Reply|Hide or report|Downvote|See more|Write a comment|View more)', x)]
            if body:
                k = (m.group(1), body[0][:40])
                if k not in seen:
                    seen.add(k)
                    comments.append({"who": m.group(1), "when": m.group(2) or "", "text": "\n".join(body)})
    parse(vom)
    idle = 0
    for _ in range(scrolls):
        jrun(["bsk", "step", "--scope", SCOPE, "--action", "wheel",
              "--params", json.dumps({"delta_y": 1300}),
              "--observation", s["observation_id"], "--json"])
        time.sleep(1.6)
        s = sync()
        if not s:
            break
        before = len(comments)
        parse(s["vom"])
        idle = idle + 1 if len(comments) == before else 0
        if idle >= 3:
            break
    total = re.search(r'Comment on [^,]+, (\d+) comments', seg)
    author = author or (re.search(r'heading "([^"]+)"', seg).group(1) if re.search(r'heading "([^"]+)"', seg) else "")

    # date: creation_time nearest the pfbid in the raw payload
    mid_m = re.search(r'pfbid[0-9A-Za-z]+', url)
    if not mid_m:
        print("no pfbid in url, skipping date"); mid = url
    else:
        mid = mid_m.group(0)
    html = sh(["bsk", "get-html", "--scope", SCOPE, "--max-bytes", "7000000"], 240).stdout
    iso, best = "", None
    for m in re.finditer(re.escape(mid), html):
        w = html[max(0, m.start() - 90000):m.start() + 90000]
        for ct in re.finditer(r'"creation_time":(\d{9,11})', w):
            d = abs(ct.start() - min(m.start(), 90000))
            if best is None or d < best[0]:
                best = (d, int(ct.group(1)))
    if best:
        iso = datetime.fromtimestamp(best[1], timezone(timedelta(hours=7))).date().isoformat()

    os.makedirs(JOBS, exist_ok=True)
    job = {"slug": slug, "isodate": iso, "url": url, "author": author, "text": text,
           "cover": f"../../assets/bai-viet/{slug}.svg",
           "fb_comment_total": int(total.group(1)) if total else None,
           "comments_read": len(comments)}
    json.dump(job, open(f"{JOBS}/{slug}.json", "w"), ensure_ascii=False, indent=1)
    json.dump(comments, open(f"{JOBS}/{slug}-comments.json", "w"), ensure_ascii=False, indent=1)
    sys.path.insert(0, f"{B}/scripts")
    from gen_covers import make
    open(f"{B}/src/assets/bai-viet/{slug}.svg", "w").write(make(slug))
    sh(["bsk", "close", "--scope", SCOPE])
    print(f"ok {slug}: text={len(text)} chars, iso={iso}, comments={len(comments)}/{job['fb_comment_total']}")
    return 0


if __name__ == "__main__":
    args = sys.argv[1:]
    author = ""
    if "--author" in args:
        k = args.index("--author"); author = args[k + 1]; del args[k:k + 2]
    sys.exit(grab(args[0], args[1], author))
