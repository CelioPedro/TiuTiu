// Porta de inline-03 (repetido em 04/07/08 no original: aqui roda uma vez)
// e inline-06 (menu hambúrguer + morph do ícone).
import { gsap } from "../core/gsap.js";

function initNavbarBtns() {
  document.querySelectorAll(".navbar-link-btn").forEach((btn) => {
    btn.querySelectorAll("svg").forEach((svg) => {
      svg.style.overflow = "visible";
      svg.style.width = "100%";
      svg.style.height = "100%";
    });
    const paths = btn.querySelectorAll(".stroke-fill path, .stroke-fill-code path, svg path");
    if (!paths.length) return;
    const strokeFill = btn.querySelector(".stroke-fill");
    if (strokeFill) strokeFill.style.pointerEvents = "none";

    paths.forEach((path) => {
      path.style.strokeLinecap = "round";
      path.style.strokeLinejoin = "round";
      const targetStrokeWidth = parseFloat(path.getAttribute("stroke-width")) || 36;
      gsap.set(path, { drawSVG: "0%", strokeWidth: 0 });
      const tl = gsap.timeline({ paused: true, defaults: { ease: "power1.inOut" } });
      tl.to(path, { drawSVG: "100%", strokeWidth: targetStrokeWidth, duration: 0.5 });
      btn.addEventListener("mouseenter", () => tl.timeScale(1).play());
      btn.addEventListener("mouseleave", () => tl.timeScale(1.4).reverse());
    });
  });
}

function initMobileMenu() {
  const hamNavbar = document.querySelector(".ham-navbar");
  const toggleButtons = [...document.querySelectorAll(
    ".two26-nav-toggle-btn, .two26-toggle-btn, .menu-btn, .nav-toggle, [data-menu-toggle]",
  )];
  const svgEls = [...document.querySelectorAll(".two26-toggle-svg, .target-svg")];
  const orangeOf = (svg) => svg.querySelector(".orange-path") || svg.querySelectorAll("path")[0];
  const crossOf = (svg) => svg.querySelector(".cross-path") || svg.querySelectorAll("path")[1];

  let isMenuOpen = false;
  let navTimeline = null;
  let iconTimeline = null;

  // 1. Morph do ícone (ferradura <-> cruz a 45°)
  if (svgEls.length) {
    const orangePath = orangeOf(svgEls[0]);
    const crossPath = crossOf(svgEls[0]);
    if (orangePath && crossPath) {
      const orangeTotalLen = orangePath.getTotalLength();
      const crossTotalLen = crossPath.getTotalLength() || 20;
      const stemLen = 20.0;
      let horseshoeLen = orangeTotalLen * 0.44;
      for (let len = 0; len < orangeTotalLen; len += 0.2) {
        const pt = orangePath.getPointAtLength(len);
        if (len > 30 && pt.x <= 9.05 && Math.abs(pt.y - 16.02) < 0.3) { horseshoeLen = len; break; }
      }
      const finalOffset = -(orangeTotalLen - stemLen);

      svgEls.forEach((svg) => {
        const op = orangeOf(svg);
        const cp = crossOf(svg);
        if (op) {
          op.style.strokeDasharray = `${horseshoeLen} ${orangeTotalLen}`;
          op.style.strokeDashoffset = "0";
        }
        if (cp) {
          cp.style.strokeDasharray = `${crossTotalLen} ${crossTotalLen}`;
          cp.style.strokeDashoffset = `${crossTotalLen}`;
          gsap.set(cp, { strokeWidth: 0 });
        }
        gsap.set(svg, { rotation: 0, transformOrigin: "center center" });
      });

      const dash = { len: horseshoeLen, offset: 0 };
      const crosses = svgEls.map(crossOf).filter(Boolean);
      iconTimeline = gsap.timeline({ paused: true })
        .to(dash, {
          len: stemLen, offset: finalOffset, duration: 0.85, ease: "power2.inOut",
          onUpdate: () => svgEls.forEach((svg) => {
            const op = orangeOf(svg);
            if (op) {
              op.style.strokeDasharray = `${dash.len} ${orangeTotalLen}`;
              op.style.strokeDashoffset = `${dash.offset}`;
            }
          }),
        }, 0)
        .to(crosses, { strokeWidth: 4, duration: 0.12, ease: "back.out(2)" }, 0.1)
        .to(crosses, { strokeDashoffset: 0, duration: 0.6, ease: "power2.out" }, 0.2)
        .to(svgEls, { rotation: 45, duration: 0.85, ease: "power3.inOut" }, 0);
    }
  }

  // 2. Menu em tela cheia
  const linksContainer = hamNavbar?.querySelector(".hamburger-links");
  const linkItems = linksContainer ? [...linksContainer.children] : [];

  function openMenu() {
    if (isMenuOpen) return;
    isMenuOpen = true;
    iconTimeline?.play();
    if (!hamNavbar) return;
    document.body.style.overflow = "hidden";
    hamNavbar.classList.add("is-open");
    hamNavbar.style.display = "flex";
    hamNavbar.style.pointerEvents = "auto";
    navTimeline?.kill();
    navTimeline = gsap.timeline();
    navTimeline.fromTo(hamNavbar, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "power2.out" }, 0);
    linkItems.forEach((item, index) => {
      navTimeline.fromTo(item,
        { opacity: 0, x: -35, y: 50, scale: 0.4, rotation: gsap.utils.random(-10, 10) },
        { opacity: 1, x: 0, y: 0, scale: 1, rotation: 0, duration: 0.75, ease: "back.out(2.2)" },
        0.15 + index * 0.09);
    });
  }

  function closeMenu() {
    if (!isMenuOpen) return;
    iconTimeline?.reverse();
    if (!hamNavbar) { isMenuOpen = false; return; }
    navTimeline?.kill();
    navTimeline = gsap.timeline({
      onComplete: () => {
        hamNavbar.classList.remove("is-open");
        hamNavbar.style.display = "none";
        hamNavbar.style.pointerEvents = "none";
        document.body.style.overflow = "";
        isMenuOpen = false;
      },
    });
    if (linkItems.length) {
      navTimeline.to(linkItems, { opacity: 0, y: 20, scale: 0.8, duration: 0.25, stagger: 0.04, ease: "power2.in" }, 0);
    }
    navTimeline.to(hamNavbar, { opacity: 0, duration: 0.3, ease: "power2.inOut" }, 0.1);
  }

  const toggleMenu = (e) => { e?.stopPropagation(); isMenuOpen ? closeMenu() : openMenu(); };
  toggleButtons.forEach((btn) => btn.addEventListener("click", toggleMenu));
  linkItems.forEach((item) => {
    const clickable = item.tagName.toLowerCase() === "a" ? item : item.querySelector("a");
    clickable?.addEventListener("click", closeMenu);
  });
  window.__two26MobileMenu = { open: openMenu, close: closeMenu, toggle: toggleMenu, isOpen: () => isMenuOpen };
}

export function init() {
  initNavbarBtns();
  initMobileMenu();
}
