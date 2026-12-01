// Porta de inline-14: faixa de cards em loop infinito.
// Anda 1,5 px por tick (x nível de velocidade), inverte com a direção do scroll e acelera
// com a velocidade dele; cards perto do centro encolhem para 0.95.
import { gsap, ScrollTrigger } from "../core/gsap.js";

function initWrapper(wrapper, scroller) {
  if (wrapper.dataset.marqueeInitialized === "true") return;
  wrapper.dataset.marqueeInitialized = "true";

  const track = wrapper.querySelector(".showcase-slider") || wrapper.querySelector("[class*='showcase-slider']");
  if (!track) return;
  const initialSlides = [...track.querySelectorAll(".showcase-slide")];
  if (!initialSlides.length) return;

  Object.assign(wrapper.style, { overflow: "hidden", position: "relative", width: "100%" });
  Object.assign(track.style, { display: "flex", flexDirection: "row", willChange: "transform", width: "max-content" });

  // Nível de velocidade (1 a 5, +30% por nível) lido de data-marquee-speed / data-speed / data-speed-level
  const speedSource =
    wrapper.closest("[data-marquee-speed]") || wrapper.closest("[data-speed]") ||
    wrapper.closest("[data-speed-level]") || wrapper.closest(".section-slider-showcase") || wrapper;
  const rawSpeed =
    speedSource?.getAttribute("data-marquee-speed") || speedSource?.getAttribute("data-speed") ||
    speedSource?.getAttribute("data-speed-level") || wrapper.getAttribute("data-marquee-speed") ||
    wrapper.getAttribute("data-speed") || track.getAttribute("data-marquee-speed");
  let speedLevel = 1;
  const parsed = parseFloat(rawSpeed);
  if (!isNaN(parsed) && parsed > 0) speedLevel = Math.max(1, Math.min(parsed, 5));
  const speedMultiplier = 1 + (speedLevel - 1) * 0.3;
  const BASE_SPEED = 1.5 * speedMultiplier;

  // Clona conjuntos até cobrir pelo menos 3,5 telas
  const numInitial = initialSlides.length;
  const setsNeeded = Math.max(3, Math.ceil((window.innerWidth * 3.5) / (initialSlides[0].offsetWidth * numInitial || 1000)));
  for (let s = 1; s < setsNeeded; s++) {
    initialSlides.forEach((slide) => {
      const clone = slide.cloneNode(true);
      clone.classList.add("is-marquee-clone");
      clone.style.flexShrink = "0";
      clone.style.willChange = "transform";
      clone.style.transformOrigin = "center center";
      track.appendChild(clone);
    });
  }
  const allSlides = [...track.querySelectorAll(".showcase-slide")];

  // Largura exata de um conjunto (distância do 1º slide ao 1º clone)
  let setWidth = 0;
  const measureSetWidth = () => {
    const first = allSlides[0];
    const firstClone = allSlides[numInitial];
    const exact = first && firstClone ? firstClone.offsetLeft - first.offsetLeft : 0;
    if (exact > 0) { setWidth = exact; return; }
    const ts = getComputedStyle(track);
    const gap = parseFloat(ts.columnGap || ts.gap) || 0;
    let total = 0;
    initialSlides.forEach((slide) => {
      const st = getComputedStyle(slide);
      total += (slide.offsetWidth || slide.getBoundingClientRect().width) +
        parseFloat(st.marginLeft || 0) + parseFloat(st.marginRight || 0) + gap;
    });
    if (total > 0) setWidth = total;
  };
  measureSetWidth();
  track.querySelectorAll("img").forEach((img) => {
    if (!img.complete) img.addEventListener("load", measureSetWidth, { once: true });
  });
  window.addEventListener("load", measureSetWidth);
  window.addEventListener("resize", measureSetWidth);

  // Direção e impulso vindos do scroll
  let currentX = 0;
  let targetDirection = -1;
  let currentDirection = -1;
  let scrollVelocityBoost = 0;
  ScrollTrigger.create({
    trigger: document.body,
    scroller,
    start: "top top",
    end: "bottom bottom",
    onUpdate: (self) => {
      const dir = self.direction === 1 ? -1 : 1;
      targetDirection = dir;
      scrollVelocityBoost = Math.min(Math.abs(self.getVelocity() || 0) / 220, 10 * speedMultiplier) * dir;
    },
  });

  gsap.ticker.add(() => {
    currentDirection += (targetDirection - currentDirection) * 0.06;
    scrollVelocityBoost *= 0.92;
    currentX += BASE_SPEED * currentDirection + scrollVelocityBoost;
    if (setWidth > 0) {
      while (currentX <= -setWidth) currentX += setWidth;
      while (currentX > 0) currentX -= setWidth;
    }
    gsap.set(track, { x: currentX, force3D: true });

    // Escala inversa por proximidade do centro: 0.95 no centro -> 1 nas laterais
    const wr = wrapper.getBoundingClientRect();
    const center = wr.left + wr.width / 2;
    const halfWidth = wr.width * 0.45 || 400;
    allSlides.forEach((slide) => {
      const r = slide.getBoundingClientRect();
      const normDist = Math.min(1, Math.abs(r.left + r.width / 2 - center) / halfWidth);
      gsap.set(slide, { scale: 0.95 + 0.05 * normDist, transformOrigin: "center center" });
    });
  });
}

export function init() {
  const scroller = document.querySelector(".page") || window;
  const all = [...document.querySelectorAll(".section-slider-wrapper, .section-slider-showcase .section-slider-wrapper")];
  const targets = all.length
    ? [...new Set(all)]
    : [...document.querySelectorAll(".section-slider-showcase, [data-section='showcase']")];
  targets.forEach((w) => initWrapper(w, scroller));
}
