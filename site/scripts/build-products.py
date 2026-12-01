# Fase A4 — ilustrações dos produtos (cartões "Mimos selecionados") e das cenas do slider.
# Traço preto + laranja do site, fundos pastel como os cartões originais, grão leve.
# Os textos dos rótulos usam as letras do logo TIU 26 (lidas do index.html), então não dependem de fonte.
# Saída: public/assets/tiu/*.svg      Rodar: python scripts/build-products.py
import math
import os
import random
import re

OUT = "public/assets/tiu"
os.makedirs(OUT, exist_ok=True)

INK = "#1d1d1b"
OR = "#ff5400"
OR2 = "#ff8a4c"
WH = "#ffffff"
KIBBLE = "#c8642b"
BLUE = "#1a54e4"
LW = 9  # espessura do contorno (em 1000 unidades)

html = open("index.html", encoding="utf-8").read()
nav = re.search(r'<div class="logo-svg w-embed">\s*<svg [^>]*viewBox="0 0 ([\d.]+) 28"(.*?)</svg>', html, re.S)
LOGO_W = float(nav.group(1))
LOGO_PATHS = re.findall(r'<path d="([^"]+)"', nav.group(2))  # T, I, U, 2, 6


def logo(x, y, h, color, parts=None):
    """Logo TIU 26 (ou só algumas letras) com altura h, canto superior esquerdo em (x, y)."""
    s = h / 28
    ds = LOGO_PATHS if parts is None else [LOGO_PATHS[i] for i in parts]
    return "".join(f'<path d="{d}" fill="{color}" fill-rule="evenodd" transform="translate({x} {y}) scale({s:.4f})"/>' for d in ds)


def o(fill, extra=""):
    return f'fill="{fill}" stroke="{INK}" stroke-width="{LW}" stroke-linejoin="round" stroke-linecap="round" {extra}'


def paw(cx, cy, r, color, stroke=True):
    st = o(color) if stroke else f'fill="{color}"'
    toes = [(-0.95, -0.9), (-0.35, -1.35), (0.35, -1.35), (0.95, -0.9)]
    t = "".join(f'<ellipse cx="{cx + dx * r:.1f}" cy="{cy + dy * r:.1f}" rx="{r * 0.32:.1f}" ry="{r * 0.4:.1f}" {st}/>' for dx, dy in toes)
    pad = f'<path d="M{cx - r * 0.75} {cy + r * 0.25} C{cx - r * 0.8} {cy - r * 0.55} {cx + r * 0.8} {cy - r * 0.55} {cx + r * 0.75} {cy + r * 0.25} C{cx + r * 0.7} {cy + r * 0.75} {cx - r * 0.7} {cy + r * 0.75} {cx - r * 0.75} {cy + r * 0.25} Z" {st}/>'
    return t + pad


def bone(cx, cy, length, width, angle, color, stroke=True):
    st = o(color) if stroke else f'fill="{color}"'
    L, w = length / 2, width / 2
    r = w * 0.95
    d = (f"M{-L + r * 0.6} {-w * 0.55} L{L - r * 0.6} {-w * 0.55} "
         f"A{r} {r} 0 1 1 {L + r * 0.35} {0} A{r} {r} 0 1 1 {L - r * 0.6} {w * 0.55} "
         f"L{-L + r * 0.6} {w * 0.55} A{r} {r} 0 1 1 {-L - r * 0.35} {0} A{r} {r} 0 1 1 {-L + r * 0.6} {-w * 0.55} Z")
    return f'<path d="{d}" {st} transform="translate({cx} {cy}) rotate({angle})"/>'


def kibble(cx, cy, r, angle):
    return (f'<path d="M{-r} 0 C{-r} {-r * 0.9} {r} {-r * 0.9} {r} 0 C{r} {r * 0.8} {-r} {r * 0.8} {-r} 0 Z" {o(KIBBLE)} '
            f'transform="translate({cx} {cy}) rotate({angle})"/><circle cx="{cx - r * 0.2:.1f}" cy="{cy - r * 0.15:.1f}" r="{r * 0.18:.1f}" fill="{INK}" opacity=".35"/>')


def bubble(cx, cy, r):
    return (f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{WH}" fill-opacity=".55" stroke="{INK}" stroke-width="{LW * 0.7}"/>'
            f'<path d="M{cx - r * 0.55} {cy - r * 0.1} A{r * 0.6} {r * 0.6} 0 0 1 {cx - r * 0.1} {cy - r * 0.55}" fill="none" stroke="{INK}" stroke-width="{LW * 0.6}" stroke-linecap="round"/>')


def lines(x, y, w, n, gap, color=INK):
    return "".join(f'<path d="M{x} {y + i * gap} L{x + w * (1 if i % 2 == 0 else 0.7)} {y + i * gap}" stroke="{color}" stroke-width="{LW}" stroke-linecap="round"/>' for i in range(n))


GRAIN = """<filter id="g" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="5" result="n"/>
  <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.1 0 0 0 -0.7" result="d"/>
  <feComposite in="d" in2="SourceGraphic" operator="in" result="gr"/>
  <feBlend in="SourceGraphic" in2="gr" mode="multiply"/>
</filter>"""


def svg(w, h, bg, body, grain=True, zoom=1.0):
    """body é desenhado num espaço 1000x1000 centralizado e escalado para caber em w x h (zoom > 1 aproxima)."""
    s = min(w, h) / 1000 * zoom
    tx, ty = (w - 1000 * s) / 2, (h - 1000 * s) / 2
    f = ' filter="url(#g)"' if grain else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">'
            f'<defs>{GRAIN}</defs><g{f}><rect width="{w}" height="{h}" fill="{bg}"/>'
            f'<g transform="translate({tx:.1f} {ty:.1f}) scale({s:.4f})">{body}</g></g></svg>')


def scatter(fn, n, seed, box=(40, 40, 960, 960), avoid=None):
    rnd = random.Random(seed)
    out, pts = [], []
    tries = 0
    while len(pts) < n and tries < 4000:
        tries += 1
        x, y = rnd.uniform(box[0], box[2]), rnd.uniform(box[1], box[3])
        if avoid and avoid[0] < x < avoid[2] and avoid[1] < y < avoid[3]:
            continue
        if any((x - a) ** 2 + (y - b) ** 2 < 95 ** 2 for a, b in pts):
            continue
        pts.append((x, y))
        out.append(fn(x, y, rnd))
    return "".join(out)


# ---------------- produtos (objeto principal) ----------------
def bag():
    top = "".join(f"L{310 + i * 20} {205 if i % 2 == 0 else 225}" for i in range(21))
    body = f'<path d="M300 240 L700 240 L722 820 Q724 862 682 862 L318 862 Q276 862 278 820 Z" {o(OR)}/>'
    seal = f'<path d="M300 240 L300 215 {top} L700 215 L700 240 Z" {o(OR2)}/>'
    label = f'<rect x="352" y="360" width="296" height="380" rx="26" {o(WH)}/>'
    side = f'<path d="M318 300 L312 820" stroke="{INK}" stroke-width="{LW * 0.6}" opacity=".5"/><path d="M682 300 L688 820" stroke="{INK}" stroke-width="{LW * 0.6}" opacity=".5"/>'
    falling = "".join(kibble(x, y, r, a) for x, y, r, a in [(200, 300, 26, 20), (160, 520, 22, -30), (230, 700, 28, 50), (800, 260, 24, -10), (850, 470, 28, 35), (790, 690, 22, 70), (420, 900, 24, 10), (590, 915, 26, -40), (510, 140, 20, 15)])
    return body + seal + side + label + logo(392, 410, 50, OR) + paw(500, 585, 52, OR) + lines(400, 680, 200, 2, 26) + falling


def jar():
    glass = f'<rect x="320" y="330" width="360" height="520" rx="70" fill="{WH}" fill-opacity=".7" stroke="{INK}" stroke-width="{LW}"/>'
    inside = "".join(bone(x, y, 120, 46, a, "#f1c39b") for x, y, a in [(420, 420, 20), (560, 410, -15), (480, 470, 60), (600, 760, 10), (420, 770, -25), (520, 800, 35)])
    lid = f'<rect x="340" y="255" width="320" height="95" rx="22" {o(OR)}/><path d="M360 285 L640 285 M360 318 L640 318" stroke="{INK}" stroke-width="{LW * 0.6}" opacity=".4"/>'
    band = f'<rect x="320" y="520" width="360" height="190" {o(OR)}/>'
    shine = f'<path d="M355 380 L355 480" stroke="{WH}" stroke-width="18" stroke-linecap="round"/>'
    flying = "".join(bone(x, y, 130, 50, a, "#f1c39b") for x, y, a in [(180, 300, -30), (830, 330, 25), (160, 640, 40), (850, 640, -35), (500, 140, 8), (250, 880, 15), (760, 890, -20)])
    return flying + glass + inside + band + lid + shine + logo(372, 572, 58, WH) + lines(400, 680, 0, 0, 0)


def toys():
    rope = (f'<path d="M150 260 C300 330 360 480 470 560" fill="none" stroke="{INK}" stroke-width="64" stroke-linecap="round"/>'
            f'<path d="M150 260 C300 330 360 480 470 560" fill="none" stroke="{BLUE}" stroke-width="48" stroke-linecap="round" stroke-dasharray="34 26"/>'
            f'<path d="M150 260 C300 330 360 480 470 560" fill="none" stroke="{WH}" stroke-width="48" stroke-linecap="round" stroke-dasharray="26 34" stroke-dashoffset="30"/>'
            f'<circle cx="150" cy="260" r="56" {o(BLUE)}/><circle cx="470" cy="560" r="56" {o(BLUE)}/>')
    ball = (f'<circle cx="610" cy="520" r="220" {o(OR)}/>'
            f'<path d="M430 400 C540 470 540 600 440 660" fill="none" stroke="{WH}" stroke-width="22" stroke-linecap="round"/>'
            f'<path d="M790 380 C680 460 690 600 800 650" fill="none" stroke="{WH}" stroke-width="22" stroke-linecap="round"/>')
    squeak = bone(470, 830, 300, 110, -8, WH)
    stars = "".join(f'<path d="M{x} {y - 30} L{x + 9} {y - 9} L{x + 30} {y} L{x + 9} {y + 9} L{x} {y + 30} L{x - 9} {y + 9} L{x - 30} {y} L{x - 9} {y - 9} Z" fill="{INK}"/>' for x, y in [(850, 220), (200, 760), (880, 820)])
    return rope + ball + squeak + stars


def bed():
    base = f'<ellipse cx="500" cy="640" rx="380" ry="190" {o(OR)}/>'
    rim = f'<ellipse cx="500" cy="590" rx="330" ry="140" {o(OR2)}/>'
    cushion = f'<ellipse cx="500" cy="610" rx="250" ry="92" {o(WH)}/>'
    stitch = f'<ellipse cx="500" cy="610" rx="200" ry="66" fill="none" stroke="{INK}" stroke-width="{LW * 0.6}" stroke-dasharray="18 16" opacity=".5"/>'
    toy = bone(440, 600, 170, 62, -12, "#f1c39b") + f'<circle cx="610" cy="590" r="46" {o(BLUE)}/>'
    zz = "".join(f'<path d="M{x} {y} L{x + s} {y} L{x} {y + s} L{x + s} {y + s}" fill="none" stroke="{INK}" stroke-width="{LW}" stroke-linecap="round" stroke-linejoin="round"/>' for x, y, s in [(650, 300, 46), (720, 220, 60), (810, 130, 76)])
    house = (f'<path d="M140 470 L250 380 L360 470 L360 600 L140 600 Z" {o(WH)}/>'
             f'<path d="M120 485 L250 370 L380 485" fill="none" stroke="{INK}" stroke-width="{LW * 1.6}" stroke-linecap="round" stroke-linejoin="round"/>'
             f'<path d="M215 600 L215 520 A35 35 0 0 1 285 520 L285 600" {o(INK)}/>')
    return house + base + rim + cushion + stitch + toy + zz


def leash():
    rope = f'<path d="M640 420 C760 300 900 360 880 520 C860 680 700 720 760 880 C790 950 880 960 930 1010" fill="none" stroke="{INK}" stroke-width="44" stroke-linecap="round"/><path d="M640 420 C760 300 900 360 880 520 C860 680 700 720 760 880 C790 950 880 960 930 1010" fill="none" stroke="{BLUE}" stroke-width="28" stroke-linecap="round"/>'
    handle = f'<ellipse cx="830" cy="190" rx="90" ry="60" fill="none" stroke="{INK}" stroke-width="44" transform="rotate(-25 830 190)"/><ellipse cx="830" cy="190" rx="90" ry="60" fill="none" stroke="{BLUE}" stroke-width="28" transform="rotate(-25 830 190)"/><path d="M790 245 C760 300 700 340 650 400" fill="none" stroke="{INK}" stroke-width="44" stroke-linecap="round"/><path d="M790 245 C760 300 700 340 650 400" fill="none" stroke="{BLUE}" stroke-width="28" stroke-linecap="round"/>'
    collar = f'<circle cx="430" cy="500" r="200" fill="none" stroke="{INK}" stroke-width="86"/><circle cx="430" cy="500" r="200" fill="none" stroke="{OR}" stroke-width="66"/>'
    holes = "".join(f'<circle cx="{430 + 200 * math.cos(math.radians(a)):.1f}" cy="{500 + 200 * math.sin(math.radians(a)):.1f}" r="9" fill="{INK}"/>' for a in range(200, 300, 22))
    buckle = f'<rect x="580" y="410" width="90" height="120" rx="14" fill="none" stroke="{INK}" stroke-width="22" transform="rotate(20 625 470)"/>'
    ring = f'<circle cx="430" cy="725" r="30" fill="none" stroke="{INK}" stroke-width="14"/>'
    tag = f'<circle cx="430" cy="830" r="96" {o("#ffd34d")}/>' + logo(430 - 49.4 * (70 / 28) / 2 - 2, 830 - 35, 70, INK, parts=[0, 1, 2])
    return handle + rope + collar + holes + buckle + ring + tag


def hygiene():
    bottle = (f'<rect x="250" y="380" width="250" height="470" rx="56" {o(OR)}/>'
              f'<rect x="300" y="300" width="150" height="100" rx="18" {o(WH)}/>'
              f'<path d="M345 300 L345 220 L470 220 L470 255" fill="none" stroke="{INK}" stroke-width="{LW * 2.2}" stroke-linecap="round" stroke-linejoin="round"/>'
              f'<rect x="282" y="500" width="186" height="230" rx="20" {o(WH)}/>')
    drop = f'<path d="M375 615 C350 655 340 680 340 700 A35 35 0 0 0 410 700 C410 680 400 655 375 615 Z" {o("#7fc7ff")}/>'
    brush = (f'<g transform="rotate(-28 690 640)"><rect x="560" y="470" width="270" height="140" rx="70" {o(WH)}/>'
             + "".join(f'<path d="M{590 + i * 26} 470 L{590 + i * 26} 420" stroke="{INK}" stroke-width="10" stroke-linecap="round"/>' for i in range(9))
             + f'<rect x="640" y="600" width="110" height="300" rx="40" {o(BLUE)}/></g>')
    bubbles = "".join(bubble(x, y, r) for x, y, r in [(200, 250, 50), (300, 160, 34), (600, 230, 70), (760, 170, 42), (840, 330, 58), (170, 650, 40), (820, 860, 46), (130, 880, 30)])
    return bottle + logo(300, 535, 40, OR) + drop + brush + bubbles


PRODUCTS = [
    # slug, desenho, fundo do cartão, cor da pincelada (hover), fundo do hover, item do padrão, ícone
    ("racao", bag, "#d9f2e3", "#ff5400", "#ff5400", "kibble", "bowl"),
    ("petiscos", jar, "#fde1e4", "#1a54e4", "#1a54e4", "bone", "bone"),
    ("brinquedos", toys, "#dbe6fc", "#f25525", "#f25525", "ball", "ball"),
    ("camas", bed, "#fde6d4", "#7b4bd6", "#7b4bd6", "zz", "bed"),
    ("coleiras", leash, "#ebe0f7", "#153fe3", "#153fe3", "tag", "collar"),
    ("higiene", hygiene, "#fbf1c7", "#18a86b", "#18a86b", "bubble", "drop"),
]


def pattern(kind, seed):
    def item(x, y, rnd):
        a = rnd.uniform(-40, 40)
        if kind == "kibble":
            return kibble(x, y, rnd.uniform(18, 28), a) if rnd.random() < 0.7 else paw(x, y, 26, WH)
        if kind == "bone":
            return bone(x, y, 100, 40, a, WH)
        if kind == "ball":
            return (f'<circle cx="{x:.0f}" cy="{y:.0f}" r="34" {o(WH)}/>'
                    f'<path d="M{x - 22:.0f} {y - 22:.0f} C{x - 6:.0f} {y - 8:.0f} {x - 6:.0f} {y + 8:.0f} {x - 22:.0f} {y + 22:.0f} M{x + 22:.0f} {y - 22:.0f} C{x + 6:.0f} {y - 8:.0f} {x + 6:.0f} {y + 8:.0f} {x + 22:.0f} {y + 22:.0f}" fill="none" stroke="#f25525" stroke-width="6" stroke-linecap="round"/>')
        if kind == "zz":
            return f'<path d="M{x:.0f} {y:.0f} L{x + 40:.0f} {y:.0f} L{x:.0f} {y + 40:.0f} L{x + 40:.0f} {y + 40:.0f}" fill="none" stroke="{WH}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>' if rnd.random() < 0.6 else paw(x, y, 24, WH)
        if kind == "tag":
            return f'<circle cx="{x:.0f}" cy="{y:.0f}" r="36" {o("#ffd34d")}/>' + logo(x - 24, y - 15, 30, INK, parts=[0, 1, 2])
        return bubble(x, y, rnd.uniform(20, 42))
    return scatter(item, 42 if kind == "bone" else 80, seed, box=(-20, -20, 1020, 1020))


def icon(kind, bg):
    s = {
        "bowl": f'<path d="M260 470 L740 470 C730 640 640 720 500 720 C360 720 270 640 260 470 Z" fill="{WH}"/>' + "".join(f'<circle cx="{x}" cy="{y}" r="34" fill="{WH}"/>' for x, y in [(400, 420), (480, 395), (560, 420), (620, 440), (340, 445)]),
        "bone": bone(500, 500, 420, 150, -30, WH, stroke=False),
        "ball": f'<circle cx="500" cy="500" r="230" fill="{WH}"/><path d="M330 360 C450 440 450 570 330 650" fill="none" stroke="{bg}" stroke-width="34" stroke-linecap="round"/><path d="M670 360 C550 440 550 570 670 650" fill="none" stroke="{bg}" stroke-width="34" stroke-linecap="round"/>',
        "bed": f'<ellipse cx="500" cy="560" rx="290" ry="140" fill="{WH}"/><ellipse cx="500" cy="530" rx="190" ry="70" fill="{bg}"/>',
        "collar": f'<circle cx="500" cy="450" r="190" fill="none" stroke="{WH}" stroke-width="70"/><circle cx="500" cy="720" r="80" fill="{WH}"/>',
        "drop": f'<path d="M500 230 C430 350 330 450 330 560 A170 170 0 0 0 670 560 C670 450 570 350 500 230 Z" fill="{WH}"/>',
    }[kind]
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><rect width="1000" height="1000" fill="{bg}"/>{s}</svg>'


written = []
for slug, draw, bg, brush, hover_bg, pat, ic in PRODUCTS:
    open(f"{OUT}/produto-{slug}.svg", "w", encoding="utf-8").write(svg(1300, 1666, bg, draw(), zoom=1.12))
    open(f"{OUT}/produto-{slug}-hover.svg", "w", encoding="utf-8").write(svg(1300, 1747, hover_bg, pattern(pat, sum(map(ord, slug))), grain=True))
    open(f"{OUT}/icone-{slug}.svg", "w", encoding="utf-8").write(icon(ic, brush))
    written += [f"produto-{slug}.svg", f"produto-{slug}-hover.svg", f"icone-{slug}.svg"]


# ---------------- slider (6 quadrados) ----------------
def tub():
    t = (f'<path d="M150 480 L850 480 L800 760 Q790 800 740 800 L260 800 Q210 800 200 760 Z" {o(WH)}/>'
         f'<rect x="120" y="440" width="760" height="60" rx="30" {o(OR)}/>'
         f'<path d="M260 800 L240 870 M740 800 L760 870" stroke="{INK}" stroke-width="{LW * 2}" stroke-linecap="round"/>'
         f'<path d="M780 440 L780 250 Q780 200 730 200 L680 200" fill="none" stroke="{INK}" stroke-width="{LW * 2.4}" stroke-linecap="round"/>')
    b = "".join(bubble(x, y, r) for x, y, r in [(260, 400, 70), (380, 360, 90), (520, 390, 80), (640, 350, 60), (300, 260, 40), (470, 230, 55), (610, 220, 36), (180, 330, 34), (700, 420, 44)])
    duck = f'<ellipse cx="660" cy="400" rx="70" ry="45" {o("#ffd34d")}/><circle cx="700" cy="340" r="40" {o("#ffd34d")}/><path d="M735 340 L775 350 L735 362 Z" {o(OR)}/><circle cx="708" cy="332" r="6" fill="{INK}"/>'
    drops = "".join(f'<path d="M{x} {y} C{x - 10} {y + 18} {x - 14} {y + 28} {x - 14} {y + 36} A14 14 0 0 0 {x + 14} {y + 36} C{x + 14} {y + 28} {x + 10} {y + 18} {x} {y} Z" {o("#7fc7ff")}/>' for x, y in [(680, 250), (700, 310)])
    return t + b + duck + drops


def stetho():
    heart = "M500 820 C300 690 200 560 200 430 C200 320 280 250 370 250 C430 250 475 285 500 330 C525 285 570 250 630 250 C720 250 800 320 800 430 C800 560 700 690 500 820 Z"
    return (f'<path d="{heart}" fill="none" stroke="{INK}" stroke-width="56" stroke-linejoin="round"/><path d="{heart}" fill="none" stroke="{OR}" stroke-width="36" stroke-linejoin="round"/>'
            f'<circle cx="500" cy="820" r="70" {o(WH)}/><circle cx="500" cy="820" r="32" {o("#d8dde3")}/>'
            f'<circle cx="370" cy="250" r="24" {o(INK)}/><circle cx="630" cy="250" r="24" {o(INK)}/>' + paw(500, 520, 70, WH))


def bowl():
    k = "".join(kibble(x, y, r, a) for x, y, r, a in [(380, 470, 30, 10), (450, 440, 32, -20), (530, 450, 30, 30), (610, 470, 28, -5), (420, 500, 30, 60), (500, 490, 34, 15), (580, 505, 30, -40), (660, 500, 26, 20), (340, 505, 26, 45)])
    b = f'<path d="M220 520 L780 520 C770 720 660 800 500 800 C340 800 230 720 220 520 Z" {o(OR)}/><rect x="200" y="500" width="600" height="50" rx="25" {o(OR2)}/>' + logo(500 - 100.59 * 2.2 / 2, 620, 62, WH)
    return k + b + kibble(220, 300, 26, 30) + kibble(790, 330, 30, -20) + kibble(700, 220, 22, 10)


def grooming():
    blade = lambda x2, y2: (f'<path d="M500 560 L{x2} {y2}" stroke="{INK}" stroke-width="58" stroke-linecap="round"/>'
                            f'<path d="M500 560 L{x2} {y2}" stroke="{WH}" stroke-width="38" stroke-linecap="round"/>')
    ring = lambda cx, cy: (f'<path d="M500 560 L{cx} {cy - 70}" stroke="{INK}" stroke-width="40" stroke-linecap="round"/>'
                           f'<circle cx="{cx}" cy="{cy}" r="78" fill="none" stroke="{INK}" stroke-width="54"/>'
                           f'<circle cx="{cx}" cy="{cy}" r="78" fill="none" stroke="{OR}" stroke-width="34"/>')
    sc = blade(330, 170) + blade(690, 190) + ring(390, 700) + ring(610, 700) + f'<circle cx="500" cy="560" r="20" {o(INK)}/>'
    comb = f'<g transform="rotate(-8 500 880)"><rect x="250" y="840" width="500" height="70" rx="20" {o(BLUE)}/>' + "".join(f'<path d="M{275 + i * 30} 912 L{275 + i * 30} 970" stroke="{INK}" stroke-width="12" stroke-linecap="round"/>' for i in range(16)) + "</g>"
    tufts = "".join(f'<path d="M{x} {y} C{x + 20} {y - 30} {x + 50} {y - 20} {x + 60} {y - 50}" fill="none" stroke="{INK}" stroke-width="{LW}" stroke-linecap="round"/>' for x, y in [(160, 200), (780, 160), (820, 560), (120, 560)])
    return tufts + sc + comb


def big_bone():
    return (bone(500, 500, 620, 220, -25, WH) + f'<g transform="rotate(-25 500 500)">' + logo(500 - 100.59 * 56 / 28 / 2, 472, 56, OR) + '</g>'
            + paw(150, 160, 44, WH) + paw(860, 850, 50, WH))


def paws_tag():
    trail = "".join(paw(x, y, 34, WH, stroke=True) for x, y in [(150, 850), (260, 760), (230, 620), (350, 540), (330, 400), (450, 330)])
    tag = f'<circle cx="680" cy="560" r="190" {o("#ffd34d")}/><circle cx="680" cy="400" r="22" fill="none" stroke="{INK}" stroke-width="12"/>' + logo(680 - 100.59 * 3.2 / 2, 520, 90, INK)
    return trail + tag


SLIDES = [("banho", tub, "#cfe9fb"), ("clinica", stetho, "#d9f2e3"), ("racao", bowl, "#dbe6fc"),
          ("tosa", grooming, "#fbf1c7"), ("petisco", big_bone, "#ff5400"), ("tag", paws_tag, "#ebe0f7")]
for slug, draw, bg in SLIDES:
    open(f"{OUT}/slide-{slug}.svg", "w", encoding="utf-8").write(svg(1100, 1100, bg, draw()))
    written.append(f"slide-{slug}.svg")

print(len(written), "arquivos em", OUT)
