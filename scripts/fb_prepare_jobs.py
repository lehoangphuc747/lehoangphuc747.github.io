#!/usr/bin/env python3
"""Turn harvested posts into per-article job files + covers.

- drops posts already covered by an existing bai-viet article (8-gram overlap)
- assigns a slug, isodate, cover path
- writes data/fb-harvest/jobs/<slug>.json and src/assets/bai-viet/<slug>.svg
"""
import json, os, re, sys, unicodedata

BASE = "/run/media/phuclee/Cloud/A Web/PhucPhatPhap"
CONTENT = os.path.join(BASE, "src/content/bai-viet")
ASSETS = os.path.join(BASE, "src/assets/bai-viet")
HARVEST = os.path.join(BASE, "data/fb-harvest/tamdepcuocsongdep_posts.json")
JOBS = os.path.join(BASE, "data/fb-harvest/jobs")
TODAY = (2026, 11, 22)
MONTHS = {m: i for i, m in enumerate(
    "January February March April May June July August September October November December".split(), 1)}
sys.path.insert(0, os.path.join(BASE, "scripts"))
from gen_covers import make as make_cover  # noqa: E402


def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = s.replace("đ", "d")
    return re.sub(r"[^a-z0-9 ]+", " ", s)


def shingles(text, n=8):
    words = norm(text).split()
    return {" ".join(words[i:i + n]) for i in range(max(0, len(words) - n + 1))}


def isodate(label):
    label = label.strip()
    m = re.match(r"(\d+) (min|hour|day|days|week|weeks)s? ago", label)
    if m:
        from datetime import date, timedelta
        n = int(m.group(1))
        unit = m.group(2)
        d = timedelta(minutes=n) if unit == "min" else timedelta(hours=n) if unit == "hour" else \
            timedelta(days=n) if unit.startswith("day") else timedelta(weeks=n)
        return (date(*TODAY) - d).isoformat()
    m = re.match(r"([A-Z][a-z]+) (\d+)(?:, (\d{4}))?", label)
    if m:
        y = int(m.group(3)) if m.group(3) else TODAY[0]
        return f"{y:04d}-{MONTHS[m.group(1)]:02d}-{int(m.group(2)):02d}"
    return ""


def slugify(text, used):
    words = norm(text).split()[:12]
    slug = "-".join(words)[:70].strip("-")
    base, i = slug, 2
    while slug in used or os.path.exists(os.path.join(CONTENT, slug + ".md")):
        slug = f"{base}-{i}"
        i += 1
    used.add(slug)
    return slug


def main():
    store = list({p["url"]: p for p in json.load(open(HARVEST)) if p.get("url")}.values())
    corpus = {}
    for f in os.listdir(CONTENT):
        if f.endswith(".md"):
            corpus[f[:-3]] = shingles(open(os.path.join(CONTENT, f), errors="ignore").read())
    os.makedirs(JOBS, exist_ok=True)
    used, kept, dropped = set(), [], []
    for p in store:
        sh = shingles(p["text"])
        if not sh:
            continue
        best = max(((len(sh & c) / len(sh), s) for s, c in corpus.items()), default=(0, None))
        if best[0] > 0.12:
            dropped.append((p["date"], best[1], round(best[0], 2)))
            continue
        head = next((ln for ln in p["text"].splitlines()
                     if len(ln) > 25 and "Bùi Tuấn Sơn" not in ln and ln.strip() != "Favorites"), p["preview"])
        p["slug"] = slugify(head, used)
        p["isodate"] = isodate(p["date"])
        p["cover"] = f"../../assets/bai-viet/{p['slug']}.svg"
        open(os.path.join(ASSETS, p["slug"] + ".svg"), "w").write(make_cover(p["slug"]))
        json.dump(p, open(os.path.join(JOBS, p["slug"] + ".json"), "w"), ensure_ascii=False, indent=1)
        kept.append(p)
    print(f"harvested={len(store)} kept={len(kept)} already-on-site={len(dropped)}")
    for d in dropped:
        print("  dup:", d)
    return kept


if __name__ == "__main__":
    kept = main()
    json.dump(kept, open(os.path.join(BASE, "data/fb-harvest/missing.json"), "w"), ensure_ascii=False, indent=1)
