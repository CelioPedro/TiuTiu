// Porta de inline-24 (ramo da home): Lenis dentro de .page + scrollerProxy do ScrollTrigger.
import Lenis from "lenis";
import { gsap, ScrollTrigger } from "./gsap.js";

export function initScroll() {
  const wrapper = document.querySelector(".page");
  if (!wrapper) return null;
  const content = wrapper.children.length > 1 ? wrapper : wrapper.firstElementChild || wrapper;
  const isTouch = matchMedia("(pointer: coarse)").matches;

  const updateViewportHeight = () => {
    document.documentElement.style.setProperty("--vh", window.innerHeight * 0.01 + "px");
    wrapper.style.height = window.innerHeight + "px";
    window.lenis?.resize();
    ScrollTrigger.refresh();
  };
  updateViewportHeight();
  window.addEventListener("resize", updateViewportHeight);
  window.addEventListener("orientationchange", () => setTimeout(updateViewportHeight, 200));
  window.visualViewport?.addEventListener("resize", updateViewportHeight);

  const lenis = new Lenis({
    wrapper,
    content,
    orientation: "vertical",
    gestureOrientation: "vertical",
    smoothWheel: true,
    infinite: false,
    duration: isTouch ? 1.1 : 1.7,
    wheelMultiplier: 0.9,
    touchMultiplier: isTouch ? 1.6 : 2.6,
    touchInertiaMultiplier: isTouch ? 18 : 50,
    syncTouch: true,
    syncTouchLerp: isTouch ? 0.09 : 0.35,
    touchInertiaExponent: 2,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  });
  window.lenis = lenis;

  wrapper.querySelectorAll("img").forEach((img) => {
    if (!img.complete) img.addEventListener("load", () => lenis.resize());
  });

  lenis.on("scroll", ScrollTrigger.update);
  ScrollTrigger.scrollerProxy(wrapper, {
    scrollTop(value) {
      if (arguments.length) lenis.scrollTo(value, { immediate: true });
      return lenis.scroll;
    },
    getBoundingClientRect: () => ({
      top: 0, left: 0,
      width: wrapper.clientWidth || window.innerWidth,
      height: wrapper.clientHeight || window.innerHeight,
    }),
    pinType: "transform",
  });
  ScrollTrigger.defaults({ scroller: wrapper });
  ScrollTrigger.addEventListener("refresh", () => lenis.resize());
  ScrollTrigger.refresh();
  window.addEventListener("load", () => { updateViewportHeight(); ScrollTrigger.refresh(); });

  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  return lenis;
}

export function jumpToSection(name) {
  const el = document.querySelector(`.section-${name}`);
  if (!el || !window.lenis) return;
  ScrollTrigger.refresh();
  window.lenis.scrollTo(el, { immediate: true, force: true });
  ScrollTrigger.update();
}
