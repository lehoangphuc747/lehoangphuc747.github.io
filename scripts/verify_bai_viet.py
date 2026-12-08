"""Kiem tra bai viet sinh tu transcript: slug vid [slug vid ...]"""
import json, os, re, sys, yaml

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
meta = {}
for line in open(os.path.join(BASE, "data/transcripts/dinglang/_meta.jsonl"), encoding="utf-8"):
    d = json.loads(line)
    meta[d["id"]] = d

bad = []
pairs = sys.argv[1:]
for slug, vid in zip(pairs[::2], pairs[1::2]):
    txt = open(os.path.join(BASE, "src/content/bai-viet", slug + ".md"), encoding="utf-8").read()
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", txt, re.S)
    fm = yaml.safe_load(m.group(1))
    body = m.group(2)
    ud = meta[vid]["upload_date"]
    want = f"{ud[:4]}-{ud[4:6]}-{ud[6:]}"
    w = len(body.split())
    h = len(re.findall(r"[\uac00-\ud7af]", txt))
    ok = (all(k in fm for k in ("title", "date", "author", "source", "cover", "description", "tags"))
          and 700 <= w <= 1400 and h == 0 and vid in str(fm.get("source"))
          and str(fm.get("date")) == want
          and os.path.exists(os.path.join(BASE, "src/content/bai-viet", str(fm.get("cover", "")))))
    print(f"{slug:35s} w={w:4d} ok={ok}")
    if not ok:
        bad.append(slug)
print("BAD:", bad)
sys.exit(1 if bad else 0)
