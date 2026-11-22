#!/usr/bin/env python3
"""Generate a 1200x675 SVG cover per bai-viet slug (site palette).

Four motifs picked by slug hash; all shapes are rect/ellipse/line so nothing
renders with a broken curve. Detail stays inside y=90..555 because
.article-cover crops the top and bottom of the viewBox.
"""
import hashlib, sys

PALETTES = [
    ("#1B0E12", "#8B1538", "#D4A017"),   # crimson / saffron (site default)
    ("#0F0B14", "#3B1E3E", "#C8A24A"),
    ("#0A1016", "#123247", "#B98A2E"),
    ("#120F0A", "#4A2A12", "#D9B45B"),
]


def wrap(title):
    return title


def lotus(bg, mid, gold):
    petals = "".join(
        f'<ellipse cx="600" cy="380" rx="58" ry="{150 - i * 34}" transform="rotate({a} 600 470)" '
        f'fill="{gold}" opacity="{0.30 + i * 0.08:.2f}"/>'
        for i, a in enumerate((-60, -30, 0, 30, 60)))
    return f'''  <rect width="1200" height="675" fill="{bg}"/>
  <rect y="470" width="1200" height="205" fill="{mid}" opacity="0.55"/>
  <ellipse cx="600" cy="300" rx="330" ry="200" fill="{gold}" opacity="0.10"/>
  <g>{petals}</g>
  <ellipse cx="600" cy="252" rx="34" ry="60" fill="{gold}" opacity="0.95"/>
  <ellipse cx="600" cy="470" rx="420" ry="26" fill="{gold}" opacity="0.16"/>
'''


def temple(bg, mid, gold):
    return f'''  <rect width="1200" height="675" fill="{bg}"/>
  <ellipse cx="600" cy="360" rx="300" ry="240" fill="{gold}" opacity="0.13"/>
  <rect x="330" y="180" width="540" height="330" rx="8" fill="{mid}" opacity="0.85"/>
  <rect x="470" y="250" width="260" height="260" rx="6" fill="{gold}" opacity="0.22"/>
  <rect x="470" y="250" width="260" height="260" rx="6" fill="none" stroke="{gold}" stroke-width="3" opacity="0.65"/>
  <rect x="286" y="150" width="628" height="34" rx="6" fill="{gold}" opacity="0.75"/>
  <rect x="300" y="500" width="600" height="16" rx="6" fill="{gold}" opacity="0.35"/>
'''


def incense(bg, mid, gold):
    sticks = "".join(
        f'<line x1="{540 + i * 60}" y1="300" x2="{540 + i * 60}" y2="498" stroke="{gold}" '
        f'stroke-width="6" opacity="0.85"/>' for i in range(3))
    smoke = "".join(
        f'<ellipse cx="{540 + i * 60}" cy="{250 - j * 34}" rx="{18 + j * 10}" ry="{10 + j * 5}" '
        f'fill="{gold}" opacity="{0.16 - j * 0.03:.2f}"/>' for i in range(3) for j in range(4))
    return f'''  <rect width="1200" height="675" fill="{bg}"/>
  <ellipse cx="600" cy="260" rx="360" ry="210" fill="{gold}" opacity="0.09"/>
  {smoke}
  {sticks}
  <rect x="430" y="498" width="340" height="34" rx="10" fill="{mid}"/>
  <rect x="430" y="532" width="340" height="10" rx="5" fill="{gold}" opacity="0.30"/>
'''


def moon(bg, mid, gold):
    ripples = "".join(
        f'<ellipse cx="600" cy="{470 + j * 26}" rx="{380 - j * 62}" ry="{9 - j * 1.4:.0f}" fill="none" '
        f'stroke="{gold}" stroke-width="2" opacity="{0.5 - j * 0.1:.2f}"/>' for j in range(5))
    return f'''  <rect width="1200" height="675" fill="{bg}"/>
  <rect y="440" width="1200" height="235" fill="{mid}" opacity="0.6"/>
  <circle cx="600" cy="250" r="96" fill="{gold}" opacity="0.9"/>
  <circle cx="640" cy="222" r="96" fill="{bg}" opacity="0.55"/>
  {ripples}
'''

MOTIFS = [lotus, temple, incense, moon]


def make(slug, title=""):
    h = hashlib.sha256(slug.encode()).digest()
    bg, mid, gold = PALETTES[h[0] % len(PALETTES)]
    body = MOTIFS[h[1] % len(MOTIFS)](bg, mid, gold)
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675">\n'
            f'<!-- motif {h[1] % len(MOTIFS)} · {slug} -->\n{body}</svg>\n')


if __name__ == "__main__":
    svg = make("thu-nghiem")
    assert svg.startswith("<svg") and 'viewBox="0 0 1200 675"' in svg
    for m in MOTIFS:
        s = m("#1B0E12", "#8B1538", "#D4A017")
        assert "nan" not in s and "None" not in s and 'y="600"' not in s
    print("ok", len(MOTIFS), "motifs")
