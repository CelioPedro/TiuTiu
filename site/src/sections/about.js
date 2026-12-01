// Porta de inline-13: About fixado na tela por 2200 px de scroll (desktop).
// Cada letra passa de laranja translúcido -> laranja forte, maior e inclinada -> preto,
// em onda pelo parágrafo; as três pills aparecem em 35%, 72% e 96% do trajeto.
import { gsap, SplitText } from "../core/gsap.js";

const getPinDistance = () => {
  const w = window.innerWidth;
  if (w < 480) return 1150;
  if (w < 992) return 1550;
  return 2200;
};

function initSection(section, scroller) {
  const aboutPara = section.querySelector(".about-para");
  const pills = section.querySelectorAll(".about-pill");
  if (!aboutPara) return;

  gsap.set(section, { willChange: "transform", backfaceVisibility: "hidden", force3D: true });

  const { chars } = new SplitText(aboutPara, { type: "chars, words", charsClass: "about-char" });
  if (!chars.length) return;

  gsap.set(chars, {
    color: "rgba(255, 84, 0, 0.45)",
    scale: 1,
    rotation: 0,
    display: "inline-block",
    transformOrigin: "center center",
    textShadow: "0px 0px 0px rgba(255,84,0,0)",
    willChange: "transform, color",
    backfaceVisibility: "hidden",
  });

  if (pills.length) {
    gsap.set(pills, {
      opacity: 0, scale: 0.6, y: 24, transformOrigin: "center center",
      willChange: "transform, opacity", backfaceVisibility: "hidden",
    });
  }

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: section,
      scroller,
      start: "top top",
      end: () => `+=${getPinDistance()}`,
      pin: section,
      pinSpacing: true,
      scrub: window.innerWidth < 992 ? 0.6 : 0.8,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      fastScrollEnd: true,
      preventOverlaps: true,
    },
  });

  // A onda percorre as letras nos primeiros 85 "pontos" da timeline (~100 no total)
  const letterAnimSpan = 85;
  chars.forEach((char, i) => {
    const startTime = (i / chars.length) * letterAnimSpan;
    tl.to(char, {
      color: "#FF5400",
      scale: 1.12,
      rotation: () => gsap.utils.random(-4, 4),
      textShadow: "0.6px 0.6px 0 #FF5400, -0.6px -0.6px 0 #FF5400, 0.6px -0.6px 0 #FF5400, -0.6px 0.6px 0 #FF5400",
      duration: 3.5,
      ease: "power1.out",
    }, startTime);
    tl.to(char, {
      color: "#000000",
      scale: 1,
      rotation: 0,
      textShadow: "0px 0px 0px rgba(0,0,0,0)",
      duration: 3.5,
      ease: "power1.inOut",
    }, startTime + 3.5);
  });

  // Pills nos marcos do trajeto
  [35, 72, 96].forEach((at, i) => {
    if (pills[i]) tl.to(pills[i], { opacity: 1, scale: 1, y: 0, duration: 6, ease: "back.out(2)" }, at);
  });
}

export function init() {
  const scroller = document.querySelector(".page") || window;
  document.querySelectorAll(".section-about").forEach((s) => initSection(s, scroller));
}
