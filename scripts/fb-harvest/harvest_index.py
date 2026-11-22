#!/usr/bin/env python3
"""Harvest tamdepcuocsongdep timeline post index (date + preview) via bsk VOM.

Idempotent: merges into the existing JSON so a killed run keeps its progress.
Stops once it reaches posts from before 2025-06 (already covered on the site).
"""
import json, os, re, subprocess, sys, time

SCOPE = "fbh"
OUT = "/run/media/phuclee/Cloud/A Web/PhucPhatPhap/data/fb-harvest/tamdepcuocsongdep_index.json"
MONTHS = {m: i for i, m in enumerate(
    "January February March April May June July August September October November December".split(), 1)}
STOP = (2025, 6)


def sh(args, t=120):
    return subprocess.run(args, capture_output=True, text=True, timeout=t)


def sync():
    for _ in range(4):
        r = sh(["bsk", "sync", "--scope", SCOPE, "--json", "--max-tokens", "30000"])
        try:
            return json.loads(r.stdout)
        except Exception:
            time.sleep(2)
    return None


DATE_RE = re.compile(r'link "((\d+) (?:min|hour|day|days|week|weeks)s? ago|[A-Z][a-z]+ (\d+)(?:, (\d{4}))?(?: at \d+:\d+ ?[AP]M)?)"')
PREV_RE = re.compile(r'See more" \[ctx: (.*?)\]')

posts = {}


def load():
    if os.path.exists(OUT):
        for r in json.load(open(OUT)):
            posts[(r["date"], r["preview"][:50])] = r


def year_of(label):
    """FB omits the year for current-year posts."""
    m = re.search(r', (\d{4})', label)
    if m:
        return int(m.group(1))
    if "ago" in label:
        return 2026
    return 2026


def too_old(label):
    m = re.match(r'([A-Z][a-z]+) \d+', label)
    if not m:
        return False
    return (year_of(label), MONTHS.get(m.group(1), 12)) < STOP


def scrape(vom, stop_flag):
    new = 0
    for m in re.finditer(r'feed "(?:Other posts|Pinned post)', vom):
        seg = vom[m.start():m.start() + 5000]
        d = DATE_RE.search(seg)
        p = PREV_RE.search(seg)
        if not d:
            continue
        label = d.group(1)
        prev = (p.group(1).strip() if p else "")
        k = (label, prev[:50])
        if k not in posts:
            posts[k] = {"date": label, "preview": prev}
            new += 1
        if too_old(label):
            stop_flag[0] = True
    return new


def save():
    json.dump(list(posts.values()), open(OUT, "w"), ensure_ascii=False, indent=1)


def main(rounds=400, dy=4000):
    load()
    stop = [False]
    s = sync()
    if not s:
        print("sync failed"); return 1
    scrape(s["vom"], stop)
    for i in range(rounds):
        r = sh(["bsk", "step", "--scope", SCOPE, "--action", "wheel",
                "--params", json.dumps({"delta_y": dy}),
                "--observation", s["observation_id"], "--json"])
        try:
            ok = json.loads(r.stdout).get("ok")
        except Exception:
            ok = False
        if not ok:
            time.sleep(3)
            s = sync()
            if not s:
                break
            continue
        time.sleep(1.8)
        s = sync()
        if not s:
            break
        n = scrape(s["vom"], stop)
        if i % 10 == 0 or n:
            print(f"round {i+1}: +{n} total={len(posts)}", flush=True)
            save()
        if stop[0]:
            print("reached pre-2025-06 posts, stopping"); break
    save()
    print("saved", len(posts), OUT)
    return 0


if __name__ == "__main__":
    sys.exit(main(int(sys.argv[1]) if len(sys.argv) > 1 else 400))
