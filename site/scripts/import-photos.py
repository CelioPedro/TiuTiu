# Fotos da TIU 26 (criadas pelo usuário) no site.
# Converte para WebP em public/assets/tiu/fotos/ e reescreve no index.html:
#   - o slider inteiro, na ordem de SLIDES (alternando foto com animal e produto flutuando)
#   - a imagem principal de cada card de produto em PRODUCTS (o hover com a estampa continua o mesmo)
# Para incluir mais fotos: acrescente em SLIDES ou PRODUCTS e rode de novo.
# Rodar: python scripts/import-photos.py
import os
import re

from PIL import Image

DL = os.path.expanduser("~/Downloads")
OUT = "public/assets/tiu/fotos"

# nome final -> (arquivo em Downloads, texto alternativo, largura máx.)
FOTOS = {
    "racao-golden": ("Gemini_Generated_Image_cs9kolcs9kolcs9k.jpg", "Golden retriever segurando um saco de ração natural TIU 26", 1200),
    "kit-filhote": ("Gemini_Generated_Image_aa9phnaa9phnaa9p.jpg", "Bolsa TIU 26 com kit do filhote: petiscos, guia, coleira, escova e caminha", 900),
    "higiene": ("Gemini_Generated_Image_113vqx113vqx113v.jpg", "Shampoo, condicionador, escova, pente e toalha TIU 26", 1024),
    "coleiras": ("Gemini_Generated_Image_3ygcyr3ygcyr3ygc.jpg", "Coleira e guia TIU 26 com estampa de ossinhos e patinhas", 1024),
    "camas": ("Gemini_Generated_Image_akcsfnakcsfnakcs.jpg", "Caminha redonda e casinha TIU 26", 1024),
    "brinquedos": ("Gemini_Generated_Image_b7bk16b7bk16b7bk.jpg", "Bola, osso de pelúcia, corda e frisbee TIU 26", 1024),
    "biscoito": ("Gemini_Generated_Image_s8yyfjs8yyfjs8yy (1).jpg", "Pote de biscoito natural TIU 26 de maçã e aveia, com biscoitos em forma de osso e patinha", 1024),
    "shampoo-poodle": ("Gemini_Generated_Image_7shcor7shcor7shc.jpg", "Poodle ao lado do shampoo natural TIU 26 de aveia e camomila", 1200),
    "alimento-coelho": ("Gemini_Generated_Image_7shcor7shcor7shc (1).jpg", "Coelho ao lado do alimento natural TIU 26 para coelhos e roedores", 1200),
    "vitamina": ("Gemini_Generated_Image_mojc4xmojc4xmojc (1).jpg", "Pote de vitamina em gomas TIU 26 com gomas em forma de osso e patinha", 900),
    "banho-seco": ("Gemini_Generated_Image_s8yyfjs8yyfjs8yy.jpg", "Banho a seco TIU 26 em espuma, com bolhas e flores de camomila", 900),
    "omega3": ("Gemini_Generated_Image_s8yyfjs8yyfjs8yy (2).jpg", "Frasco de ômega 3 TIU 26 com gotas de óleo e fatias de laranja", 900),
}

SLIDES = ["shampoo-poodle", "vitamina", "kit-filhote", "banho-seco", "alimento-coelho", "omega3"]

# card (slug do desenho produto-<slug>.svg) -> foto
PRODUCTS = {
    "racao": "racao-golden",
    "petiscos": "biscoito",
    "brinquedos": "brinquedos",
    "camas": "camas",
    "coleiras": "coleiras",
    "higiene": "higiene",
}

os.makedirs(OUT, exist_ok=True)
for name, (src, _alt, maxw) in FOTOS.items():
    path, dst = os.path.join(DL, src), f"{OUT}/{name}.webp"
    if os.path.exists(path):
        im = Image.open(path).convert("RGB")
        if im.width > maxw:
            im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
        im.save(dst, "WEBP", quality=82, method=6)
    assert os.path.exists(dst), f"falta {path}"
    print(f"{name}.webp  {os.path.getsize(dst) // 1024} kB")

html = open("index.html", encoding="utf-8").read()

# slider: troca a lista inteira de slides
slides = "".join(f'<div class="showcase-slide"><img src="/assets/tiu/fotos/{n}.webp" loading="lazy" alt="{FOTOS[n][1]}" class="showcase-slide-img"/></div>'
                 for n in SLIDES)
html, n = re.subn(r'(<div class="showcase-slider">)(?:<div class="showcase-slide">.*?</div>)+(</div>)', lambda m: m[1] + slides + m[2], html, flags=re.S)
assert n == 1, ("slider", n)

# produtos: só a imagem principal (class="project-img"); o desenho de hover fica
for slug, foto in PRODUCTS.items():
    pat = re.compile(r'<img src="/assets/tiu/[^"]+" loading="lazy" alt="[^"]*" class="project-img"/>'
                     r'(?=</div><div class="project-detail"><div class="project-logo"><img src="/assets/tiu/icone-' + slug + r'\.svg")')
    html, n = pat.subn(f'<img src="/assets/tiu/fotos/{foto}.webp" loading="lazy" alt="{FOTOS[foto][1]}" class="project-img"/>', html)
    assert n == 1, (slug, n)

open("index.html", "w", encoding="utf-8").write(html)

# fotos antigas com outro nome (da primeira importação) que não são mais usadas
for old in ["slide-racao", "slide-kit", "produto-higiene", "produto-coleiras", "produto-camas", "produto-brinquedos"]:
    p = f"{OUT}/{old}.webp"
    if os.path.exists(p) and f"fotos/{old}.webp" not in html:
        os.remove(p)
print("slider:", ", ".join(SLIDES), "| produtos:", ", ".join(PRODUCTS))
