// Flags de URL para captura e desenvolvimento:
//   ?skipLoader       pula o preloader (a hero aparece direto)
//   ?section=about    rola até .section-about ao carregar (sem animação de scroll)
//   ?static           desliga todas as animações das seções (só layout)
const q = new URLSearchParams(location.search);
export const flags = {
  skipLoader: q.has("skipLoader") || q.has("static") || q.has("section"),
  section: q.get("section"),
  static: q.has("static"),
};
const root = document.documentElement;
if (flags.skipLoader) root.classList.add("skip-loader");
if (flags.static) root.classList.add("is-static");
