// Porta de inline-20: FAQ em acordeão com um item sempre aberto.
// Abrir: pergunta encolhe para 50% (75% < 992 px) e ganha borda, balão da resposta cresce
// do canto inferior direito com salto, selo "26" salta, texto sobe.
import { gsap } from "../core/gsap.js";

const getOpenWidth = () => (window.innerWidth >= 992 ? "50%" : "75%");

const partsOf = (item) => ({
  qBlock: item.querySelector(".question-block"),
  aBlock: item.querySelector(".faq-block-btm, .faq-answer-block"),
  logo: item.querySelector(".faq-logo"),
  answerText: item.querySelector(".faq-answer"),
});

function openItem(item) {
  const { qBlock, aBlock, logo, answerText } = partsOf(item);
  item.classList.add("is-open");
  const tl = gsap.timeline({ defaults: { ease: "power2.out" } });
  if (qBlock) tl.to(qBlock, { width: getOpenWidth(), borderWidth: "1px", duration: 0.45 }, 0);
  if (aBlock) {
    gsap.set(aBlock, { display: "flex", flexDirection: "row", justifyContent: "flex-end", overflow: "hidden", opacity: 1 });
    tl.fromTo(aBlock, { height: 0, scale: 0 }, {
      height: "auto", scale: 1, duration: 0.5, ease: "back.out(1.6)",
      onComplete: () => gsap.set(aBlock, { overflow: "visible" }),
    }, 0.05);
  }
  if (logo) tl.to(logo, { scale: 1, duration: 0.45, ease: "back.out(2)" }, 0.15);
  if (answerText) tl.to(answerText, { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }, 0.35);
}

function closeItem(item) {
  const { qBlock, aBlock, logo, answerText } = partsOf(item);
  item.classList.remove("is-open");
  const tl = gsap.timeline({ defaults: { ease: "power2.inOut" } });
  if (answerText) tl.to(answerText, { opacity: 0, y: 15, duration: 0.22, ease: "power2.in" }, 0);
  if (logo) tl.to(logo, { scale: 0, duration: 0.25, ease: "power2.in" }, 0.12);
  if (aBlock) {
    gsap.set(aBlock, { overflow: "hidden" });
    tl.to(aBlock, {
      scale: 0, height: 0, opacity: 0, duration: 0.4, ease: "power2.inOut",
      onComplete: () => gsap.set(aBlock, { display: "none" }),
    }, 0.15);
  }
  if (qBlock) tl.to(qBlock, { width: "100%", borderWidth: "0px", duration: 0.45, ease: "power2.out" }, 0.18);
}

export function init() {
  const items = [...document.querySelectorAll(".faq-item, .faq-block")];
  const faqItems = items.filter((item) => item.classList.contains("faq-item") || !item.closest(".faq-item"));
  if (!faqItems.length) return;
  let activeItem = null;

  // 1. Estado inicial: o primeiro aberto, os outros fechados
  faqItems.forEach((item, index) => {
    const { qBlock, aBlock, logo, answerText } = partsOf(item);
    if (qBlock) { qBlock.style.cursor = "pointer"; qBlock.style.willChange = "width, border-width"; }
    if (aBlock) { aBlock.style.transformOrigin = "right bottom"; aBlock.style.willChange = "transform, height, opacity"; }
    if (logo) { logo.style.transformOrigin = "center center"; logo.style.willChange = "transform"; }
    if (answerText) answerText.style.willChange = "transform, opacity";

    if (index === 0) {
      activeItem = item;
      item.classList.add("is-open");
      if (qBlock) gsap.set(qBlock, { borderWidth: "1px", width: getOpenWidth() });
      if (aBlock) {
        gsap.set(aBlock, {
          height: "auto", display: "flex", flexDirection: "row", justifyContent: "flex-end",
          overflow: "visible", scale: 1, opacity: 1, transformOrigin: "right bottom",
        });
      }
      if (logo) gsap.set(logo, { scale: 1 });
      if (answerText) gsap.set(answerText, { opacity: 1, y: 0 });
    } else {
      item.classList.remove("is-open");
      if (qBlock) gsap.set(qBlock, { borderWidth: "0px", width: "100%" });
      if (aBlock) {
        gsap.set(aBlock, { height: 0, display: "none", overflow: "hidden", scale: 0, opacity: 0, transformOrigin: "right bottom" });
      }
      if (logo) gsap.set(logo, { scale: 0 });
      if (answerText) gsap.set(answerText, { opacity: 0, y: 20 });
    }
  });

  window.addEventListener("resize", () => {
    const q = activeItem?.querySelector(".question-block");
    if (q) gsap.set(q, { width: getOpenWidth() });
  });

  // 2. Clique: fecha o ativo e abre o clicado (sempre um aberto)
  faqItems.forEach((item) => {
    (item.querySelector(".question-block") || item).addEventListener("click", () => {
      if (item === activeItem) return;
      if (activeItem) closeItem(activeItem);
      openItem(item);
      activeItem = item;
    });
  });
}
