// Porta de inline-15 (entrada dos cards + bloco final), inline-16 (hover com pincel)
// e inline-17 (botão "See all projects", mesmo efeito do CTA).
import { gsap, SplitText } from "../core/gsap.js";
import { initCtaButton } from "./cta-btn.js";

// ---------------------------------------------------------------------------
// inline-15
// ---------------------------------------------------------------------------
function initCardReveals(section, scroller) {
  const cards = [...section.querySelectorAll(
    ".projects-list .project-card, .projects-vertical-wrapper .project-card, .project-item .project-card, .project-card",
  )];

  cards.forEach((card, index) => {
    // Cada card vai para dentro de uma máscara que abre do centro (15% x 15%, raio 36 px)
    let mask = card.parentElement;
    if (!mask.classList.contains("project-card-clip-mask")) {
      mask = document.createElement("div");
      mask.className = "project-card-clip-mask";
      card.parentNode.insertBefore(mask, card);
      mask.appendChild(card);
    }
    gsap.set(mask, {
      clipPath: "inset(42.5% 42.5% 42.5% 42.5%)",
      webkitClipPath: "inset(42.5% 42.5% 42.5% 42.5%)",
      borderRadius: "36px",
      overflow: "hidden",
      willChange: "clip-path, border-radius",
    });

    // Card começa ampliado e inclinado em 3D, alternando o lado
    const even = index % 2 === 0;
    gsap.set(card, {
      scale: 1.45, rotationX: 25, rotationY: even ? -16 : 16, rotation: even ? -4 : 4,
      transformPerspective: 800, transformOrigin: "center center", willChange: "transform",
    });

    gsap.timeline({
      scrollTrigger: {
        trigger: mask, scroller, start: "top 85%",
        toggleActions: "play none none reverse", invalidateOnRefresh: true,
      },
    })
      .to(mask, {
        clipPath: "inset(0% 0% 0% 0%)", webkitClipPath: "inset(0% 0% 0% 0%)", borderRadius: "0px",
        duration: 1.25, ease: "power3.out",
      }, 0)
      .to(card, { scale: 1, rotationX: 0, rotationY: 0, rotation: 0, duration: 1.25, ease: "power3.out" }, 0);
  });
}

async function initProjectsEnd(section, scroller) {
  // Igual à hero: no original, sem a fonte em cache o SplitText mede com a Arial e o
  // texto sai em 5 linhas em vez de 3 (+136 px). Esperar a fonte fixa o layout desenhado.
  await document.fonts.ready;
  const projectsEnd = section.querySelector(".projects-end, .projects-end-inner-wrapper");
  if (!projectsEnd) return;
  const endPara = projectsEnd.querySelector(".projects-end-para, p, h2, h3, .heading");
  if (!endPara) return;
  const pills = [...projectsEnd.querySelectorAll(
    ".projects-pill-first, .projects-pill-second, .projects-pill-third, .projects-pill-fourth, [class*='projects-pill']",
  )];
  const projectBtn = projectsEnd.querySelector(".project-btn, .cta-btn, a[class*='btn']");

  // Texto linha a linha com máscara
  const split = new SplitText(endPara, { type: "lines", linesClass: "project-line" });
  split.lines.forEach((line) => {
    const mask = document.createElement("span");
    mask.className = "project-line-mask";
    line.parentNode.insertBefore(mask, line);
    mask.appendChild(line);
  });
  const lines = split.lines;
  gsap.set(endPara, { opacity: 1 });
  gsap.set(lines, { y: "115%", opacity: 0 });

  const innerOf = (pill) => pill.querySelector("span, [class*='text'], div");
  pills.forEach((pill) => {
    gsap.set(pill, { opacity: 0, scale: 0.4, y: 20, transformOrigin: "center center" });
    const inner = innerOf(pill);
    if (inner) gsap.set(inner, { opacity: 0, y: 15, display: "inline-block" });
  });

  const btnText = projectBtn?.querySelector(".cta-text, [class*='text'], span");
  if (projectBtn) {
    gsap.set(projectBtn, { opacity: 0, scale: 0.4, y: 20, transformOrigin: "center center" });
    if (btnText) gsap.set(btnText, { opacity: 0, y: 15, display: "inline-block" });
  }

  const masterTl = gsap.timeline({
    paused: true,
    scrollTrigger: {
      trigger: projectsEnd, scroller, start: "top 80%",
      toggleActions: "play none none none", invalidateOnRefresh: true,
      onEnter: () => masterTl.play(),
    },
  });
  masterTl.timeScale(0.75);

  masterTl.to(lines, { y: "0%", opacity: 1, duration: 0.85, stagger: 0.12, ease: "back.out(1.4)" }, 0);
  const totalLinesTime = lines.length * 0.12 + 0.5;

  pills.forEach((pill, i) => {
    const start = 0.2 + (i / Math.max(1, pills.length)) * totalLinesTime * 0.7;
    masterTl.to(pill, { opacity: 1, scale: 1, y: 0, duration: 0.55, ease: "back.out(2.5)" }, start);
    const inner = innerOf(pill);
    if (inner) masterTl.to(inner, { opacity: 1, y: 0, duration: 0.5, ease: "back.out(1.6)" }, start + 0.15);
  });

  if (projectBtn) {
    const btnStart = totalLinesTime + 0.15;
    masterTl.to(projectBtn, { opacity: 1, scale: 1, y: 0, duration: 0.55, ease: "back.out(2.5)" }, btnStart);
    if (btnText) masterTl.to(btnText, { opacity: 1, y: 0, duration: 0.5, ease: "back.out(1.6)" }, btnStart + 0.15);
  }
}

// ---------------------------------------------------------------------------
// inline-16: hover com pincel (traço da frente, depois máscara revelando a 2ª imagem)
// ---------------------------------------------------------------------------
const MASK_PATH_D =
  "M25.007 729.507C25.007 729.507 136.507 1065.7 290.007 969.007C506.711 832.495 -164.765 175.16 89.5069 44.5066C315.057 -71.3883 462.507 559.507 615.507 515.007C768.507 470.507 615.507 25.0068 615.507 25.0068";
const TARGET_STROKE_WIDTH = 1200;

function initCardHover(card, index) {
  const imgWrapper = card.querySelector(".project-card-img-wrapper");
  if (!imgWrapper) return;
  imgWrapper.style.position = "relative";
  imgWrapper.style.overflow = "hidden";

  const baseImg = imgWrapper.querySelector(".project-img");
  const hoverImg = imgWrapper.querySelector(".project-img-hover");
  const svgContainer = imgWrapper.querySelector(".project-img-svg");

  if (baseImg) {
    Object.assign(baseImg.style, {
      display: "block", width: "100%", height: "100%", objectFit: "cover", objectPosition: "center",
    });
  }

  // Traço colorido da frente
  let fgPath = null;
  if (svgContainer) {
    Object.assign(svgContainer.style, {
      position: "absolute", top: "0", left: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "2",
    });
    const innerSvg = svgContainer.querySelector("svg");
    if (innerSvg) {
      Object.assign(innerSvg.style, { width: "100%", height: "100%", display: "block", overflow: "visible" });
      if (!innerSvg.getAttribute("viewBox")) innerSvg.setAttribute("viewBox", "0 0 709 1012");
      innerSvg.setAttribute("preserveAspectRatio", "xMidYMid slice");
    }
    fgPath = svgContainer.querySelector("path");
    if (fgPath) {
      fgPath.style.strokeLinecap = "round";
      fgPath.style.strokeLinejoin = "round";
      fgPath.style.willChange = "stroke-dashoffset, stroke-width";
    }
  }

  // Imagem de hover dentro de uma máscara SVG com o mesmo pincel
  let maskPath = null;
  if (hoverImg) {
    const imgSrc = hoverImg.currentSrc || hoverImg.getAttribute("src") || hoverImg.getAttribute("data-src") || "";
    hoverImg.style.display = "none";
    const maskId = `project-mask-${index}`;
    const maskSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    maskSvg.setAttribute("class", "project-card-mask-overlay");
    maskSvg.setAttribute("viewBox", "0 0 709 1012");
    maskSvg.setAttribute("preserveAspectRatio", "xMidYMid slice");
    Object.assign(maskSvg.style, {
      position: "absolute", top: "0", left: "0", width: "100%", height: "100%",
      pointerEvents: "none", zIndex: "3", overflow: "visible",
    });
    maskSvg.innerHTML = `
      <defs>
        <mask id="${maskId}" maskUnits="userSpaceOnUse" x="-200" y="-200" width="1109" height="1412">
          <path class="mask-brush-path" d="${MASK_PATH_D}" stroke="#FFFFFF" stroke-width="0" stroke-linecap="round" stroke-linejoin="round" fill="none" />
        </mask>
      </defs>
      <image href="${imgSrc}" xlink:href="${imgSrc}" x="0" y="0" width="709" height="1012" preserveAspectRatio="xMidYMid slice" mask="url(#${maskId})" />
    `;
    imgWrapper.appendChild(maskSvg);

    const svgImg = maskSvg.querySelector("image");
    if (!hoverImg.complete) {
      hoverImg.addEventListener("load", () => {
        const fresh = hoverImg.currentSrc || hoverImg.getAttribute("src") || hoverImg.src;
        if (fresh && svgImg) {
          svgImg.setAttribute("href", fresh);
          svgImg.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", fresh);
        }
      });
    }
    maskPath = maskSvg.querySelector(".mask-brush-path");
    if (maskPath) maskPath.style.willChange = "stroke-dashoffset, stroke-width";
  }

  const arrow = card.querySelector(".projects-arrow");
  const arrowTarget = arrow ? arrow.querySelector("svg") || arrow : null;
  if (arrowTarget) gsap.set(arrowTarget, { transformOrigin: "center center", rotation: 0, scale: 1, willChange: "transform" });

  // Desenho de cima para baixo (100% 100% é o topo do traço)
  [fgPath, maskPath].filter(Boolean).forEach((p) => gsap.set(p, { drawSVG: "100% 100%", strokeWidth: 0 }));

  const hoverTl = gsap.timeline({ paused: true, defaults: { ease: "power1.inOut" } });
  if (fgPath) hoverTl.to(fgPath, { drawSVG: "0% 100%", strokeWidth: TARGET_STROKE_WIDTH, duration: 0.95 }, 0);
  if (maskPath) hoverTl.to(maskPath, { drawSVG: "0% 100%", strokeWidth: TARGET_STROKE_WIDTH, duration: 1.05 }, 0.35);
  if (arrowTarget) {
    hoverTl
      .to(arrowTarget, { rotation: -45, duration: 0.28, ease: "power2.out" }, 0)
      .to(arrowTarget, { rotation: 0, duration: 0.65, ease: "elastic.out(1.15, 0.35)" }, 0.28);
  }

  card.addEventListener("mouseenter", () => hoverTl.timeScale(1).play());
  card.addEventListener("mouseleave", () => hoverTl.timeScale(1.3).reverse());
}

export function init() {
  const scroller = document.querySelector(".page") || window;
  const section = document.querySelector(".section-projects, section.projects, [data-section='projects']");
  if (section) {
    initCardReveals(section, scroller);
    initProjectsEnd(section, scroller);
  }
  document.querySelectorAll(".project-card").forEach(initCardHover);
  document.querySelectorAll(".project-btn").forEach(initCtaButton);
}
