import re
import sys
from pathlib import Path

inputs = [Path(arg) for arg in sys.argv[1:]] or sorted(Path(".").glob("transcript_*.vi.vtt"))

if not inputs:
    print("No transcript_*.vi.vtt files found")
    sys.exit(1)

for inp in inputs:
    out = inp.with_suffix(".txt")
    if not inp.exists():
        print(inp, "missing")
        continue

    lines = []
    for line in inp.read_text(encoding="utf-8").splitlines():
        if (
            "-->" in line
            or line.startswith("WEBVTT")
            or line.startswith("Kind:")
            or line.startswith("Language:")
            or not line.strip()
        ):
            continue
        line = re.sub(r"<[^>]+>", "", line).strip()
        if line and (not lines or line != lines[-1]):
            lines.append(line)
    out.write_text("\n".join(lines), encoding="utf-8")
    print(out, len(lines))
