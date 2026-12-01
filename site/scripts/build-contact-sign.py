# Fase A6 — placa da mão no overlay de contato: "LET'S TALK" vira "CHAMA AÍ!".
# Mantém a mão, a placa e o rostinho do desenho original; troca só as 9 letras laranja (#FE6524)
# por "CHAMA AÍ!" na fonte dos títulos do site (MD Nichrome Dark), vetorizada com OpenCV,
# na mesma área, altura e inclinação (6,5°) das letras originais.
# Saída: public/assets/contact-tiu.svg        Rodar: python scripts/build-contact-sign.py
import math
import os
import re
import shutil

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

SRC = "public/assets/contact-original.svg"
if not os.path.exists(SRC):
    shutil.copy("public/assets/contact.svg", SRC)   # guarda o desenho original intacto
svg = open(SRC, encoding="utf-8").read()

TEXT = "CHAMA AÍ!"
FONT = "public/assets/MDNichromeTest-Dark.woff"
COLOR = "#FE6524"
CENTER = (185.0, 74.5)   # centro da área das letras originais (x 44–326, y 28–121)
CAP_H = 54.0             # um pouco menor que as originais (60) para caber o acento do Í
MAX_W = 282.0
ANGLE = 6.5              # inclinação da placa (borda de cima: de (38.7, 2.6) a (353.6, 38.8))

# 1. renderiza o texto grande e vetoriza os contornos (com os furos das letras)
# A fonte de teste só tem A–Z (sem acentos nem "!"): o acento do Í e o "!" são desenhados com as medidas
# do próprio "I" da fonte (haste com a mesma largura, ponto quadrado, acento inclinado).
size = 400
font = ImageFont.truetype(FONT, size)
img = Image.new("L", (size * 7, size * 2), 0)
draw = ImageDraw.Draw(img)
base_text = "CHAMA AI"
draw.text((40, 40), base_text, font=font, fill=255)
i_left = 40 + draw.textlength("CHAMA A", font=font)
i_box = Image.new("L", img.size, 0); ImageDraw.Draw(i_box).text((i_left, 40), "I", font=font, fill=255)
ix0, iy0, ix1, iy1 = i_box.getbbox()
stem, cap = ix1 - ix0, iy1 - iy0
# acento agudo sobre o I
gap = cap * 0.06
draw.polygon([(ix0 + stem * 0.15, iy0 - gap), (ix0 + stem * 0.85, iy0 - gap),
              (ix0 + stem * 1.45, iy0 - gap - cap * 0.17), (ix0 + stem * 0.75, iy0 - gap - cap * 0.17)], fill=255)
# "!": haste que afina para baixo + ponto
ex = ix1 + stem * 0.9
draw.polygon([(ex, iy0), (ex + stem, iy0), (ex + stem * 0.82, iy0 + cap * 0.68), (ex + stem * 0.18, iy0 + cap * 0.68)], fill=255)
draw.rectangle([ex + stem * 0.05, iy1 - stem * 0.9, ex + stem * 0.95, iy1], fill=255)
a = np.array(img)
ys, xs = np.where(a > 127)
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
cap_top = np.where((a[:, x0:x1] > 127).any(1))[0]
# altura das maiúsculas: medida no "C" (sem o acento do Í)
c_cols = a[:, x0:x0 + int((x1 - x0) * 0.08)] > 127
c_rows = np.where(c_cols.any(1))[0]
cap_px = c_rows.max() - c_rows.min()
contours, hier = cv2.findContours((a > 127).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)

scale = CAP_H / cap_px
if (x1 - x0) * scale > MAX_W:
    scale = MAX_W / (x1 - x0)
w_px, mid_y_px = x1 - x0, (c_rows.min() + c_rows.max()) / 2

def to_svg(px, py):
    # centraliza no centro da área, escala e inclina como a placa
    x = (px - (x0 + w_px / 2)) * scale
    y = (py - mid_y_px) * scale
    r = math.radians(ANGLE)
    return CENTER[0] + x * math.cos(r) - y * math.sin(r), CENTER[1] + x * math.sin(r) + y * math.cos(r)

d = []
for c in contours:
    c = cv2.approxPolyDP(c, 1.2, True)
    if len(c) < 3:
        continue
    pts = [to_svg(p[0][0], p[0][1]) for p in c]
    d.append("M" + " L".join(f"{x:.2f} {y:.2f}" for x, y in pts) + " Z")
letters = f'<path fill-rule="evenodd" d="{" ".join(d)}" fill="{COLOR}"/>'

# 2. tira as letras originais (paths laranja #FE6524) e põe as novas no lugar do primeiro
paths = re.findall(r'<path[^>]*fill="#FE6524"[^>]*/>', svg)
assert len(paths) == 9, len(paths)
first = svg.index(paths[0])
for p in paths:
    svg = svg.replace(p, "")
svg = svg[:first] + letters + svg[first:]
open("public/assets/contact-tiu.svg", "w", encoding="utf-8").write(svg)
print("placa:", TEXT, "| escala", round(scale, 4), "| contornos", len(d))
