"""
viet_bai_helper.py — Helper for the viet-bai skill.

Commands:
    download <url> --output <path>   Download Vietnamese subtitles from YouTube.
    clean <srt_path> --output <txt_path>  Clean SRT into readable paragraphs.

Usage examples:
    python viet_bai_helper.py download https://youtu.be/xxx --output transcript.vi.srt
    python viet_bai_helper.py clean transcript.vi.srt --output transcript.vi.txt
"""

import sys
import os
import re
import subprocess
import argparse


# ---------------------------------------------------------------------------
# Download subtitles
# ---------------------------------------------------------------------------

def download_subtitles(url: str, output_path: str) -> int:
    """
    Download Vietnamese auto-generated/manual subtitles from YouTube using yt-dlp.
    Returns exit code 0 on success, 1 on failure.
    """
    # Derive the output template (yt-dlp adds the language + extension automatically)
    # We strip .srt extension from output_path and let yt-dlp add it.
    base, _ = os.path.splitext(output_path)

    cmd = [
        "yt-dlp",
        "--write-subs",
        "--write-auto-subs",
        "--sub-langs", "vi",
        "--skip-download",
        "--output", base,
        url,
    ]

    print(f"[viet-bai] Running: {' '.join(cmd)}")
    result = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8")

    if result.returncode != 0:
        print(f"[viet-bai] yt-dlp error:\n{result.stderr}")
        return 1

    # yt-dlp may name the file slightly differently. Look for any .vi.* file.
    output_dir = os.path.dirname(output_path) or "."
    candidates = []
    base_name = os.path.basename(base)
    for fname in os.listdir(output_dir):
        if ".vi." in fname and base_name in fname:
            candidates.append(os.path.join(output_dir, fname))

    if not candidates:
        print("[viet-bai] ⚠️  CẢNH BÁO: Không tìm thấy phụ đề tiếng Việt cho video này.")
        print("[viet-bai] Vui lòng cung cấp transcript thủ công hoặc chọn video khác.")
        return 1

    # Normalise: rename first candidate to the requested output_path
    candidate = candidates[0]
    if candidate != output_path:
        os.replace(candidate, output_path)
        print(f"[viet-bai] Phụ đề đã lưu tại: {output_path}")

    return 0


# ---------------------------------------------------------------------------
# Clean SRT → plain text paragraphs
# ---------------------------------------------------------------------------

def clean_srt(srt_path: str, txt_path: str) -> int:
    """
    Parse an SRT file and produce clean, paragraph-grouped plain text.
    Returns exit code 0 on success, 1 on failure.
    """
    if not os.path.exists(srt_path):
        print(f"[viet-bai] Error: File not found: {srt_path}")
        return 1

    with open(srt_path, "r", encoding="utf-8") as f:
        content = f.read()

    # ── 1. Split SRT blocks ──────────────────────────────────────────────
    blocks = re.split(r"\n\s*\n", content.strip())
    raw_lines: list[str] = []

    for block in blocks:
        lines = [ln.strip() for ln in block.split("\n") if ln.strip()]
        if not lines:
            continue
        if lines[0].isdigit() and len(lines) >= 2 and "-->" in lines[1]:
            text = " ".join(lines[2:])
        else:
            text = " ".join(
                ln for ln in lines
                if not ln.isdigit() and "-->" not in ln
            )
        if text:
            raw_lines.append(text)

    # ── 2. Deduplicate overlapping subtitle segments ─────────────────────
    deduped: list[str] = []
    for text in raw_lines:
        if not deduped:
            deduped.append(text)
            continue

        prev = deduped[-1]

        if text == prev:
            continue
        if text.startswith(prev):
            deduped[-1] = text
            continue
        if text in prev:
            continue

        # Sliding-window overlap merge
        words_prev = prev.split()
        words_text = text.split()
        overlap_found = False
        for i in range(min(len(words_prev), len(words_text)), 0, -1):
            if words_prev[-i:] == words_text[:i]:
                deduped[-1] = " ".join(words_prev + words_text[i:])
                overlap_found = True
                break

        if not overlap_found:
            deduped.append(text)

    # ── 3. Group into paragraphs ─────────────────────────────────────────
    paragraphs: list[str] = []
    current: list[str] = []

    for line in deduped:
        current.append(line)
        word_count = sum(len(s.split()) for s in current)
        ends_sentence = line.endswith((".", "?", "!", "…"))
        if (ends_sentence and word_count > 60) or word_count > 120:
            paragraphs.append(" ".join(current))
            current = []

    if current:
        paragraphs.append(" ".join(current))

    with open(txt_path, "w", encoding="utf-8") as f:
        f.write("\n\n".join(paragraphs))

    print(f"[viet-bai] ✅ Transcript sạch đã lưu tại: {txt_path}")
    return 0


# ---------------------------------------------------------------------------
# CLI entry point
# ---------------------------------------------------------------------------

def main() -> int:
    parser = argparse.ArgumentParser(
        description="viet-bai helper — download & clean Vietnamese YouTube subtitles"
    )
    subparsers = parser.add_subparsers(dest="command")

    # download sub-command
    dl_parser = subparsers.add_parser("download", help="Download subtitles from YouTube")
    dl_parser.add_argument("url", help="YouTube video URL")
    dl_parser.add_argument("--output", required=True, help="Output .srt file path")

    # clean sub-command
    cl_parser = subparsers.add_parser("clean", help="Clean SRT to plain text")
    cl_parser.add_argument("srt_path", help="Input .srt file path")
    cl_parser.add_argument("--output", required=True, help="Output .txt file path")

    args = parser.parse_args()

    if args.command == "download":
        return download_subtitles(args.url, args.output)
    elif args.command == "clean":
        return clean_srt(args.srt_path, args.output)
    else:
        parser.print_help()
        return 1


if __name__ == "__main__":
    sys.exit(main())
