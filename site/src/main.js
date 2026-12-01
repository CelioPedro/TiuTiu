import { flags } from "./core/flags.js";
import { initScroll, jumpToSection } from "./core/scroll.js";
import { notifyLoaderComplete } from "./core/loader-signal.js";
import { initWebflowBgVideo } from "./core/webflow-bg-video.js";
import { initAppLinks } from "./core/app-link.js";

// Seções: cada módulo é a porta do script inline original correspondente.
// Imports estáticos (como os scripts inline do original, presentes desde o carregamento):
// o preloader precisa começar no DOMContentLoaded, sem esperar outros módulos.
import * as loader from "./sections/loader.js";    // F3  inline-02
import * as nav from "./sections/nav.js";          // F2  inline-03/06
import * as cta from "./sections/cta-btn.js";      // F2  inline-05
import * as contact from "./sections/contact.js";  // F8  inline-10
import * as hero from "./sections/hero.js";        // F2  inline-11/12
import * as about from "./sections/about.js";      // F4  inline-13
import * as headings from "./sections/headings.js"; // F5 inline-01
import * as slider from "./sections/slider.js";    // F5  inline-14
import * as projects from "./sections/projects.js"; // F5 inline-15/16/17
import * as services from "./sections/services.js"; // F6 inline-18
import * as testimonials from "./sections/testimonials.js"; // F7 inline-19
import * as faq from "./sections/faq.js";          // F7  inline-20
import * as footer from "./sections/footer.js";    // F8  inline-21

// Mesma ordem dos scripts inline no original (01 títulos, 03-06 nav/CTA, 10 contato, 11-12 hero ... 20 FAQ, 21 footer).
const sections = [headings, nav, cta, contact, hero, about, slider, projects, services, testimonials, faq, footer];

function boot() {
  // Links para o app de agendamento (local no desenvolvimento, app.tiu26.com.br publicado)
  initAppLinks();
  // Vídeos de fundo do Webflow: parados com movimento reduzido (como o webflow.js faz)
  initWebflowBgVideo();
  if (flags.static) {
    initScroll();
    return;
  }
  // 1. Preloader primeiro (ou libera direto quem espera por ele)
  if (flags.skipLoader) notifyLoaderComplete();
  else loader.init();
  // 2. Rolagem e seções
  initScroll();
  sections.forEach((s) => s.init?.());
  if (flags.section) requestAnimationFrame(() => jumpToSection(flags.section));
  document.documentElement.classList.add("is-ready");
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
