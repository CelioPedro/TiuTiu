// Substituto mínimo do player de vídeo de fundo do webflow.js (removido no clone).
// O webflow.js não deixa os vídeos `.w-background-video` com autoplay tocarem quando o sistema
// pede movimento reduzido: eles ficam parados no primeiro quadro. Volta a tocar se a preferência mudar.
const query = matchMedia("(prefers-reduced-motion: reduce)");

function apply(videos) {
  videos.forEach((video) => {
    if (query.matches) {
      // Sem quadro de vídeo carregado, aparece o pôster (background-image do próprio <video>),
      // que é o que o original mostra
      video.removeAttribute("autoplay");
      video.preload = "none";
      video.pause();
      video.load();
    } else {
      video.setAttribute("autoplay", "");
      video.preload = "auto";
      video.play().catch(() => {});
    }
  });
}

export function initWebflowBgVideo(root = document) {
  const videos = [...root.querySelectorAll(".w-background-video[data-autoplay='true'] video")];
  if (!videos.length) return;
  if (query.matches) apply(videos);
  query.addEventListener("change", () => apply(videos));
}
