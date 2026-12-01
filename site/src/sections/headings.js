// Porta de inline-01: título de seção com uma cópia laranja atrás que segue o ponteiro
// (1 a 4 px na direção do mouse) e volta com elástico ao sair.
import { gsap } from "../core/gsap.js";

const MAX_OFFSET = 4;

function initWrapper(headingWrapper) {
  const headings = headingWrapper.querySelectorAll(".section-heading");
  if (headings.length < 2) return;
  const primary = headings[0];
  const orange =
    headingWrapper.querySelector(".section-heading.orange, .section-heading.is-orange, .section-heading[class*='orange']") ||
    headings[1];
  if (!orange || orange === primary) return;

  headingWrapper.style.position = "relative";
  Object.assign(primary.style, { position: "relative", zIndex: "2", pointerEvents: "none" });
  Object.assign(orange.style, {
    position: "absolute", top: "0", left: "0", width: "100%", height: "100%",
    zIndex: "1", pointerEvents: "none", margin: "0", willChange: "transform",
  });

  const hoverZone = headingWrapper.closest(".section-projects-header") || headingWrapper.parentElement || headingWrapper;

  hoverZone.addEventListener("pointermove", (e) => {
    const rect = headingWrapper.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const maxRadius = Math.max(rect.width, rect.height) / 2 || 100;
    const intensity = Math.min(1, Math.max(0.25, Math.hypot(dx, dy) / maxRadius));
    const angle = Math.atan2(dy, dx);
    gsap.to(orange, {
      x: Math.cos(angle) * intensity * MAX_OFFSET,
      y: Math.sin(angle) * intensity * MAX_OFFSET,
      duration: 0.2, ease: "power1.out", overwrite: "auto",
    });
  }, { passive: true });

  hoverZone.addEventListener("pointerleave", () => {
    gsap.to(orange, { x: 0, y: 0, duration: 0.6, ease: "elastic.out(1.1, 0.4)", overwrite: "auto" });
  });
}

export function init() {
  let wrappers = [...document.querySelectorAll(".section-heading-wrapper")];
  if (!wrappers.length) {
    wrappers = [...document.querySelectorAll(".section-projects-header")].map(
      (h) => h.querySelector(".section-heading-wrapper") || h,
    );
  }
  wrappers.forEach(initWrapper);
}
