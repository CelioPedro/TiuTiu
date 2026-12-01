# Fotos de tutores com seus pets nos depoimentos (no lugar dos retratos desenhados avatar-*.svg).
# Cada foto é recortada em quadrado em volta dos rostos (o site mostra em círculo de ~85 px),
# salva em public/assets/tiu/tutores/*.webp, e o nome/legenda do cartão é ajustado para bater com a foto.
# Rodar: python scripts/build-testimonials.py   (pode rodar de novo)
import os
import re

from PIL import Image

DL = os.path.expanduser("~/Downloads")
OUT = "public/assets/tiu/tutores"
SIZE = 320          # 85 px no layout, ~3,7x de folga para telas retina
PEACH = (245, 211, 184)

# avatar desenhado -> (arquivo, recorte (x0, y0, lado) na imagem original, nome final, alt)
TUTORES = {
    "thor": ("ahmsageQX7-eWcCy_Rectangle17.avif", (20, 90, 330), "mariana-thor", "Mariana fazendo carinho no Thor, um golden retriever"),
    "mel": ("17921666576ad24b01a9ba8_1792166657_3x2_xs.jpg", (48, 12, 190), "antonio-mel", "Antônio encostando o rosto no focinho da Mel, uma labradora preta"),
    "pipoca": ("banner2-B4-YzoEr.png", (173, 43, 605), "juliana-pipoca", "Juliana abraçando a Pipoca, uma chihuahua, e o Biscoito, um gato laranja"),
    "frajola": ("images (1).jpg", (0, 0, 300), "paula-pantera", "Paula segurando o Pantera, um gato preto"),
    "pacoca": ("Children-pet-dog.webp", (227, 0, 1066), "familia-pacoca", "Os dois filhos da família Ribeiro abraçando o Paçoca"),
}

# trocas de texto para o cartão combinar com quem está na foto
TEXTO = [
    ('testimonial-pfp-name">Rafael Costa<', 'testimonial-pfp-name">Antônio Costa<'),
    ('testimonial-pfp-name">Pedro Almeida<', 'testimonial-pfp-name">Paula Almeida<'),
    ('testimonial-pfp-designation">Tutor da Luna, da Nina e do Frajola<', 'testimonial-pfp-designation">Tutora da Luna, da Nina e do Pantera<'),
    ('testimonial-pfp-name">Camila Ribeiro<', 'testimonial-pfp-name">Família Ribeiro<'),
    ('testimonial-pfp-designation">Tutora do Paçoca<', 'testimonial-pfp-designation">Tutores do Paçoca<'),
]

os.makedirs(OUT, exist_ok=True)
html = open("index.html", encoding="utf-8").read()
for avatar, (src, (x, y, s), name, alt) in TUTORES.items():
    path, dst = os.path.join(DL, src), f"{OUT}/{name}.webp"
    if os.path.exists(path):
        im = Image.open(path)
        if im.mode in ("RGBA", "LA", "P"):
            im = im.convert("RGBA")
            bg = Image.new("RGBA", im.size, PEACH + (255,))
            im = Image.alpha_composite(bg, im)
        im = im.convert("RGB").crop((x, y, x + s, y + s)).resize((SIZE, SIZE), Image.LANCZOS)
        im.save(dst, "WEBP", quality=85, method=6)
    assert os.path.exists(dst), f"falta {path}"
    pat = re.compile(r'<img src="/assets/tiu/(?:avatar-' + avatar + r'\.svg|tutores/' + name + r'\.webp)" loading="lazy" alt="[^"]*"')
    html, n = pat.subn(f'<img src="/assets/tiu/tutores/{name}.webp" loading="lazy" alt="{alt}"', html)
    assert n == 1, (avatar, n)

for old, new in TEXTO:
    if old in html:
        html = html.replace(old, new)
    assert new in html, new

open("index.html", "w", encoding="utf-8").write(html)
print("depoimentos:", ", ".join(v[2] for v in TUTORES.values()))
