#!/usr/bin/env python3
"""Cào phụ đề (transcript) kênh DINGLANG FOOD AND HORROR bằng yt-dlp.

- Đọc danh sách video từ _index.tsv (cột 1 = id).
- Bỏ qua video đã có file .vtt.
- Thử lần lượt vi-orig → vi → vi-en → en-orig → en, dừng ở ngôn ngữ đầu tiên
  có phụ đề (mỗi video chỉ giữ 1 file .vtt).
- Gặp 429 thì nghỉ dài rồi thử lại; hết lượt mà vẫn 429 thì đánh dấu "throttled"
  (KHÔNG phải "nosubs") để lượt sau cào tiếp.
- Ghi trạng thái vào _status.tsv: id<TAB>status<TAB>file|detail
"""
import os, subprocess, time

BASE = os.path.dirname(os.path.abspath(__file__))
INDEX = os.path.join(BASE, "_index.tsv")
STATUS = os.path.join(BASE, "_status.tsv")
LANGS = ["vi-orig", "vi", "en"]
SLEEP_BETWEEN = 15
ATTEMPTS = 5


def ids():
    with open(INDEX, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            vid = line.split("\\t")[0].split("\t")[0].strip()
            if len(vid) == 11:
                yield vid


def existing(vid):
    return [f for f in os.listdir(BASE) if f.startswith(vid + ".") and f.endswith(".vtt")]


def run(vid, lang):
    cmd = [
        "yt-dlp", "--skip-download", "--write-subs", "--write-auto-subs",
        "--sub-langs", lang, "--sub-format", "vtt", "--no-warnings",
        "--no-progress", "--retries", "2", "--sleep-requests", "1",
        "-o", os.path.join(BASE, "%(id)s"), f"https://youtu.be/{vid}",
    ]
    return subprocess.run(cmd, capture_output=True, text=True, timeout=240)


def crawl(vid):
    throttled = False
    for f in os.listdir(BASE):  # dọn file tải dở của lần trước
        if f.startswith(vid) and f.endswith(".part"):
            os.remove(os.path.join(BASE, f))
    for attempt in range(ATTEMPTS):
        for lang in LANGS:
            r = run(vid, lang)
            files = existing(vid)
            if files:
                return "ok", files[0]
            err = r.stderr or ""
            if "429" in err or "Too Many Requests" in err:
                throttled = True
            elif "There are no subtitles" not in err and r.returncode != 0:
                return "error", err.strip().splitlines()[-1][:160]
        if throttled:  # bị chặn thì nghỉ ngắn rồi thử lại cả danh sách
            time.sleep(30 + 20 * attempt)
    return ("throttled" if throttled else "nosubs"), ""


def main():
    todo = [v for v in ids() if not existing(v)]
    print(f"tổng video: {sum(1 for _ in ids())}, cần cào: {len(todo)}", flush=True)
    stat = open(STATUS, "a", encoding="utf-8")
    ok = nosubs = err = throttled = 0
    for i, vid in enumerate(todo, 1):
        st, detail = crawl(vid)
        stat.write(f"{vid}\t{st}\t{detail}\n")
        stat.flush()
        ok += st == "ok"; nosubs += st == "nosubs"; err += st == "error"; throttled += st == "throttled"
        if i % 25 == 0 or st != "ok":
            print(f"[{i}/{len(todo)}] ok={ok} nosubs={nosubs} throttled={throttled} err={err} last={vid}:{st}", flush=True)
        time.sleep(SLEEP_BETWEEN)
    print(f"XONG: ok={ok} nosubs={nosubs} throttled={throttled} err={err}", flush=True)
    stat.close()


if __name__ == "__main__":
    main()
