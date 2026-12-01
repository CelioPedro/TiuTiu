// Porta de inline-11 (intro da hero) e inline-12 (marquee em fita).
import { gsap, SplitText } from "../core/gsap.js";
import { onLoaderComplete } from "../core/loader-signal.js";

async function initHeroIntro() {
  // O original quebra as linhas no DOMContentLoaded; se a fonte ainda não chegou, o SplitText
  // mede com a Arial e gera 3 linhas em vez de 2 (muda o stagger e o início dos laços).
  // Aqui esperamos a fonte para ter sempre o layout desenhado (2 linhas).
  await document.fonts.ready;
  const heroSection = document.querySelector(".section-hero, section.hero, [data-section='hero']");
  if (!heroSection) return;

  const headings = [...heroSection.querySelectorAll(".hero-text h1, .hero-text .heading, h1, [data-hero-heading]")];
  const pills = [...heroSection.querySelectorAll(".hero-pill")];
  const allSvgPaths = [...heroSection.querySelectorAll(
    ".hero-path-svg-left svg path, .hero-path-svg-right svg path, .hero-path-svg-left path, .hero-path-svg-right path",
  )];

  // Título linha a linha, cada linha dentro de uma máscara overflow:hidden
  let linesList = [];
  headings.forEach((heading) => {
    const split = new SplitText(heading, { type: "lines", linesClass: "hero-line" });
    split.lines.forEach((line) => {
      const mask = document.createElement("span");
      mask.className = "hero-line-mask";
      mask.style.display = "block";
      mask.style.overflow = "hidden";
      line.parentNode.insertBefore(mask, line);
      mask.appendChild(line);
    });
    gsap.set(heading, { opacity: 1 });
    gsap.set(split.lines, { y: "115%", opacity: 0, display: "block" });
    linesList = linesList.concat(split.lines);
  });

  // Pills: mantêm a rotação definida no CSS
  if (pills.length) {
    gsap.set(pills, {
      opacity: 0, scale: 0.4, y: 20, transformOrigin: "center center",
      willChange: "transform, opacity", backfaceVisibility: "hidden",
    });
  }

  // Laços laterais: traço desenhado de 0% e espessura 0
  const pathData = allSvgPaths.map((path) => {
    path.style.strokeLinecap = "round";
    path.style.strokeLinejoin = "round";
    const originalStrokeWidth =
      parseFloat(path.getAttribute("stroke-width") || getComputedStyle(path).strokeWidth) || 12;
    gsap.set(path, { drawSVG: "0%", strokeWidth: 0 });
    return { path, originalStrokeWidth };
  });

  // Timeline mestre, pausada, a 0.75x
  const heroTl = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } }).timeScale(0.75);

  if (linesList.length) {
    heroTl.to(linesList, { y: "0%", opacity: 1, duration: 0.85, stagger: 0.12, ease: "back.out(1.4)" }, 0);
  }
  const totalLinesTime = linesList.length ? linesList.length * 0.12 + 0.5 : 1.2;

  pills.forEach((pill, i) => {
    const pillStart = 0.2 + (i / Math.max(1, pills.length)) * totalLinesTime * 0.7;
    const pillTextEl = pill.querySelector(".hero-pill-text, [class*='pill-text'], [class*='pill-label'], span, div");
    if (pillTextEl && !pillTextEl.closest(".hero-pill-text-mask")) {
      const mask = document.createElement("span");
      mask.className = "hero-pill-text-mask";
      mask.style.overflow = "hidden";
      mask.style.display = "block";
      pillTextEl.parentNode.insertBefore(mask, pillTextEl);
      mask.appendChild(pillTextEl);
      gsap.set(pillTextEl, { y: "105%", opacity: 0 });
    }
    heroTl.to(pill, { opacity: 1, scale: 1, y: 0, duration: 0.55, ease: "back.out(2.5)" }, pillStart);
    if (pillTextEl) {
      heroTl.to(pillTextEl, { y: "0%", opacity: 1, duration: 0.5, ease: "back.out(1.6)" }, pillStart + 0.15);
    }
  });

  pathData.forEach(({ path, originalStrokeWidth }, pIdx) => {
    const startTime = totalLinesTime * 0.4 + pIdx * 0.15;
    heroTl
      .to(path, { drawSVG: "100%", duration: 0.9, ease: "power2.out" }, startTime)
      .to(path, { strokeWidth: originalStrokeWidth, duration: 0.9, ease: "power2.out" }, startTime);
  });

  let played = false;
  const playHero = () => { if (!played) { played = true; heroTl.play(); } };
  onLoaderComplete(playHero);
  setTimeout(playHero, 8000); // segurança, como no original
}

function initHeroMarquee() {
  const bgPath = document.querySelector(".hero-marquee-bg");
  const maskPath = document.querySelector(".hero-marquee-mask-path");
  const textPath = document.querySelector(".hero-marquee-tp");
  const textGroup = document.querySelector(".hero-marquee-text-group");
  const unit = document.querySelector(".marquee-unit");
  const container = document.querySelector(".hero-marquee") || bgPath?.closest("svg");
  if (!bgPath || !maskPath || !textPath) return;

  // Fita começa recolhida na ponta direita
  gsap.set([bgPath, maskPath], { drawSVG: "100% 100%" });

  // Texto correndo no textPath, loop infinito
  const unitLength = unit ? unit.getComputedTextLength() : 1600;
  gsap.to(textPath, { attr: { startOffset: -unitLength }, duration: unitLength / 75, ease: "none", repeat: -1 });

  // Fita + texto desenhados da direita para a esquerda ao entrar na tela
  gsap.to([bgPath, maskPath], {
    drawSVG: "0% 100%",
    delay: window.innerWidth < 991 ? 0.3 : 0,
    duration: 1.3,
    ease: "power2.out",
    scrollTrigger: { trigger: container, scroller: document.querySelector(".page") || window, start: "top 85%", once: true },
    onComplete: () => textGroup?.removeAttribute("mask"),
  });
}

export function init() {
  initHeroIntro();
  initHeroMarquee();
}
