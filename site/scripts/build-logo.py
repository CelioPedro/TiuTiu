# Logo TIU 26 desenhado no mesmo traço do TWO 26 original (fase A2, refeita depois da A3).
# A geometria é definida uma vez em "unidades do menu" (maiúsculas de 0.36 a 27.66, como o T original)
# e escalada para o menu, o overlay de contato, o footer gigante e o preloader.
#   T   : o T original
#   I   : barra com a espessura do traço
#   U   : preenchido no menu e no footer; no preloader é um traço único desenhado ao vivo,
#         no lugar do W cursivo (mesmo caminho: começa no alto à esquerda, desce, curva e sobe)
#   26  : o 2 e o 6 originais
# Rodar: python scripts/build-logo.py   (reescreve os SVGs do logo no index.html; pode rodar de novo)
import re

W = 3.79            # espessura do traço (19 px no preloader / 5.008)
TOP, BASE = 0.36, 27.66
U_W = 21.5          # largura do U
X_T, X_I, X_U = 0.0, 21.45, 27.9
SHIFT_26 = (X_U + U_W + 10.37) - 86.18   # mesmo espaço entre a palavra e o 26 do original
VIEW_W = round(126.94 + SHIFT_26 + 0.06, 2)

T_ORIG = "M0 0.363251H18.6547V3.64277H11.1655V27.6561H7.52559V3.64277H0V0.363251Z"
TWO_ORIG = ("M89.9158 24.0225H104.749V27.6573H86.1758V25.1885C86.1758 19.6953 90.4254 17.0717 94.7934 14.6667C96.6042 13.6464 98.315 12.6717 99.5526 11.5056C100.754 10.376 101.3 9.20998 101.3 7.71598C101.3 4.51845 98.7882 3.64391 95.9854 3.64391C91.6266 3.64391 89.8066 6.01245 89.8066 10.2667H86.1758C86.1758 3.97187 89.5882 0 95.9854 0C100.863 0 104.931 2.40498 104.931 7.71598C104.931 13.109 100.681 15.5048 96.5678 17.8369C92.8642 19.8775 90.4618 21.4353 89.9158 24.0225Z")
SIX_ORIG = ("M117.543 27.6937C110.491 27.6937 108.088 21.7632 108.088 15.3955C108.088 8.62695 109.617 0 118.053 0C122.084 0 125.87 2.33211 125.87 6.69569H122.23C122.23 6.19465 122.048 3.64391 118.053 3.64391C113.657 3.64391 112.456 7.49735 111.983 11.1777C113.148 10.2758 114.686 9.52883 116.688 9.27376C122.057 8.58141 126.67 12.444 126.943 17.8552C127.235 23.5305 123.185 27.6937 117.543 27.6937ZM123.322 18.42C123.322 14.9218 121.429 12.8175 118.271 12.8175C116.287 12.8175 114.668 13.4825 113.521 14.7032C112.029 16.2701 111.756 18.6659 112.556 20.6792C113.339 22.6833 114.822 24.0589 117.543 24.0589C120.992 24.0589 123.322 21.7997 123.322 18.42Z")
# No preloader o 26 fica na segunda linha, com as coordenadas originais
TWO_LOADER = "M583.585 844.138H719.842V877.476H549.228V854.833C549.228 804.451 588.266 780.388 628.391 758.33C645.026 748.972 660.741 740.032 672.11 729.337C683.144 718.977 688.16 708.282 688.16 694.579C688.16 665.252 665.088 657.231 639.341 657.231C599.3 657.231 582.582 678.955 582.582 717.974H549.228C549.228 660.239 580.575 623.81 639.341 623.81C684.147 623.81 721.513 645.868 721.513 694.579C721.513 744.042 682.475 766.017 644.691 787.406C610.669 806.122 588.6 820.409 583.585 844.138Z"
SIX_LOADER = "M837.373 877.81C772.588 877.81 750.519 823.417 750.519 765.014C750.519 702.934 764.563 623.81 842.054 623.81C879.086 623.81 913.86 645.2 913.86 685.221H880.423C880.423 680.626 878.751 657.231 842.054 657.231C801.678 657.231 790.644 692.574 786.297 726.329C796.997 718.057 811.124 711.206 829.515 708.867C878.835 702.517 921.217 737.943 923.725 787.573C926.4 839.627 889.201 877.81 837.373 877.81ZM890.454 792.753C890.454 760.669 873.067 741.369 844.06 741.369C825.837 741.369 810.957 747.468 800.424 758.664C786.715 773.035 784.207 795.009 791.564 813.474C798.753 831.856 812.378 844.473 837.373 844.473C869.055 844.473 890.454 823.751 890.454 792.753Z"


def fmt(v):
    return f"{v:.3f}".rstrip("0").rstrip(".")


def transform(d, sx=1.0, sy=1.0, tx=0.0, ty=0.0):
    """Escala e desloca um path só com comandos absolutos (M L H V C S Q T A Z)."""
    tokens = re.findall(r"[MLHVCSQTAZ]|-?\d*\.?\d+(?:e-?\d+)?", d)
    out, i, cmd = [], 0, None
    nargs = {"M": 2, "L": 2, "H": 1, "V": 1, "C": 6, "S": 4, "Q": 4, "T": 2, "A": 7, "Z": 0}
    while i < len(tokens):
        if tokens[i].isalpha():
            cmd = tokens[i]
            out.append(cmd)
            i += 1
            if cmd == "Z":
                continue
        args = [float(t) for t in tokens[i:i + nargs[cmd]]]
        i += nargs[cmd]
        if cmd == "H":
            vals = [args[0] * sx + tx]
        elif cmd == "V":
            vals = [args[0] * sy + ty]
        elif cmd == "A":
            vals = [args[0] * sx, args[1] * sy, args[2], args[3], args[4], args[5] * sx + tx, args[6] * sy + ty]
        else:
            vals = [a * sx + tx if k % 2 == 0 else a * sy + ty for k, a in enumerate(args)]
        out.append(" ".join(fmt(v) for v in vals))
    return " ".join(out)


def letter_i(x0):
    return f"M{x0} {TOP} H{fmt(x0 + W)} V{BASE} H{x0} Z"


U_JOIN = 16.9       # altura em que as hastes do U viram curva


def letter_u_filled(x0):
    r_out = U_W / 2
    r_in = r_out - W
    return (f"M{x0} {TOP} V{U_JOIN} A{fmt(r_out)} {fmt(r_out)} 0 0 0 {fmt(x0 + U_W)} {U_JOIN} V{TOP} "
            f"H{fmt(x0 + U_W - W)} V{U_JOIN} A{fmt(r_in)} {fmt(r_in)} 0 0 1 {fmt(x0 + W)} {U_JOIN} V{TOP} Z")


def letter_u_stroke(x0):
    r = (U_W - W) / 2
    a, b = x0 + W / 2, x0 + U_W - W / 2
    return f"M{fmt(a)} {TOP} V{U_JOIN} A{fmt(r)} {fmt(r)} 0 0 0 {fmt(b)} {U_JOIN} V{TOP}"


def wordmark_paths():
    return [transform(T_ORIG, tx=X_T), letter_i(X_I), letter_u_filled(X_U),
            transform(TWO_ORIG, tx=SHIFT_26), transform(SIX_ORIG, tx=SHIFT_26)]


def svg_inline(fill, scale=1.0, attrs=None):
    w, h = VIEW_W * scale, 28 * scale
    paths = "\n".join(f'<path d="{transform(d, scale, scale)}" fill="{fill}" fill-rule="evenodd"/>' for d in wordmark_paths())
    return f'<svg {attrs} viewBox="0 0 {fmt(w)} {fmt(h)}" fill="none" xmlns="http://www.w3.org/2000/svg">\n{paths}\n</svg>'


# ---------- preloader (viewBox 1451 x 1004 do original) ----------
LS = 5.008                       # escala menu -> preloader
WORD_W = X_U + U_W
LTX, LTY = 736.5 - WORD_W * LS / 2, 453.81   # "TIU" centralizado sobre o 26, na altura do TWO original
L = lambda d: transform(d, LS, LS, LTX, LTY)
u_left = LTX + (X_U + W / 2) * LS
u_right = LTX + (X_U + U_W - W / 2) * LS
u_join = LTY + U_JOIN * LS
u_r = (U_W - W) / 2 * LS
DX = u_left - 660.002            # o W original começava em x=660; a corcova de entrada vem junto
# Fita: mesma onda e mesma corcova de entrada do original (deslocadas até o U), desce e sobe pelo U
# como antes percorria o W, e sai pelo mesmo laço da direita.
RIBBON = (
    "M9.5022 602.203C130.513 541.926 163.851 545.542 284.259 610.875"
    f"C402.641 675.109 {fmt(590.609 + DX)} 623.802 {fmt(578.502 + DX)} 465.31"
    f"C{fmt(573.002 + DX)} 393.31 {fmt(u_left)} 382.81 {fmt(u_left)} 453.81"
    f"V{fmt(u_join)} A{fmt(u_r)} {fmt(u_r)} 0 0 0 {fmt(u_right)} {fmt(u_join)} V453.81"
    f"C{fmt(u_right)} 249.749 1224 388.703 1246.5 576.703C1256.82 662.894 1163 668.866 1163 619.703C1163 541.203 1350.5 512.703 1441 527.703"
)


def svg_loader():
    return f'''<svg
  class="two26-logo-svg"
  width="100%"
  height="auto"
  viewBox="0 0 1451 1004"
  fill="none"
  xmlns="http://www.w3.org/2000/svg"
  style="visibility: hidden; width: 100%; max-width: 1451px; height: auto"
>
  <!-- Fita serpenteando: entra pela esquerda, percorre o U e sai em laço pela direita -->
  <path data-role="ribbon" d="{RIBBON}" stroke="#FF5400" stroke-width="19" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- U desenhado em traço único (no original, o W cursivo) -->
  <path data-role="stroke" d="{L(letter_u_stroke(X_U))}" stroke="#FF5400" stroke-width="19" stroke-linecap="butt" stroke-linejoin="miter"/>
  <!-- Letras que saltam: T, I e o 26 da segunda linha -->
  <path data-role="letter" d="{L(transform(T_ORIG, tx=X_T))}" fill="#FF5400"/>
  <path data-role="letter" d="{L(letter_i(X_I))}" fill="#FF5400"/>
  <path data-role="letter" d="{TWO_LOADER}" fill="#FF5400"/>
  <path data-role="letter" d="{SIX_LOADER}" fill="#FF5400"/>
</svg>'''


html = open("index.html", encoding="utf-8").read()

def replace_nav(m):
    fill = re.search(r'fill="(#[0-9A-Fa-f]{6})"', m.group(0)).group(1)
    return svg_inline(fill, 1.0, f'width="{fmt(VIEW_W)}" height="28"')

nav_re = re.compile(r'(?<=<div class="logo-svg w-embed">)\s*<svg [^>]*viewBox="0 0 [\d.]+ 28".*?</svg>', re.S)
html, n_nav = nav_re.subn(replace_nav, html)

foot_re = re.compile(r'(?<=<div class="footer-svg-logo w-embed">)\s*<svg .*?</svg>', re.S)
footer_fill = re.search(r'#[0-9A-Fa-f]{6}', foot_re.search(html).group(0)).group(0)
html, n_foot = foot_re.subn(lambda m: svg_inline(footer_fill, 11.02, 'width="100%" height="100%"'), html)

load_re = re.compile(r'<svg\s+class="two26-logo-svg".*?</svg>', re.S)
html, n_load = load_re.subn(lambda m: svg_loader(), html)

assert (n_nav, n_foot, n_load) == (2, 1, 1), (n_nav, n_foot, n_load)
open("index.html", "w", encoding="utf-8").write(html)
print("logo TIU 26 aplicado | largura no menu:", VIEW_W, "| menu/contato", n_nav, "| footer", n_foot, "| preloader", n_load)
