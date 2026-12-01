// Porta de inline-10: overlay de contato "Let's Talk".
// Abrir (qualquer .cta-btn / .nav-btn / link de contato): o traço do .svg-tcontact se desenha e
// engorda até 1600 px cobrindo a tela; em seguida entram logo, botão fechar, letras do título
// (salto com inclinação), linhas do parágrafo, palavras e e-mails, pílulas sociais e a foto.
// Fechar (botão ou Esc): tudo some em 0.3 s e o traço recolhe.
import { gsap, SplitText } from "../core/gsap.js";
import { splitKineticChars, bindKineticHover } from "./footer.js";

const BOLD_SHADOW =
  "0.4px 0.4px 0 currentColor, -0.4px -0.4px 0 currentColor, 0.4px -0.4px 0 currentColor, -0.4px 0.4px 0 currentColor";
const NO_SHADOW = "0px 0px 0px rgba(0,0,0,0)";
const PILL_TEXT = ".contact-social-link, [class*='link'], [class*='text'], span";

const wrapInMask = (el, className, inline = false) => {
  const mask = document.createElement("span");
  mask.className = className;
  if (inline) mask.style.display = "inline-block";
  el.parentNode.insertBefore(mask, el);
  mask.appendChild(el);
};

export function init() {
  const page = document.querySelector(".contact-page, [data-contact-page]");
  if (!page) return;

  const closeBtn = document.querySelector(".close-btn, .close-btn-wrapper a, [data-contact-close]");
  const openTriggers = [...document.querySelectorAll(
    "[data-contact-trigger], .cta-btn, .nav-btn, a[href='#contact'], a[href*='contact']",
  )].filter((b) => !b.closest(".contact-page") && !b.classList.contains("close-btn") && !b.hasAttribute("data-contact-close"));

  const navbar = page.querySelector(".contact-navbar");
  const content = page.querySelector(".contact-content");
  const headings = [...page.querySelectorAll(".contact-heading, .contact-left h2")];
  const paras = [...page.querySelectorAll(".contact-para, .contact-left p")];
  const emailHeadings = [...page.querySelectorAll(".email-heading, .contact-right .email-heading")];
  const emailLinks = [...page.querySelectorAll(".email-link, a[href^='mailto:']")];
  const socials = [...page.querySelectorAll(".contact-social")];
  const img = page.querySelector(".contact-img, .contact-img-wrap img, .contact-img-wrap");
  const paths = [...page.querySelectorAll(
    ".contact-transition svg path, .svg-tcontact svg path, .contact-transition path, .svg-tcontact path",
  )];
  const logo = navbar?.querySelector(".navbar-logo-contact, .logo-svg, a[class*='logo'], .navbar-logo-cont") || null;
  const closeText = closeBtn?.querySelector(".back-btn-txt, [class*='txt'], [class*='text'], span") || null;
  const lenOf = (p) => (p.getTotalLength ? p.getTotalLength() : 3000);

  let isOpen = false;
  let openTl = null;
  let headingChars = [];
  let paraLines = [];
  let emailWords = [];

  function reset() {
    if (openTl) openTl.kill();
    if (content) gsap.set(content, { opacity: 1, y: 0 });
    if (navbar) gsap.set(navbar, { opacity: 1, y: 0 });
    if (logo) gsap.set(logo, { scale: 0, opacity: 0, x: 0, y: 0, xPercent: 0, yPercent: 0, transformOrigin: "center center" });
    if (closeBtn) {
      gsap.set(closeBtn, { opacity: 0, scale: 0.4, y: 20, transformOrigin: "center center" });
      if (closeText) gsap.set(closeText, { opacity: 0, y: 15, display: "inline-block" });
    }
    paths.forEach((p) => gsap.set(p, { strokeDasharray: lenOf(p), strokeDashoffset: lenOf(p), strokeWidth: "0px" }));
    if (headingChars.length) gsap.set(headingChars, { opacity: 0, scale: 0.5, rotation: 0, textShadow: NO_SHADOW });
    if (paraLines.length) gsap.set(paraLines, { y: "115%", opacity: 0 });
    if (emailWords.length) gsap.set(emailWords, { y: "105%", opacity: 0 });
    if (emailLinks.length) gsap.set(emailLinks, { opacity: 0, y: 15 });
    const emailChars = page.querySelectorAll(".contact-email-char");
    if (emailChars.length) gsap.set(emailChars, { scale: 1, rotation: 0, textShadow: NO_SHADOW });
    if (socials.length) {
      gsap.set(socials, { opacity: 0, scale: 0.4, y: 20, transformOrigin: "center center" });
      socials.forEach((pill) => {
        const t = pill.querySelector(PILL_TEXT);
        if (t) gsap.set(t, { opacity: 0, y: 15, display: "inline-block" });
      });
    }
    if (img) {
      gsap.set(img, {
        opacity: 0, scale: 0.8, x: 0, y: 0, yPercent: 0, xPercent: 0,
        rotation: gsap.utils.random(-3, 3), transformOrigin: "bottom center",
      });
    }
  }

  // Quebras de texto: esperam a fonte definitiva (as linhas do parágrafo dependem dela)
  const ready = document.fonts.ready.then(() => {
    headings.forEach((h) => {
      headingChars = headingChars.concat(new SplitText(h, { type: "chars,words", charsClass: "contact-heading-char" }).chars);
    });
    paras.forEach((p) => {
      const split = new SplitText(p, { type: "lines", linesClass: "contact-para-line" });
      split.lines.forEach((line) => wrapInMask(line, "contact-para-line-mask"));
      paraLines = paraLines.concat(split.lines);
    });
    emailHeadings.forEach((eh) => {
      const split = new SplitText(eh, { type: "words", wordsClass: "contact-word" });
      split.words.forEach((w) => wrapInMask(w, "contact-word-mask", true));
      emailWords = emailWords.concat(split.words);
    });
    emailLinks.forEach((el) => {
      const chars = splitKineticChars(el, "contact-email-char", "contact-email-text-wrap");
      if (chars.length) bindKineticHover(el, chars);
    });
    reset();
  });
  reset();

  function open() {
    if (isOpen) return;
    isOpen = true;
    page.classList.add("is-active");
    Object.assign(page.style, { display: "flex", visibility: "visible", pointerEvents: "auto" });
    reset();
    openTl = gsap.timeline();

    paths.forEach((p, i) => {
      openTl.fromTo(p, { strokeDashoffset: lenOf(p), strokeWidth: "0px" },
        { strokeDashoffset: 0, strokeWidth: "1600px", duration: 0.9, ease: "power2.inOut" }, i * 0.1);
    });
    const t0 = paths.length ? 0.45 : 0;

    if (logo) openTl.to(logo, { scale: 1, opacity: 1, x: 0, y: 0, duration: 0.65, ease: "back.out(2.2)" }, t0);
    if (closeBtn) {
      openTl.to(closeBtn, { opacity: 1, scale: 1, y: 0, duration: 0.7, ease: "back.out(2.5)" }, t0 + 0.1);
      if (closeText) openTl.to(closeText, { opacity: 1, y: 0, duration: 0.6, ease: "back.out(1.6)" }, t0 + 0.22);
    }
    headingChars.forEach((char, idx) => {
      const at = t0 + 0.15 + idx * 0.022;
      openTl.to(char, {
        opacity: 1, scale: 1.1, rotation: gsap.utils.random(-6, 6), textShadow: BOLD_SHADOW, duration: 0.45, ease: "back.out(2)",
      }, at);
      openTl.to(char, { scale: 1, rotation: 0, textShadow: NO_SHADOW, duration: 0.6, ease: "power2.out" }, at + 0.45);
    });
    if (paraLines.length) {
      openTl.to(paraLines, { y: "0%", opacity: 1, duration: 0.85, stagger: 0.1, ease: "back.out(1.4)" }, t0 + 0.3);
    }
    if (emailWords.length) {
      openTl.to(emailWords, { y: "0%", opacity: 1, duration: 0.7, stagger: 0.06, ease: "back.out(1.5)" }, t0 + 0.25);
    }
    if (emailLinks.length) {
      openTl.to(emailLinks, { y: 0, opacity: 1, duration: 0.7, stagger: 0.08, ease: "back.out(1.5)" }, t0 + 0.35);
    }
    socials.forEach((pill, i) => {
      const at = t0 + 0.45 + i * 0.12;
      openTl.to(pill, { opacity: 1, scale: 1, y: 0, duration: 0.7, ease: "back.out(2.5)" }, at);
      const t = pill.querySelector(PILL_TEXT);
      if (t) openTl.to(t, { opacity: 1, y: 0, duration: 0.6, ease: "back.out(1.6)" }, at + 0.15);
    });
    if (img) {
      openTl.to(img, { opacity: 1, scale: 1, x: 0, y: 0, rotation: 0, duration: 0.75, ease: "back.out(1.8)" }, t0 + 0.4);
    }
  }

  function close() {
    if (!isOpen) return;
    if (openTl) openTl.kill();
    const tl = gsap.timeline({
      onComplete: () => {
        page.classList.remove("is-active");
        Object.assign(page.style, { display: "none", visibility: "hidden", pointerEvents: "none" });
        isOpen = false;
        reset();
      },
    });
    tl.to([closeBtn, content, socials].filter(Boolean), { opacity: 0, y: -15, duration: 0.3, ease: "power2.in" }, 0);
    if (logo) tl.to(logo, { opacity: 0, scale: 0.85, duration: 0.3, ease: "power2.in" }, 0);
    if (img) tl.to(img, { opacity: 0, scale: 0.85, duration: 0.3, ease: "power2.in" }, 0);
    paths.forEach((p) => tl.to(p, { strokeDashoffset: lenOf(p), strokeWidth: "0px", duration: 0.45, ease: "power2.in" }, 0.1));
  }

  const requestOpen = () => ready.then(open);

  openTriggers.forEach((t) => t.addEventListener("click", (e) => { e.preventDefault(); requestOpen(); }));
  if (closeBtn) closeBtn.addEventListener("click", (e) => { e.preventDefault(); close(); });

  // Delegação no documento (pega qualquer .cta-btn, inclusive os criados depois)
  document.addEventListener("click", (e) => {
    const cta = e.target.closest(".cta-btn, [data-contact-trigger]");
    if (cta && !cta.closest(".contact-page")) {
      e.preventDefault();
      requestOpen();
      return;
    }
    if (e.target.closest(".close-btn, [data-contact-close]")) {
      e.preventDefault();
      close();
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen) close();
  });
}
