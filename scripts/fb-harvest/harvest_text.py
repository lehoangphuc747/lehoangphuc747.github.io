#!/usr/bin/env python3
"""Harvest full post text from the timeline by expanding "See more" in place
(no dialog, no navigation — the page state survives, which the date-link click
does not). Permalinks are not exposed by this path; articles cite the page.

Resumable: merges into tamdepcuocsongdep_text.json keyed by date+preview.
"""
import json, os, re, subprocess, sys, time

SCOPE = "fbh"
BASE = "/run/media/phuclee/Cloud/A Web/PhucPhatPhap/data/fb-harvest"
OUT = os.path.join(BASE, "tamdepcuocsongdep_text.json")
URL = "https://www.facebook.com/tamdepcuocsongdep/"
BLOCK_RE = re.compile(r'feed "(?:Other posts|Pinned post)')
NOISE = re.compile(
    r"^(React|Share|Comment|Like|Actions for|No photo description|Shared post|Facebook$|"
    r"All reactions|Most relevant|Write a comment|View more|See who reacted|Follow$|Message$|"
    r"Hide or report|Downvote|Reply$|Filters$|Pinned post$|Favorites$|See more$)")


def sh(a, t=180):
    return subprocess.run(a, capture_output=True, text=True, timeout=t)


def jrun(a, t=180):
    r = sh(a, t)
    try:
        return json.loads(r.stdout)
    except Exception:
        return {"_err": (r.stdout or r.stderr)[:200]}


def ok(j):
    return bool(j) and "error" not in j and "code" not in j and "_err" not in j


def sync():
    for _ in range(4):
        j = jrun(["bsk", "sync", "--scope", SCOPE, "--json", "--max-tokens", "30000"])
        if "vom" in j:
            return j
        time.sleep(2)
    return None


def blocks(vom):
    out = []
    for m in BLOCK_RE.finditer(vom):
        seg = vom[m.start():m.start() + 9000]
        d = re.search(r'(@e\d+) link "((?:\d+ (?:min|hour|day|days|week|weeks)s? ago|[A-Z][a-z]+ \d+(?:, \d{4})?))"', seg)
        p = re.search(r'See more" \[ctx: (.*?)\]', seg)
        sm = re.search(r'(@e\d+) button "See more"', seg)
        if d:
            out.append({"ref": d.group(1), "date": d.group(2),
                        "preview": (p.group(1) if p else "").strip(),
                        "see_more": sm.group(1) if sm else None, "seg": seg})
    return out


def post_text(seg):
    """StaticText lines of one post block, minus chrome."""
    lines = []
    for m in re.finditer(r'StaticText "(.*)"', seg):
        v = m.group(1).replace("Other posts ", "").replace("Pinned post ", "")
        if NOISE.match(v) or v in ("…", "Bùi Tuấn Sơn", "•"):
            continue
        if v == "Shared post" or "limited who can comment" in v:
            break   # end of this post; the block window can overrun into the next one
        lines.append(v)
    return "\n".join(lines)


def ensure(s):
    for _ in range(3):
        if s and blocks(s["vom"]):
            return s
        sh(["bsk", "close", "--scope", SCOPE]); time.sleep(3)
        sh(["bsk", "open", "--scope", SCOPE, URL, "--max-tokens", "100"], 240)
        time.sleep(15)
        s = sync()
    return s


def main(max_posts=120, dy=2400):
    store = json.load(open(OUT)) if os.path.exists(OUT) else {}
    s = ensure(sync())
    if not s:
        print("sync failed"); return 1
    got, fails = 0, 0
    for i in range(500):
        cands = [b for b in blocks(s["vom"])
                 if not any(k.startswith(b["date"] + "|" + b["preview"][:40]) for k in store)]
        if cands:
            b = cands[-1]
            if b["see_more"]:
                c = jrun(["bsk", "click", "--scope", SCOPE, b["see_more"],
                          "--observation", s["observation_id"], "--json"])
                if not ok(c):
                    fails += 1
                    print("expand fail", b["date"], str(c)[:80], flush=True)
                    if fails > 15:
                        return 1
                    time.sleep(2)
                    continue
                time.sleep(1.2)
                s = sync()
                if not s:
                    return 1
                again = [x for x in blocks(s["vom"]) if x["date"] == b["date"]]
                if again:
                    b = again[-1]
            text = post_text(b["seg"])
            if text:
                key = f'{b["date"]}|{text[:60].replace(chr(10), " ")}'
                store[key] = {"date": b["date"], "preview": b["preview"], "text": text}
                got += 1
                json.dump(store, open(OUT, "w"), ensure_ascii=False, indent=1)
                print(f"[{got}] {b['date']} chars={len(text)}", flush=True)
                if got >= max_posts:
                    print("reached max_posts"); return 0
        r = jrun(["bsk", "step", "--scope", SCOPE, "--action", "wheel",
                  "--params", json.dumps({"delta_y": dy}),
                  "--observation", s["observation_id"], "--json"])
        if not ok(r):
            time.sleep(2)
        time.sleep(1.5)
        s = sync()
        if not s:
            print("sync lost"); return 1
    print("done", len(store))
    return 0


if __name__ == "__main__":
    sys.exit(main(int(sys.argv[1]) if len(sys.argv) > 1 else 120))
