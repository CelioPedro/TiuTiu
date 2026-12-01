// Porta de inline-19: depoimentos como um baralho.
// Clique na metade de cima: o cartão da frente voa para cima e volta para o fundo do monte.
// Metade de baixo: o cartão do fundo desce por baixo e sobe para a frente.
// Seta personalizada segue o mouse (para cima / para baixo); risquinhos laterais marcam o cartão ativo.
import { gsap } from "../core/gsap.js";

const ANGLE_PALETTE = [-7.5, 6.8, -5.5, 8.2, -8.5, 6.2, -7.0, 7.8];

export function init() {
  const bodyBg = document.querySelector(".testimonials-body-bg");
  if (!bodyBg) return;

  const cards = bodyBg.querySelectorAll(".testimonial-item").length
    ? [...bodyBg.querySelectorAll(".testimonial-item")]
    : [...bodyBg.querySelectorAll(".testimonial-card")];
  const total = cards.length;
  if (!total) return;

  // O GSAP passa a ser a única fonte de transform dos cartões
  cards.forEach((card) => {
    const inner = card.querySelector(".testimonial-card, [class*='testimonial-card']");
    if (inner && inner !== card) {
      Object.assign(inner.style, { transform: "none", position: "relative", top: "auto", left: "auto", margin: "0 auto" });
    }
  });

  const sidebar = bodyBg.querySelector(".side-bar");
  const navArrow = bodyBg.querySelector(".nav-arrow");
  const rotations = cards.map((_, i) => ANGLE_PALETTE[i % ANGLE_PALETTE.length]);
  let currentIndex = 0;
  let isAnimating = false;

  // 1. Monte inicial
  cards.forEach((card, i) => {
    const order = (i - currentIndex + total) % total;
    card.style.zIndex = total - order;
    card.style.willChange = "transform";
    card.style.backfaceVisibility = "hidden";
    gsap.set(card, {
      xPercent: 0, yPercent: 0, x: 0, y: 0,
      rotation: i === currentIndex ? 0 : rotations[i],
      opacity: 1, scale: 1, force3D: true, transformOrigin: "center center",
    });
  });

  // 2. Risquinhos laterais
  const ticks = [];
  const updateSidebar = (active, animate = true) => {
    ticks.forEach((tick, idx) => {
      const vars = { width: idx === active ? 34 : 14, opacity: idx === active ? 1 : 0.35 };
      if (animate) gsap.to(tick, { ...vars, duration: 0.35, ease: "power2.out", overwrite: "auto" });
      else gsap.set(tick, vars);
    });
  };
  if (sidebar) {
    sidebar.innerHTML = "";
    Object.assign(sidebar.style, { display: "flex", alignItems: "center", justifyContent: "center", gap: "1em", pointerEvents: "none" });
    for (let i = 0; i < total; i++) {
      const tick = document.createElement("div");
      tick.className = "sidebar-tick";
      Object.assign(tick.style, { height: "2px", borderRadius: "2px", backgroundColor: "#FFFFFF", transformOrigin: "right center" });
      sidebar.appendChild(tick);
      ticks.push(tick);
    }
    updateSidebar(currentIndex, false);
  }

  // 3. Seta que segue o mouse (só desktop)
  const isTouch = matchMedia("(pointer: coarse)").matches || window.innerWidth < 992;
  if (navArrow) {
    if (isTouch) {
      navArrow.style.display = "none";
    } else {
      Object.assign(navArrow.style, {
        position: "absolute", top: "0px", left: "0px", right: "auto", bottom: "auto",
        margin: "0px", pointerEvents: "none", zIndex: "999",
      });
      gsap.set(navArrow, { scale: 0, opacity: 0, rotation: 0, xPercent: -50, yPercent: -50, transformOrigin: "center center", force3D: true });
      const setX = gsap.quickTo(navArrow, "x", { duration: 0.15, ease: "power2.out" });
      const setY = gsap.quickTo(navArrow, "y", { duration: 0.15, ease: "power2.out" });
      let dir = 0;
      const local = (e) => {
        const r = bodyBg.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top, h: r.height };
      };
      bodyBg.addEventListener("mouseenter", (e) => {
        const p = local(e);
        gsap.set(navArrow, { x: p.x, y: p.y });
        dir = p.y < p.h / 2 ? 0 : 180;
        gsap.set(navArrow, { rotation: dir });
        gsap.to(navArrow, { scale: 1, opacity: 1, duration: 0.3, ease: "back.out(2)", overwrite: "auto" });
      });
      bodyBg.addEventListener("mousemove", (e) => {
        const p = local(e);
        setX(p.x);
        setY(p.y);
        const target = p.y < p.h / 2 ? 0 : 180;
        if (dir !== target) {
          dir = target;
          gsap.to(navArrow, { rotation: target, duration: 0.25, ease: "power2.out", overwrite: "auto" });
        }
      });
      bodyBg.addEventListener("mouseleave", () => {
        gsap.to(navArrow, { scale: 0, opacity: 0, duration: 0.2, ease: "power2.in", overwrite: "auto" });
      });
    }
  }

  // 4. Embaralhar
  const reorderZIndices = () => {
    cards.forEach((card, i) => {
      card.style.zIndex = total - ((i - currentIndex + total) % total);
      if (i !== currentIndex) {
        gsap.to(card, { rotation: rotations[i], xPercent: 0, yPercent: 0, duration: 0.35, ease: "power2.out", overwrite: "auto" });
      }
    });
  };

  function goToNextCard() {
    if (isAnimating || total <= 1) return;
    isAnimating = true;
    const outIdx = currentIndex;
    const outCard = cards[outIdx];
    const nextIndex = (currentIndex + 1) % total;
    gsap.to(cards[nextIndex], { rotation: 0, xPercent: 0, yPercent: 0, duration: 0.35, ease: "power2.out" });
    gsap.to(outCard, {
      yPercent: -140,
      rotation: rotations[outIdx] + (outIdx % 2 === 0 ? 9 : -9),
      duration: 0.38,
      ease: "power2.inOut",
      onComplete: () => {
        currentIndex = nextIndex;
        reorderZIndices();
        outCard.style.zIndex = 1;
        gsap.to(outCard, {
          yPercent: 0, rotation: rotations[outIdx], duration: 0.38, ease: "power2.out",
          onComplete: () => { reorderZIndices(); isAnimating = false; },
        });
      },
    });
    updateSidebar(nextIndex, true);
  }

  function goToPrevCard() {
    if (isAnimating || total <= 1) return;
    isAnimating = true;
    const prevIndex = (currentIndex - 1 + total) % total;
    const inCard = cards[prevIndex];
    gsap.to(cards[currentIndex], { rotation: rotations[currentIndex], xPercent: 0, yPercent: 0, duration: 0.35, ease: "power2.out" });
    gsap.to(inCard, {
      yPercent: 120,
      rotation: rotations[prevIndex] + (prevIndex % 2 === 0 ? 8 : -8),
      duration: 0.38,
      ease: "power2.inOut",
      onComplete: () => {
        currentIndex = prevIndex;
        reorderZIndices();
        inCard.style.zIndex = total + 10;
        gsap.to(inCard, {
          yPercent: 0, rotation: 0, duration: 0.38, ease: "power2.out",
          onComplete: () => { reorderZIndices(); isAnimating = false; },
        });
      },
    });
    updateSidebar(prevIndex, true);
  }

  // 5. Swipe vertical (toque)
  let startY = 0;
  let startX = 0;
  let isSwipe = false;
  bodyBg.addEventListener("touchstart", (e) => {
    if (e.touches.length === 1) {
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      isSwipe = false;
    }
  }, { passive: true });
  bodyBg.addEventListener("touchend", (e) => {
    if (e.changedTouches.length !== 1) return;
    const dy = e.changedTouches[0].clientY - startY;
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 30) {
      isSwipe = true;
      dy < 0 ? goToNextCard() : goToPrevCard();
    }
  }, { passive: true });

  // 6. Clique: metade de cima = próximo, metade de baixo = anterior
  bodyBg.addEventListener("click", (e) => {
    if (e.target.closest("a, button") || isSwipe) return;
    const r = bodyBg.getBoundingClientRect();
    e.clientY - r.top < r.height / 2 ? goToNextCard() : goToPrevCard();
  });
}
