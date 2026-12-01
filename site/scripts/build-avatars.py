# Fase A6 — avatares dos depoimentos: retrato do pet de cada tutor, no traço das ilustrações da TIU 26.
# Saída: public/assets/tiu/avatar-*.svg (quadrados; o site recorta em círculo)
# Rodar: python scripts/build-avatars.py   (e troca as fotos no index.html)
import re

INK, WH, PINK = "#1d1d1b", "#ffffff", "#ff8fa3"
LW = 14


def o(fill):
    return f'fill="{fill}" stroke="{INK}" stroke-width="{LW}" stroke-linejoin="round" stroke-linecap="round"'


def eyes(y=470, dx=95, r=24):
    return "".join(f'<circle cx="{500 + s * dx}" cy="{y}" r="{r}" fill="{INK}"/><circle cx="{500 + s * dx + 8}" cy="{y - 8}" r="{r * 0.32:.0f}" fill="{WH}"/>' for s in (-1, 1))


def dog_face(fur, muzzle, ears, extra="", tongue=True, patch=None):
    body = f'<path d="M180 1010 C200 820 330 760 500 760 C670 760 800 820 820 1010 Z" {o(fur)}/>'
    head = f'<ellipse cx="500" cy="510" rx="250" ry="235" {o(fur)}/>'
    pt = f'<path d="{patch}" fill="{muzzle}"/>' if patch else ""
    mz = f'<ellipse cx="500" cy="640" rx="150" ry="110" {o(muzzle)}/>'
    nose = f'<path d="M455 585 C455 560 545 560 545 585 C545 615 515 630 500 630 C485 630 455 615 455 585 Z" fill="{INK}"/>'
    mouth = f'<path d="M500 630 L500 660 M500 660 C480 690 450 690 435 670 M500 660 C520 690 550 690 565 670" fill="none" stroke="{INK}" stroke-width="{LW}" stroke-linecap="round"/>'
    tg = f'<path d="M470 678 C470 740 530 740 530 678 Z" {o(PINK)}/>' if tongue else ""
    return body + ears[0] + head + pt + ears[1] + mz + tg + nose + mouth + eyes() + extra


def floppy(color):
    back = ""
    front = "".join(f'<path d="M{500 + s * 190} 330 C{500 + s * 330} 330 {500 + s * 350} 560 {500 + s * 300} 640 C{500 + s * 270} 690 {500 + s * 200} 650 {500 + s * 195} 560 Z" {o(color)}/>' for s in (-1, 1))
    return back, front


def pointy(color, inner):
    back = "".join(f'<path d="M{500 + s * 120} 330 L{500 + s * 250} 130 L{500 + s * 260} 400 Z" {o(color)}/><path d="M{500 + s * 150} 330 L{500 + s * 235} 200 L{500 + s * 240} 370 Z" fill="{inner}"/>' for s in (-1, 1))
    return back, ""


def poodle():
    fluff = "#fff7ef"
    puffs = "".join(f'<circle cx="{x}" cy="{y}" r="{r}" {o(fluff)}/>' for x, y, r in [(400, 290, 95), (500, 250, 105), (600, 290, 95)])
    ears = "".join(f'<circle cx="{500 + s * 255}" cy="{y}" r="{r}" {o(fluff)}/>' for s in (-1, 1) for y, r in [(470, 95), (590, 85)])
    bow = f'<path d="M560 230 L640 190 L640 270 Z M560 230 L480 190 L480 270 Z" {o("#ff5400")}/><circle cx="560" cy="230" r="22" {o("#ff5400")}/>'
    return (ears + puffs, bow)


def cat_face():
    BK = "#1d1d1b"
    body = f'<path d="M190 1010 C210 830 340 770 500 770 C660 770 790 830 810 1010 Z" {o(BK)}/><path d="M400 1010 C410 880 450 800 500 800 C550 800 590 880 600 1010 Z" fill="{WH}"/>'
    ears = "".join(f'<path d="M{500 + s * 110} 330 L{500 + s * 250} 150 L{500 + s * 270} 420 Z" {o(BK)}/><path d="M{500 + s * 150} 330 L{500 + s * 240} 220 L{500 + s * 248} 380 Z" fill="{PINK}"/>' for s in (-1, 1))
    head = f'<ellipse cx="500" cy="540" rx="275" ry="225" {o(BK)}/>'
    mask = f'<path d="M500 400 C540 470 640 560 640 650 C640 730 570 760 500 760 C430 760 360 730 360 650 C360 560 460 470 500 400 Z" fill="{WH}"/>'
    eyes_c = "".join(f'<ellipse cx="{500 + s * 115}" cy="500" rx="42" ry="34" fill="#c9e86a" stroke="{INK}" stroke-width="10"/><ellipse cx="{500 + s * 115}" cy="500" rx="10" ry="28" fill="{INK}"/>' for s in (-1, 1))
    nose = f'<path d="M475 600 L525 600 L500 630 Z" fill="{PINK}" stroke="{INK}" stroke-width="8" stroke-linejoin="round"/>'
    mouth = f'<path d="M500 630 C490 660 460 665 450 650 M500 630 C510 660 540 665 550 650" fill="none" stroke="{INK}" stroke-width="10" stroke-linecap="round"/>'
    wh = "".join(f'<path d="M{500 + s * 150} {y} L{500 + s * 330} {y + d}" stroke="{WH}" stroke-width="8" stroke-linecap="round"/>' for s in (-1, 1) for y, d in [(620, -20), (650, 10)])
    return body + ears + head + mask + eyes_c + nose + mouth + wh


AVATARS = {
    # tutor: (arquivo original, fundo, desenho)
    "thor": ("Rux.jpg", "#d9f2e3", lambda: dog_face("#e8a54b", "#f6d8a8", floppy("#d38a33"))),
    "mel": ("luiza.jpg", "#fde1e4", lambda: dog_face("#a0582c", WH, floppy("#5a3420"),
                                                     patch="M500 280 C470 400 440 520 430 640 L570 640 C560 520 530 400 500 280 Z")),
    "pipoca": ("Vlad.jpg", "#dbe6fc", lambda: (lambda p: dog_face("#fff7ef", "#fff7ef", (p[0], ""), extra=p[1], tongue=False))(poodle())),
    "frajola": ("Ionut.jpg", "#fbf1c7", cat_face),
    "pacoca": ("Monica.jpg", "#fde6d4", lambda: dog_face("#ff8a3d", "#fff1e0", pointy("#ff8a3d", "#ffc49a"))),
}

html = open("index.html", encoding="utf-8").read()
for name, (orig, bg, draw) in AVATARS.items():
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="800" height="800">'
           f'<rect width="1000" height="1000" fill="{bg}"/>{draw()}</svg>')
    open(f"public/assets/tiu/avatar-{name}.svg", "w", encoding="utf-8").write(svg)
    html = html.replace(f'src="/assets/cms/{orig}"', f'src="/assets/tiu/avatar-{name}.svg"')
open("index.html", "w", encoding="utf-8").write(html)
print("avatares:", ", ".join(AVATARS), "| fotos restantes:", len(re.findall(r'/assets/cms/', html)))
