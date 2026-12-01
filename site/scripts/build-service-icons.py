# Fase A5 — ícones dos 7 serviços da clínica no lugar dos Lottie de branding.
# Mesmo padrão dos ícones originais: objeto laranja com contorno preto fino, mancha clara atrás
# (como um adesivo), leve inclinação e um movimento pequeno em loop (CSS em src/styles/service-icons.css).
# O viewBox recorta a margem (70 60 460 410) para o objeto encher a caixa como nos originais.
# Rodar: python scripts/build-service-icons.py   (substitui os <div class="lottie-animation"> no index.html;
# pode rodar de novo: depois da primeira vez ele substitui os próprios ícones)
import re

INK, OR, WH, PEACH, BLUE = "#1d1d1b", "#ff5400", "#ffffff", "#f9cdbb", "#7fc7ff"
LW = 9


def o(fill):
    return f'fill="{fill}" stroke="{INK}" stroke-width="{LW}" stroke-linejoin="round" stroke-linecap="round"'


BLOB = f'<path d="M110 300 C80 185 190 85 320 95 C465 105 548 205 525 325 C503 445 382 478 258 458 C165 443 132 392 110 300 Z" fill="{PEACH}"/>'


def paw(cx, cy, r, color=OR):
    toes = [(-0.95, -0.9), (-0.35, -1.35), (0.35, -1.35), (0.95, -0.9)]
    t = "".join(f'<ellipse cx="{cx + dx * r:.0f}" cy="{cy + dy * r:.0f}" rx="{r * 0.32:.0f}" ry="{r * 0.4:.0f}" {o(color)}/>' for dx, dy in toes)
    return t + (f'<path d="M{cx - r * 0.75:.0f} {cy + r * 0.25:.0f} C{cx - r * 0.8:.0f} {cy - r * 0.55:.0f} {cx + r * 0.8:.0f} {cy - r * 0.55:.0f} '
                f'{cx + r * 0.75:.0f} {cy + r * 0.25:.0f} C{cx + r * 0.7:.0f} {cy + r * 0.75:.0f} {cx - r * 0.7:.0f} {cy + r * 0.75:.0f} {cx - r * 0.75:.0f} {cy + r * 0.25:.0f} Z" {o(color)}/>')


def spin(a, b, cx, cy, dur):
    """Rotação em loop com centro em coordenadas do próprio desenho (animateTransform do SVG)."""
    return (f'<animateTransform attributeName="transform" type="rotate" values="{a} {cx} {cy};{b} {cx} {cy};{a} {cx} {cy}" '
            f'keyTimes="0;.5;1" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" dur="{dur}s" repeatCount="indefinite"/>')


def tube(d, w=26):
    return f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{w}" stroke-linecap="round"/><path d="{d}" fill="none" stroke="{OR}" stroke-width="{w - 16}" stroke-linecap="round"/>'


ICONS = {}

# 1. Consulta veterinária — estetoscópio que balança + patinha
ICONS["consulta"] = (
    paw(190, 360, 46)
    + f'<circle cx="222" cy="92" r="16" {o(INK)}/><circle cx="378" cy="92" r="16" {o(INK)}/>'
    + tube("M222 100 C205 205 262 252 300 262 C338 252 395 205 378 100")
    + '<g class="si-swing">' + spin(-9, 9, 300, 262, 2)
    + tube("M300 262 C300 330 360 365 410 362")
    + f'<circle cx="430" cy="370" r="52" {o(OR)}/><circle cx="430" cy="370" r="24" {o(WH)}/>'
    + "</g>"
)

# 2. Vacinas e check-up — seringa: o êmbolo desce e sai uma gota
ICONS["vacinas"] = (
    '<g transform="rotate(-32 300 270)">'
    + f'<rect x="170" y="225" width="270" height="90" rx="16" {o(WH)}/>'
    + f'<rect class="si-liquid" x="250" y="236" width="182" height="68" rx="8" fill="{OR}"/>'
    + "".join(f'<path d="M{200 + i * 40} 225 L{200 + i * 40} 255" stroke="{INK}" stroke-width="7" stroke-linecap="round"/>' for i in range(6))
    + f'<rect x="440" y="248" width="34" height="44" rx="6" {o(OR)}/>'
    + f'<path d="M474 270 L560 270" stroke="{INK}" stroke-width="9" stroke-linecap="round"/>'
    + f'<g class="si-plunger"><rect x="90" y="257" width="170" height="26" rx="6" {o(OR)}/><rect x="70" y="222" width="30" height="96" rx="10" {o(OR)}/></g>'
    + f'<path class="si-drop" d="M572 278 C564 292 560 300 560 307 A12 12 0 0 0 584 307 C584 300 580 292 572 278 Z" {o(BLUE)}/>'
    + "</g>"
)

# 3. Exames e imagem — monitor com raio-X de osso e linha de varredura
ICONS["exames"] = (
    f'<rect x="135" y="110" width="330" height="250" rx="26" {o(OR)}/>'
    + f'<rect x="165" y="140" width="270" height="190" rx="10" {o("#26324a")}/>'
    + '<clipPath id="si-screen"><rect x="165" y="140" width="270" height="190" rx="10"/></clipPath>'
    + f'<g clip-path="url(#si-screen)"><path d="M232 270 L368 200" stroke="{WH}" stroke-width="22" stroke-linecap="round"/>'
    + "".join(f'<circle cx="{x}" cy="{y}" r="17" fill="{WH}"/>' for x, y in [(222, 262), (240, 284), (360, 186), (378, 208)])
    + f'<rect class="si-scan" x="165" y="140" width="270" height="22" fill="{BLUE}" fill-opacity=".55"/></g>'
    + f'<path d="M270 360 L250 420 L350 420 L330 360" {o(OR)}/><rect x="215" y="415" width="170" height="26" rx="10" {o(OR)}/>'
    + f'<circle cx="430" cy="128" r="6" fill="{WH}"/>'
)

# 4. Cirurgia — curativos em X e coração batendo
def plaster(angle):
    return (f'<g transform="rotate({angle} 300 270)"><rect x="135" y="225" width="330" height="90" rx="45" {o(OR)}/>'
            f'<rect x="250" y="235" width="100" height="70" rx="12" {o(WH)}/>'
            + "".join(f'<circle cx="{x}" cy="{y}" r="6" fill="{INK}"/>' for x, y in [(180, 255), (205, 285), (395, 255), (420, 285)]) + "</g>")


ICONS["cirurgia"] = (
    plaster(35) + plaster(-35)
    + f'<g class="si-beat"><path d="M300 238 C285 214 250 214 250 245 C250 270 280 290 300 305 C320 290 350 270 350 245 C350 214 315 214 300 238 Z" {o("#ff3b5c")}/></g>'
)

# 5. Banho e tosa — tesoura cortando no ar e bolhas subindo
def blade(cls, angle):
    turn = 16 if cls.endswith("a") else -16
    return (f'<g class="{cls}">{spin(0, turn, 300, 300, 0.9)}<g transform="rotate({angle} 300 300)">'
            f'<path d="M300 300 L300 110" stroke="{INK}" stroke-width="34" stroke-linecap="round"/>'
            f'<path d="M300 300 L300 110" stroke="{WH}" stroke-width="18" stroke-linecap="round"/>'
            f'<path d="M300 300 L300 360" stroke="{INK}" stroke-width="22" stroke-linecap="round"/>'
            f'<circle cx="300" cy="405" r="48" fill="none" stroke="{INK}" stroke-width="34"/>'
            f'<circle cx="300" cy="405" r="48" fill="none" stroke="{OR}" stroke-width="18"/></g></g>')


def bubble(cls, cx, cy, r):
    return (f'<g class="{cls}"><circle cx="{cx}" cy="{cy}" r="{r}" fill="{WH}" fill-opacity=".7" stroke="{INK}" stroke-width="7"/>'
            f'<path d="M{cx - r * 0.5:.0f} {cy - r * 0.1:.0f} A{r * 0.55:.0f} {r * 0.55:.0f} 0 0 1 {cx - r * 0.1:.0f} {cy - r * 0.5:.0f}" fill="none" stroke="{INK}" stroke-width="6" stroke-linecap="round"/></g>')


ICONS["banho"] = (
    '<g transform="translate(300 290) scale(0.78) translate(-300 -290)">'
    + blade("si-blade-a", -20) + blade("si-blade-b", 20) + f'<circle cx="300" cy="300" r="13" {o(INK)}/>' + "</g>"
    + bubble("si-bub si-bub1", 450, 360, 34) + bubble("si-bub si-bub2", 150, 330, 24) + bubble("si-bub si-bub3", 470, 220, 20)
)

# 6. Pronto-socorro — sirene piscando
ICONS["pronto"] = (
    '<g class="si-rays">'
    + "".join(f'<path d="M{300 + 150 * c:.0f} {250 - 150 * s:.0f} L{300 + 200 * c:.0f} {250 - 200 * s:.0f}" stroke="{INK}" stroke-width="16" stroke-linecap="round"/>'
              for c, s in [(-1, 0), (-0.71, 0.71), (0, 1), (0.71, 0.71), (1, 0)])
    + "</g>"
    + f'<path class="si-dome" d="M190 360 L190 270 A110 110 0 0 1 410 270 L410 360 Z" {o(OR)}/>'
    + f'<path d="M232 270 A68 68 0 0 1 280 205" fill="none" stroke="{WH}" stroke-width="16" stroke-linecap="round"/>'
    + f'<path d="M288 255 L312 255 L312 279 L336 279 L336 303 L312 303 L312 327 L288 327 L288 303 L264 303 L264 279 L288 279 Z" {o(WH)}/>'
    + f'<rect x="160" y="355" width="280" height="56" rx="14" {o(INK)}/>'
)

# 7. Hotel e creche — casinha com "zzz" subindo
def zed(cls, x, y, s):
    return f'<path class="{cls}" d="M{x} {y} L{x + s} {y} L{x} {y + s} L{x + s} {y + s}" fill="none" stroke="{INK}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>'


ICONS["hotel"] = (
    f'<path d="M150 270 L300 150 L450 270 L450 420 L150 420 Z" {o(OR)}/>'
    + f'<path d="M125 285 L300 135 L475 285" fill="none" stroke="{INK}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>'
    + f'<path d="M250 420 L250 335 A50 50 0 0 1 350 335 L350 420 Z" {o(INK)}/>'
    + f'<rect x="270" y="225" width="60" height="28" rx="8" {o(WH)}/>'
    + zed("si-z si-z1", 350, 205, 30) + zed("si-z si-z2", 395, 158, 38) + zed("si-z si-z3", 440, 108, 46)
)

ORDER = ["consulta", "vacinas", "exames", "cirurgia", "banho", "pronto", "hotel"]
TILT = {"consulta": -6, "vacinas": 4, "exames": -4, "cirurgia": 6, "banho": -5, "pronto": 3, "hotel": -3}


def icon_html(name):
    return (f'<div class="service-icon si-{name}"><svg viewBox="70 60 460 410" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
            f'{BLOB}<g transform="rotate({TILT[name]} 300 260)">{ICONS[name]}</g></svg></div>')


html = open("index.html", encoding="utf-8").read()
pat = re.compile(r'<div class="lottie-animation"[^>]*></div>|<div class="service-icon si-[a-z]+">.*?</svg></div>', re.S)
found = pat.findall(html)
assert len(found) == 7, len(found)
it = iter(ORDER)
html = pat.sub(lambda m: icon_html(next(it)), html)
open("index.html", "w", encoding="utf-8").write(html)
print("7 ícones aplicados:", ", ".join(ORDER))
