// Porta de inline-18: caminho dos serviços.
// A linha escura se desenha ao longo de todo o scroll da seção (scrub 1.2) e cada um dos
// 7 serviços abre o ícone central (largura 0 -> natural, com salto) e o balão (-5°) no
// ponto do trajeto que lhe corresponde.
import { gsap, ScrollTrigger } from "../core/gsap.js";

export function init() {
  const section =
    document.querySelector(".section-services-body") ||
    document.querySelector(".services-layers")?.closest("section") ||
    document.querySelector(".services-layers")?.parentElement;
  if (!section) return;

  // Ícones da TIU 26: as partes que giram usam animateTransform (SVG); com movimento reduzido, ficam paradas
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    section.querySelectorAll(".service-icon svg").forEach((svg) => svg.pauseAnimations?.());
  }

  const layers = [...section.querySelectorAll(".services-layers .service-layer, .service-layer")];
  const desktopDarkPath = section.querySelector(
    ".services-path-svg-dark path, .services-path-svg-dark svg path, .service-path-svg-dark path, .service-path-svg-dark svg path, .services-path-svg path, .services-path-svg svg path",
  );
  const mobileDarkPath = section.querySelector(
    ".service-path-mobile-dark path, .service-path-mobile-dark svg path, .services-path-mobile-dark path, .services-path-mobile-dark svg path, .service-path-mobile path, .service-path-mobile svg path, .services-path-mobile path, .services-path-mobile svg path",
  );
  const darkPaths = [desktopDarkPath, mobileDarkPath].filter(Boolean);
  const scroller = document.querySelector(".page") || window;

  // 1. Linhas escuras começam sem desenho
  darkPaths.forEach((path) => {
    path.style.strokeLinecap = "round";
    path.style.strokeLinejoin = "round";
    gsap.set(path, { drawSVG: "0%" });
  });

  // 2. Ícone e balão de cada serviço começam fechados; guarda a largura natural do ícone
  const parts = layers.map((layer) => {
    const block = layer.querySelector(".service-block") || layer;
    const centerSvg = block.querySelector(".service-svg");
    const paraWrapper = block.querySelector(".service-block-para-wrapper");

    if (centerSvg) {
      const naturalWidth =
        centerSvg.getBoundingClientRect().width ||
        parseFloat(getComputedStyle(centerSvg).width) ||
        parseFloat(getComputedStyle(centerSvg).fontSize) * 2.5 ||
        40;
      centerSvg.dataset.targetWidth = naturalWidth;
      centerSvg.style.transformOrigin = "center center";
      centerSvg.style.willChange = "transform, width, opacity";
      centerSvg.style.flexShrink = "0";
      centerSvg.querySelectorAll("img, svg, .service-img").forEach((media) => {
        Object.assign(media.style, {
          width: "100%", height: "100%", maxWidth: "100%", maxHeight: "100%", objectFit: "contain", display: "block",
        });
      });
      gsap.set(centerSvg, { width: 0, scale: 0, opacity: 0, overflow: "hidden", margin: "0px" });
    }
    if (paraWrapper) {
      paraWrapper.style.transformOrigin = "center center";
      paraWrapper.style.willChange = "transform, opacity";
      gsap.set(paraWrapper, { scale: 0, rotation: 0, opacity: 0 });
    }
    return { centerSvg, paraWrapper };
  });

  // 3. Timeline mestre ligada ao scroll da seção
  const masterTl = gsap.timeline({
    scrollTrigger: {
      trigger: section,
      scroller,
      start: "top 70%",
      end: "bottom 70%",
      scrub: 1.2,
      invalidateOnRefresh: true,
    },
  });

  darkPaths.forEach((path) => masterTl.to(path, { drawSVG: "100%", ease: "none", duration: 1 }, 0));

  const total = parts.length;
  parts.forEach(({ centerSvg, paraWrapper }, index) => {
    const point = total > 1 ? index / (total - 1) : 0;
    const stepDuration = 0.14;
    const startTime = Math.max(0, point - 0.04);
    if (centerSvg) {
      masterTl.to(centerSvg, {
        width: () => parseFloat(centerSvg.dataset.targetWidth) || "auto",
        scale: 1, opacity: 1, duration: stepDuration, ease: "back.out(3.5)",
      }, startTime);
    }
    if (paraWrapper) {
      masterTl.to(paraWrapper, {
        scale: 1, rotation: -5, opacity: 1, duration: stepDuration, ease: "back.out(3.5)",
      }, startTime + 0.02);
    }
  });

  window.addEventListener("load", () => ScrollTrigger.refresh());
}
