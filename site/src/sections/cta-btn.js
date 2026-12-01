// Porta de inline-05 (repetido em 09/22 no original: aqui roda uma vez).
// Fill que escala 10x, seta balançando em loop e botão magnético com retorno elástico.
import { gsap } from "../core/gsap.js";

export function initCtaButton(btn) {
  const text = btn.querySelector(".cta-text");
  const arrow = btn.querySelector(".cta-btn-arrow, .svg-arrow-cta");
  const fillHover = btn.querySelector(".cta-btn-fill-hover");
  const inner = [text, arrow].filter(Boolean);
  let arrowLoop = null;

  btn.addEventListener("mouseenter", () => {
    if (fillHover) gsap.to(fillHover, { scale: 10, duration: 0.55, ease: "power2.out", overwrite: "auto" });
    if (arrow) {
      gsap.set(arrow, { transformOrigin: "center center" });
      arrowLoop?.kill();
      arrowLoop = gsap.timeline({ repeat: -1, repeatDelay: 0.2 })
        .to(arrow, { rotation: -25, duration: 0.22, ease: "power2.out" })
        .to(arrow, { rotation: 0, duration: 0.4, ease: "back.out(2.5)" });
    }
  });

  btn.addEventListener("mousemove", (e) => {
    const rect = btn.getBoundingClientRect();
    const cx = rect.left - (gsap.getProperty(btn, "x") || 0) + rect.width / 2;
    const cy = rect.top - (gsap.getProperty(btn, "y") || 0) + rect.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    gsap.to(btn, { x: dx * 0.35, y: dy * 0.35, duration: 0.3, ease: "power2.out", overwrite: "auto" });
    if (inner.length) gsap.to(inner, { x: dx * 0.15, y: dy * 0.15, duration: 0.3, ease: "power2.out", overwrite: "auto" });
  });

  btn.addEventListener("mouseleave", () => {
    arrowLoop?.kill();
    arrowLoop = null;
    if (arrow) gsap.to(arrow, { rotation: 0, duration: 0.35, ease: "power2.out", overwrite: "auto" });
    gsap.to(btn, { x: 0, y: 0, duration: 0.8, ease: "elastic.out(1.1, 0.4)", overwrite: "auto" });
    if (inner.length) gsap.to(inner, { x: 0, y: 0, duration: 0.8, ease: "elastic.out(1.1, 0.4)", overwrite: "auto" });
    if (fillHover) gsap.to(fillHover, { scale: 1, duration: 0.45, ease: "power2.out", overwrite: "auto" });
  });
}

export function init() {
  document.querySelectorAll(".cta-btn").forEach(initCtaButton);
}
