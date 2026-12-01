// Porta de inline-21: footer.
// - Título: linhas sobem de dentro de máscaras (back.out 1.6) quando o footer chega a 80% da tela.
// - Logo gigante embaixo: começa achatado (scaleY 0.15), estica com o scroll (e com a velocidade)
//   e, perto do fim da página, solta num salto elástico até scaleY 1.
// - Links: letras saltam uma a uma com inclinação aleatória no hover.
import { gsap, ScrollTrigger, SplitText } from "../core/gsap.js";

const BOLD_SHADOW =
  "0.4px 0.4px 0 currentColor, -0.4px -0.4px 0 currentColor, 0.4px -0.4px 0 currentColor, -0.4px 0.4px 0 currentColor";
const NO_SHADOW = "0px 0px 0px rgba(0,0,0,0)";

// Hover de letras saltando (também usado pelos e-mails do overlay de contato)
export function splitKineticChars(link, charClass, wrapClass) {
  if (link.querySelector(`.${charClass}`)) return [];
  [...link.childNodes].forEach((node) => {
    if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim().length) return;
    const span = document.createElement("span");
    span.className = wrapClass;
    span.style.display = "inline-block";
    span.innerHTML = node.textContent
      .split("")
      .map((c) => (c === " " ? "&nbsp;" : `<span class="${charClass}">${c}</span>`))
      .join("");
    node.parentNode.replaceChild(span, node);
  });
  return [...link.querySelectorAll(`.${charClass}`)];
}

export function bindKineticHover(link, chars) {
  link.addEventListener("mouseenter", () => {
    chars.forEach((char, idx) => {
      gsap.to(char, {
        scale: 1.14,
        rotation: gsap.utils.random(-7, 7),
        textShadow: BOLD_SHADOW,
        duration: 0.38,
        delay: idx * 0.035,
        ease: "back.out(1.8)",
        overwrite: "auto",
        onComplete: () => {
          gsap.to(char, { scale: 1, rotation: 0, textShadow: NO_SHADOW, duration: 0.5, ease: "power2.out", overwrite: "auto" });
        },
      });
    });
  });
  link.addEventListener("mouseleave", () => {
    gsap.to(chars, {
      scale: 1, rotation: 0, textShadow: NO_SHADOW, duration: 0.35, stagger: 0.018, ease: "power2.out", overwrite: "auto",
    });
  });
}

async function initHeading(footer, scroller) {
  const headings = [...footer.querySelectorAll(
    ".footer-heading, h2.footer-heading, .footer-top-left h2, .footer-top-left .heading",
  )];
  if (!headings.length) return;
  // Mesmo cuidado das outras quebras por linha: espera a fonte definitiva antes de quebrar
  await document.fonts.ready;
  let allLines = [];
  headings.forEach((heading) => {
    const split = new SplitText(heading, { type: "lines", linesClass: "footer-heading-line" });
    split.lines.forEach((line) => {
      const mask = document.createElement("span");
      mask.className = "footer-heading-line-mask";
      line.parentNode.insertBefore(mask, line);
      mask.appendChild(line);
    });
    gsap.set(split.lines, { y: "115%", opacity: 0 });
    allLines = allLines.concat(split.lines);
  });
  gsap.to(allLines, {
    y: "0%", opacity: 1, duration: 0.8, stagger: 0.1, ease: "back.out(1.6)",
    scrollTrigger: {
      trigger: footer, scroller, start: "top 80%", toggleActions: "play none none none", invalidateOnRefresh: true,
    },
  });
}

function initStretchLogo(footer, scroller) {
  const logo = footer.querySelector(".footer-btm");
  if (!logo) return;
  gsap.set(logo, { scaleY: 0.15, transformOrigin: "bottom center", display: "block", willChange: "transform" });

  let hasBounced = false;
  const bounce = () => {
    if (hasBounced) return;
    hasBounced = true;
    gsap.killTweensOf(logo);
    gsap.to(logo, { scaleY: 1, duration: 1.4, ease: "elastic.out(1.2, 0.35)", overwrite: "auto" });
  };

  ScrollTrigger.create({
    trigger: footer,
    scroller,
    start: "top bottom",
    end: "bottom bottom",
    invalidateOnRefresh: true,
    onUpdate: (self) => {
      if (self.progress >= 0.9) {
        bounce();
        return;
      }
      hasBounced = false;
      const velStretch = Math.min(Math.abs(self.getVelocity() || 0) / 1500, 0.25);
      const base = self.direction === 1 ? 0.15 + self.progress * 1.15 + velStretch : 0.15 + self.progress * 0.95;
      gsap.to(logo, { scaleY: Math.max(0.15, Math.min(base, 1.4)), duration: 0.1, ease: "power1.out", overwrite: "auto" });
    },
    onLeave: bounce,
    onLeaveBack: () => {
      hasBounced = false;
      gsap.killTweensOf(logo);
      gsap.to(logo, { scaleY: 0.15, duration: 0.25, ease: "power2.out", overwrite: "auto" });
    },
  });
}

function initLinks(footer) {
  const links = [...footer.querySelectorAll(
    ".footer-link, a.footer-link, [class*='footer-link'], a[href^='mailto:'], .social-link a, .social-link",
  )].filter((l) => !l.classList.contains("footer-link-header") && !l.closest(".footer-link-header"));

  links.forEach((link) => {
    const chars = splitKineticChars(link, "footer-link-char", "footer-link-text-wrap");
    if (!chars.length) return;
    gsap.set(chars, { display: "inline-block", transformOrigin: "center center", scale: 1, rotation: 0, textShadow: NO_SHADOW });
    bindKineticHover(link, chars);
  });
}

export function init() {
  const footer = document.querySelector("footer, .footer, .footer-wrapper, [data-section='footer']");
  if (!footer) return;
  const scroller = document.querySelector(".page") || window;
  initHeading(footer, scroller);
  initStretchLogo(footer, scroller);
  initLinks(footer);
}
