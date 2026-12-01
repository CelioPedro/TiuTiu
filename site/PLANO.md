# TIU 26 — Petshop & Clínica Veterinária

Adaptação do clone da Two26 (pasta irmã `two26-studio-clone`, que fica intacta como referência) para um
petshop + clínica. Regra geral: **parecer o mesmo site**, com a mesma estrutura, o mesmo estilo e as mesmas
animações, mudando só o nicho. Ilustrações novas seguem o traço da referência; o gato dormindo da FAQ fica.

Dev: `npm run dev` → http://localhost:5227 (o clone roda na 5226).

## Mapa de seções

| Seção | Na Two26 | No PATA 26 |
|---|---|---|
| Preloader / menu / footer | logo TWO 26 | logo TIU 26 (A2) |
| Hero | vídeo de personagens com placas TWO / 26 | mesmo vídeo, placas TIU / 26 (A3) |
| Sobre | manifesto do estúdio | manifesto do cuidado |
| Slider | trabalhos do estúdio | cenas do petshop e da clínica (A4) |
| Projetos | 6 cases | **produtos da loja**: ração natural, petiscos, brinquedos, camas e casinhas, coleiras e guias, higiene e beleza (A4) |
| Serviços | 7 serviços de branding | **serviços da clínica e atendimento**: consulta, vacinas, exames, cirurgia, banho e tosa, pronto-socorro, hotel e creche (A5) |
| Depoimentos | clientes | tutores (A6: avatares ilustrados) |
| FAQ | perguntas de clientes | perguntas de tutores; gato dormindo mantido |
| Contato | mão com placa LET'S TALK | mesma mão, placa nova (A6) |

## Fases

| Fase | O que entra | Status |
|---|---|---|
| **A1 — Textos** | todo o texto em português, adaptado ao nicho (`scripts/apply-copy.py`) | concluída |
| **A2 — Logo TIU 26** | menu, preloader (desenho traço a traço), footer gigante, favicon | concluída (refeita como TIU 26) |
| **A3 — Hero** | vídeo original mantido; placa "TWO" editada para "TIU" (o O apagado quadro a quadro, o braço faz o I) | concluída |
| **A4 — Produtos e slider** | 6 ilustrações de produto + imagem de hover + ícone de cada linha; cenas do slider | concluída |
| **A5 — Serviços** | 7 ícones animados da clínica no lugar dos Lottie de branding | concluída |
| **A6 — Depoimentos e contato** | avatares de tutores com seus pets; placa da mão do contato | concluída |
| **A7 — Conferência** | recapturar as animações e comparar com o clone (o movimento tem que continuar igual) | concluída |

## Status

- **A7 concluída** (2026-11-30): página inteira comparada com o clone no desktop e no celular (mesmas animações nos mesmos instantes), movimento reduzido e console conferidos, 49 arquivos da Two26 sem uso removidos (public de ~26 MB para 2,5 MB), lottie-web removido (JS 215 kB), build sem avisos (`.reanimate/a7-final/spec.md`).
- **A6 concluída** (2026-11-30): placa do contato "CHAMA AÍ!" (mão e rostinho originais), avatares com o pet de cada tutor, ícone do WhatsApp e links da Two26 removidos (`.reanimate/a6-depoimentos-contato/spec.md`).
- **A5 concluída** (2026-11-30): 7 ícones da clínica em SVG com loops curtos no lugar dos Lottie (`scripts/build-service-icons.py`, `src/styles/service-icons.css`, `.reanimate/a5-servicos/spec.md`).
- **A4 concluída** (2026-11-30): 6 produtos ilustrados (imagem, padrão do hover, ícone, cor da pincelada) e 6 cenas no slider, os vídeos viraram imagens (`scripts/build-products.py`, `public/assets/tiu/`, `.reanimate/a4-produtos/spec.md`).
- **Marca TIU 26** (2026-11-30): a placa do hero diz "TIU", então a marca mudou de PATA 26 para TIU 26. Logo refeito (T, I, U; o U é o traço do preloader), textos e e-mails trocados (`tiu26.com.br`). Preloader comparado com o clone: 1,04%, saída no mesmo quadro (`.reanimate/a2-logo-tiu/spec.md`). A pasta do projeto continuou `pata26-petshop` até virar `site/` no repositório TiuTiu (2026-12-01).
- **A3 concluída** (2026-11-30): personagens próprios em SVG descartados (ficaram estranhos). Mantido o vídeo original; a placa "TWO" virou "TIU" apagando o O em todos os quadros (`.reanimate/a3-hero/spec.md`). 
- **A2 concluída** (2026-11-30): logo PATA 26 no menu, contato, footer gigante e preloader (`scripts/build-logo.py`). Preloader com o mesmo tempo do clone: 1,57% de diferença, saída 1 quadro antes (`.reanimate/a2-logo/spec.md`). Favicon mantido ("26").
- **A1 concluída** (2026-11-30): textos de todas as seções em português, sem restos em inglês no texto visível.
  Dados de contato são fictícios (`agenda@`, `banho@`, `ola@tiu26.com.br`, São Paulo) e precisam ser trocados pelos reais.
  Ajustes por espaço: "É A NOSSA PRAIA" (equivalente de "This is our thing") e "Pronto-socorro" (cabe no traçado dos serviços).

## Pendências fora das fases

- A fonte de teste dos títulos não tem acentos nem "?"/"!": essas letras aparecem na fonte reserva. Some ao trocar as fontes.
- Fontes (Mdnichrome, Neue Montreal), o gato dormindo, a mão do contato e o vídeo do hero são da Two26: servem para estudo local; para publicar, trocar fontes e redesenhar o gato.
- Links de redes sociais, WhatsApp e e-mails apontam para endereços provisórios.

## Fotos próprias (2026-11-30)

`scripts/import-photos.py` converte as fotos para WebP em `public/assets/tiu/fotos/` e reescreve no `index.html`
o slider inteiro (lista `SLIDES`, em ordem) e a imagem principal de cada card (`PRODUCTS`). Para incluir mais,
acrescente a foto em `FOTOS` e o nome em `SLIDES` ou `PRODUCTS`, e rode de novo.

| Onde | Fotos |
|---|---|
| Slider (alterna animal / produto flutuando) | poodle + shampoo, vitamina, kit do filhote, banho a seco, coelho + alimento, ômega 3 |
| Produtos | ração (golden), petiscos (biscoito), brinquedos, camas, coleiras, higiene |

O hover dos cards continua revelando a estampa colorida (`produto-*-hover.svg`) com o pincel.
Os desenhos `slide-*.svg` e `produto-{slug}.svg` não estão mais na página (ficam como reserva; os scripts `build-products.py` os geram).

## Depoimentos com fotos (2026-11-30)

`scripts/build-testimonials.py` recorta as fotos de tutores com seus pets (em círculo no site) para
`public/assets/tiu/tutores/` e ajusta nome e legenda de cada cartão para bater com a foto:
Mariana + Thor (golden), Antônio + Mel (labradora preta), Juliana + Pipoca e Biscoito (chihuahua e gato),
Paula + Pantera (gato preto), Família Ribeiro + Paçoca. A foto dos saguis ficou de fora (animal silvestre).

**Antes de publicar:** essas fotos foram baixadas da internet e mostram pessoas reais. Trocar por fotos de
clientes reais (com autorização) ou de banco de imagens licenciado, junto com depoimentos verdadeiros.

---

# Histórico: clone da Two26 (fases F0–F9)

# Clone two26.studio — plano por partes e camadas

**Alvo:** https://two26.studio/ (home completa, 1440×900 desktop primeiro, mobile depois)
**Destino:** este folder — Vite + JS vanilla + GSAP 3 (ScrollTrigger, SplitText, DrawSVG, MotionPath, CustomEase) + Lenis — exatamente a stack do original.
**Fidelidade:** motion-faithful + layout fiel (cores, espaçamentos, proporções). Fontes e assets: ver "Assets".

## O que o original usa (levantamento)

- Webflow + jQuery, GSAP 3.15 com SplitText, ScrollTrigger, DrawSVGPlugin, MotionPathPlugin, CustomEase, CustomBounce
- Lenis 1.1.20, com o scroll dentro de `.page` (não no `document`)
- Fontes: Mdnichrome (700 / Dark 400) para títulos, Neue Montreal 400/500 para texto
- Paleta: rosa claro `#f9dfdd`-ish, creme `#f8efe9`-ish, laranja `#ff5100`-ish, preto (valores exatos vêm do inspect)
- Altura total ≈ 13 100 px; sem canvas/WebGL (tudo DOM + SVG + vídeo + Lottie)

## Mapa de seções (ordem da página)

| # | Seção | Altura | Movimento principal | Dificuldade |
|---|---|---|---|---|
| 0 | **Preloader** | tela cheia | "two" escrito à mão (DrawSVG, ~1,3–3,9 s), "26" entra com scale/bounce, fade, wipe laranja com círculo revelando a hero (~5,1–5,4 s) | alta |
| 1 | **Header** | 74 | pílulas Work/About, logo TWO 26, horário, botão "Let's Talk" com ícone; fixo | baixa |
| 2 | **Hero** `.section-hero` | 1343 | título "LOOKING SUSPICIOUSLY GOOD" com reveal por letras (SplitText) + barra preta riscando; tags pretas rotacionadas; vídeo dos personagens (Hero_mp4) + gatos; laços laranja (SVG) nas laterais; marquee inclinado "GOOD LOOKS INCLUDED • LET'S MAKE IT MAKE SENSE" | alta |
| 3 | **About** `.section-about` (pinned, 3100 px de scroll) | 900 | parágrafo grande com cor por letra ligada ao scroll (laranja claro → laranja forte → preto), tags laranja aparecendo ("Professional overthinkers", "Nerding out on design", "Allergic to generic"); fundo muda rosa → creme | média-alta |
| 4 | **Slider showcase** | 820 | faixa horizontal de cards com imagens/vídeos (Shot 1, Shot 3) movendo com o scroll | média |
| 5 | **Projects** "SELECTED WORKS" | 2066 | grid 3 col de 6 projetos (imagem, logo, nome, categoria, seta), reveal no scroll + hover; CTA "WE COULD KEEP GOING…" com tags + toggle + "See all projects" | média |
| 6 | **Services** "THIS IS OUR THING" | 2378 | linha laranja serpenteando (DrawSVG ligado ao scroll) com 7 serviços; ícones Lottie; balões de descrição; bolinha seguindo o caminho (MotionPath) | alta |
| 7 | **Testimonials** "APPARENTLY, THEY LIKE US" | 1270 | painel laranja; pilha de cartões que trocam (stack/deck), indicador vertical | média |
| 8 | **FAQ** "THINGS YOU MIGHT ASK" | 1227 | acordeão; selo "26"; ilustração "zz" | baixa-média |
| 9 | **Footer** | 900 | "Okay, that's enough website" com linhas mascaradas; `.footer-btm` com transform-origin bottom (reveal tipo cortina/escala) | média |

## Camadas de execução

Cada seção passa pelas mesmas camadas, nesta ordem. Só sobe de camada quando a anterior está aprovada.

1. **Estrutura** — HTML semântico com classes equivalentes às do original (os seletores do `--track` precisam existir nos dois lados).
2. **Estilo estático** — layout, tipografia, cores, espaçamentos; comparação por screenshot no estado final.
3. **Assets** — imagens, vídeos, SVGs, Lottie (placeholders primeiro).
4. **Movimento** — captura de referência da seção → `spec.md` com uma linha por elemento/propriedade → implementação GSAP.
5. **Verificação** — captura do clone com o mesmo comando, `compare.ts` + sheets lado a lado + `easing.ts`; 2–5 rodadas até passar.

## Ordem das fases

| Fase | Entrega | Por quê nesta ordem |
|---|---|---|
| **F0 — Fundação** | Vite, tokens (cores/fontes/escala), Lenis no `.page`, registro dos plugins GSAP, página de captura por seção (`?section=hero`, `?skipLoader`) | tudo depois depende disso |
| **F1 — Esqueleto completo** | todas as 10 seções com estrutura + estilo estático (camadas 1–2) | ver a página inteira cedo, alturas certas = scroll certo |
| **F2 — Header + Hero** | camadas 3–5 | primeira impressão, define o padrão de SplitText |
| **F3 — Preloader** | camadas 3–5 | depende da hero pronta para o wipe revelar |
| **F4 — About (pinned)** | camadas 3–5 | primeiro scroll-linked; valida Lenis + ScrollTrigger |
| **F5 — Slider + Projects** | camadas 3–5 | |
| **F6 — Services** | camadas 3–5 | a mais complexa de scroll (DrawSVG + MotionPath + Lottie) |
| **F7 — Testimonials + FAQ** | camadas 3–5 | |
| **F8 — Footer** | camadas 3–5 | |
| **F9 — Integração e responsivo** | transições entre seções, `prefers-reduced-motion`, mobile 390×844 | só no fim, com o desktop travado |

Cada fase termina com evidência em `.reanimate/<seção>/compare-N/`.

## Assets (atenção)

Fontes (Mdnichrome, Neue Montreal), ilustrações, vídeos, Lottie e textos são da Two26 e/ou licenciados. Para estudo local dá para usar os arquivos baixados como referência; para qualquer coisa publicada, trocar por fontes livres parecidas (ex.: títulos condensados tipo *Anton*/*Bebas Neue*, texto *Inter*/*Manrope*) e assets próprios. A decisão define a F0.

## Status

- **F0 concluída** (2026-11-29): Vite + GSAP 3.15 + Lenis 1.3 + lottie-web; Lenis no `.page` com a config exata do original (`src/core/scroll.js`); plugins em `src/core/gsap.js`; flags `?static`, `?skipLoader`, `?section=<nome>` (`src/core/flags.js`). Dev: `npm run dev` → http://localhost:5226
- **F1 (esqueleto) concluída junto**: `index.html` é o body original sem scripts, com todas as URLs apontando para `public/assets/` (50 refs, nenhuma faltando); CSS original em `src/styles/site.css` + `embeds.css`. Em `?static` a página tem 12 109 px (o original tem 13 103 porque o pin do About e o FAQ fechado vêm do JS).

- **F9 concluída** (2026-11-29): página inteira 1,62% (desktop) e 1,83% (390×844), movimento reduzido com vídeos de fundo parados como no webflow.js (`core/webflow-bg-video.js`). Sem erros de JS; build ok (`.reanimate/integration/spec.md`).
- **F8 concluída** (2026-11-29): `sections/footer.js`, `sections/contact.js`. Footer 0,46%, overlay de contato 0,49%, timing dentro de 0,04 s (`.reanimate/footer-contact/spec.md`).
- **F7 concluída** (2026-11-29): `sections/testimonials.js`, `sections/faq.js`. Depoimentos 0,15%, FAQ 0,07%, timing exato (`.reanimate/testimonials-faq/spec.md`).
- **F6 concluída** (2026-11-29): `sections/services.js` + `core/webflow-lottie.js` (os Lottie eram tocados pelo webflow.js). 2,18% e timing exato na primeira rodada (`.reanimate/services/spec.md`).
- **F5 concluída** (2026-11-29): `sections/{slider,projects,headings}.js`. Rolagem 2,25%, hover dos cards 0,00% (`.reanimate/projects/spec.md`). O bloco final também espera a fonte (2ª corrida de fonte do original).
- **F4 concluída** (2026-11-29): `sections/about.js`, 1,09% de diferença e timing exato na primeira rodada (`.reanimate/about/spec.md`).
- **F3 concluída** (2026-11-29): `sections/loader.js`; main.js passou a importar as seções estaticamente, preloader primeiro. Resultados em `.reanimate/loader/spec.md` (1,58% de diferença em 10 s, hero começa 50 ms depois do original).
- **F2 concluída** (2026-11-29): `sections/nav.js`, `cta-btn.js`, `hero.js` + `core/loader-signal.js`. Resultados em `.reanimate/hero/spec.md`. Diferença deliberada: a hero espera `document.fonts.ready` antes do SplitText (o original tem uma condição de corrida que às vezes gera 3 linhas).

## Script original → módulo do clone

Os scripts inline estão em `.reanimate/source/inline-NN.js.txt` (só leitura, referência).

| Script | Faz | Módulo | Fase |
|---|---|---|---|
| 02 | preloader | `sections/loader.js` | F3 |
| 03/04/07/08 | stroke dos botões do nav | `sections/nav.js` | F2 |
| 05/09/22, 17 | hover dos botões CTA / projeto | `sections/cta-btn.js` | F2 |
| 06 | menu hambúrguer + toggle two26 | `sections/nav.js` | F2 |
| 10 | overlay de contato ("Let's Talk") | `sections/contact.js` | F8 |
| 11, 12 | hero (pills, laços, título) + marquee | `sections/hero.js` | F2 |
| 01 | títulos de seção | `sections/headings.js` | F5 |
| 13 | about (cor por letra, pills, pin) | `sections/about.js` | F4 |
| 14 | slider showcase | `sections/slider.js` | F5 |
| 15, 16 | projetos (grid, máscara de pincel, hover) | `sections/projects.js` | F5 |
| 18 | caminho dos serviços | `sections/services.js` | F6 |
| 19 | testimonials (pilha de cartões) | `sections/testimonials.js` | F7 |
| 20 | FAQ | `sections/faq.js` | F7 |
| 21 | footer | `sections/footer.js` | F8 |
| 23, 24 | registro de plugins, Lenis | `core/` | F0 ✔ |

## Levantamento salvo

- `.reanimate/survey/load/` — captura do preloader (frames, sheets, inspect.json)
- `.reanimate/survey/page/` — screenshots de cada viewport (`shot-00…15.png`, `contact-1/2.png`) e `structure.json`
