// Porta de inline-02: preloader, agora com o logo TIU 26.
// Logo: fita corre até o U, o U é desenhado, logo sobe para o centro, letras T/I/2/6 saltam.
// Saída (só quando o logo terminou E a página carregou): traço rosa varre para baixo/direita,
// laranja para baixo/esquerda, e então "two26:loaderComplete" libera a hero.
import { gsap, ScrollTrigger } from "../core/gsap.js";
import { notifyLoaderComplete } from "../core/loader-signal.js";

const BG_STROKE_WIDTH_START = 3000;
const BG_STROKE_WIDTH_END = 1000;
const SWEEP_DURATION = 0.65;
// Paradas do traço da fita. No original (W em 33,5–57% da fita) eram "0% 7%" e "40% 47%".
// Na fita do TIU 26 o U ocupa 41–54,9%: mesmo comprimento visual do traço (~176 unidades = 7,75%)
// e mesma posição relativa sobre a letra.
const RIBBON_START = "0% 7.75%";
const RIBBON_AT_LETTER = "42.9% 50.7%";

function hideLoader(loader) {
  loader.style.display = "none";
  loader.style.pointerEvents = "none";
}

// Navegação interna (não recarregamento) pula o preloader, como no original.
function shouldSkip() {
  const nav = performance.getEntriesByType("navigation")[0];
  const isReload = nav?.type === "reload";
  const wasNavigated = sessionStorage.getItem("two26_navigated") === "true";
  document.addEventListener("click", (e) => {
    const link = e.target.closest("a[href]");
    const href = link?.getAttribute("href");
    if (
      href && !href.startsWith("#") && !href.startsWith("mailto:") && !href.startsWith("tel:") &&
      link.target !== "_blank" && !link.hasAttribute("download") && link.origin === location.origin
    ) sessionStorage.setItem("two26_navigated", "true");
  });
  if (wasNavigated && !isReload) {
    sessionStorage.removeItem("two26_navigated");
    return true;
  }
  return false;
}

function buildLogoTimeline(loader, logoSvg) {
  // TIU 26: os papéis vêm do próprio SVG (data-role), não da ordem dos paths
  const pathRibbon = logoSvg.querySelector('[data-role="ribbon"]');
  const pathW = logoSvg.querySelector('[data-role="stroke"]'); // o U em traço único (no original, o W)
  const letters = [...logoSvg.querySelectorAll('[data-role="letter"]')]; // T, I, 2, 6
  if (!pathRibbon || !pathW || !letters.length) return null;

  // Fita: começa sem comprimento e sem espessura
  pathRibbon.style.strokeLinecap = "round";
  pathRibbon.style.strokeLinejoin = "round";
  gsap.set(pathRibbon, { drawSVG: "0% 0%", strokeWidth: 0 });

  // W: traço reto, desenhado de 0%
  pathW.style.strokeLinecap = "butt";
  pathW.style.strokeLinejoin = "miter";
  pathW.setAttribute("stroke-linecap", "butt");
  pathW.setAttribute("stroke-linejoin", "miter");
  gsap.set(pathW, { drawSVG: "0%", strokeWidth: 19 });

  // Letras: escala 0, inclinação aleatória, girando em torno do próprio centro
  letters.forEach((letter) => {
    letter.setAttribute("stroke", "#FF5400");
    letter.setAttribute("stroke-linejoin", "round");
    const b = letter.getBBox();
    gsap.set(letter, {
      scale: 0,
      rotation: gsap.utils.random(-25, 25),
      strokeWidth: 6,
      svgOrigin: `${b.x + b.width / 2} ${b.y + b.height / 2}`,
    });
  });

  // Estado inicial aplicado: pode mostrar o SVG (evita piscar)
  logoSvg.style.visibility = "visible";
  loader.querySelectorAll(".logo-animation, .two26-logo-svg").forEach((el) => (el.style.visibility = "visible"));

  const tl = gsap.timeline({ delay: 0.25 }).timeScale(1.25);

  // A. Fita ganha espessura e viaja até o W
  tl.to(pathRibbon, { strokeWidth: 19, duration: 1, ease: "power2.in" }, 0)
    .to(pathRibbon, { drawSVG: RIBBON_START, duration: 0.7, ease: "power2.in" }, 0)
    .to(pathRibbon, { drawSVG: RIBBON_AT_LETTER, duration: 1.2, ease: "none" }, 0.7);

  // B. W é desenhado
  tl.to(pathW, { drawSVG: "100%", duration: 1.1, ease: "power2.out" }, "-=0.4");

  // C. Fita sai e afina
  tl.to(pathRibbon, { drawSVG: "100% 100%", duration: 1.1, ease: "power2.inOut" }, "-=0.5")
    .to(pathRibbon, { strokeWidth: 0, duration: 0.5, ease: "power2.in" }, "-=0.55");

  // D. SVG inteiro sobe para centralizar o logo completo
  let minY = Infinity;
  let maxY = -Infinity;
  [pathW, ...letters].forEach((p) => {
    const b = p.getBBox();
    minY = Math.min(minY, b.y);
    maxY = Math.max(maxY, b.y + b.height);
  });
  const viewBoxHeight = 1004;
  const offsetSVGUnits = (minY + maxY) / 2 - viewBoxHeight / 2;
  const svgRect = logoSvg.getBoundingClientRect();
  const scaleRatio = svgRect.height > 0 ? svgRect.height / viewBoxHeight : 1;
  tl.to(logoSvg, { y: -offsetSVGUnits * scaleRatio, duration: 0.8, ease: "power2.inOut" }, "+=0.1");

  // E. Letras saltam em sequência, o contorno some
  // No original eram 4 letras com 0,1 s entre elas (a última saltava em +0,3 s). O intervalo se ajusta ao
  // número de letras para a última sempre saltar nesse instante (TIU 26 tem 4: fica 0,1 s, igual ao original).
  const stagger = 0.3 / Math.max(1, letters.length - 1);
  tl.to(letters, { scale: 1, rotation: 0, duration: 0.6, stagger, ease: "back.out(3)" }, "-=0.2")
    .to(letters, { strokeWidth: 0, duration: 0.6, stagger, ease: "power1.in" }, "<");

  return tl;
}

export function init() {
  const loader = document.querySelector(".loader, [data-loader='two26']");
  if (!loader) return notifyLoaderComplete();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || shouldSkip()) {
    hideLoader(loader);
    return notifyLoaderComplete();
  }

  const bgSvg = loader.querySelector(".svg-bg-stroke, .loader-bg-svg, .loader-bg")?.querySelector("svg");
  const [pathOrangeBg, pathPinkBg] = bgSvg ? [...bgSvg.querySelectorAll("path")] : [];
  const logoContainer = loader.querySelector(".loader-inner, .logo-animation");
  const logoSvg = loader.querySelector(
    ".two26-logo-svg, .logo-reveal-svg, svg[data-logo='two26'], .logo-animation svg, .loader-inner svg",
  );

  const originalOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";

  // Os dois traços do fundo começam grossos o bastante para cobrir a tela
  [pathOrangeBg, pathPinkBg].forEach((p) => {
    if (!p) return;
    p.style.strokeLinecap = "round";
    p.setAttribute("stroke-linecap", "round");
    gsap.set(p, { x: 0, y: 0, drawSVG: "0% 100%", strokeWidth: BG_STROKE_WIDTH_START });
  });

  const logoTimeline = logoSvg ? buildLogoTimeline(loader, logoSvg) : null;

  // Saída só quando o logo terminou E a página carregou (trava de segurança de 6 s)
  let isWindowLoaded = document.readyState === "complete";
  let isLogoDone = false;
  let exitTriggered = false;
  const checkAndTriggerExit = () => {
    if (isLogoDone && isWindowLoaded && !exitTriggered) {
      exitTriggered = true;
      runExit();
    }
  };
  if (!isWindowLoaded) window.addEventListener("load", () => { isWindowLoaded = true; checkAndTriggerExit(); });
  if (logoTimeline) logoTimeline.eventCallback("onComplete", () => { isLogoDone = true; checkAndTriggerExit(); });
  else setTimeout(() => { isLogoDone = true; checkAndTriggerExit(); }, 2000);
  setTimeout(() => {
    if (!exitTriggered) { isWindowLoaded = true; isLogoDone = true; checkAndTriggerExit(); }
  }, 6000);

  function runExit() {
    const exitTl = gsap.timeline({
      onComplete: () => {
        document.body.style.overflow = originalOverflow;
        hideLoader(loader);
        ScrollTrigger.refresh();
        notifyLoaderComplete();
      },
    });
    exitTl.to({}, { duration: 0.2 }); // segura o logo completo um instante

    if (pathPinkBg) {
      exitTl.to(pathPinkBg, {
        drawSVG: "50% 100%", strokeWidth: BG_STROKE_WIDTH_END, y: 1800, x: 900,
        duration: SWEEP_DURATION, ease: "power2.inOut",
      }, "pinkStart");
    }
    if (logoContainer || logoSvg) {
      exitTl.to(logoContainer || logoSvg, { opacity: 0, duration: 0.15, ease: "power1.out" },
        "pinkStart+=" + SWEEP_DURATION * 0.2);
    }
    if (pathOrangeBg) {
      exitTl.to(pathOrangeBg, {
        drawSVG: "50% 100%", strokeWidth: BG_STROKE_WIDTH_END, y: 1800, x: -900,
        duration: SWEEP_DURATION, ease: "power2.inOut",
      }, "pinkStart+=" + SWEEP_DURATION * 0.25);
    }
  }
}
