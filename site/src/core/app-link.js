// Links da landing para o app (agendamento / área do cliente).
// Publicado: https://app.tiu26.com.br. No computador de desenvolvimento: o app local (npm run dev em ../app).
const APP = ["localhost", "127.0.0.1"].includes(location.hostname) ? "http://localhost:5228" : "https://app.tiu26.com.br";

export function initAppLinks() {
  for (const a of document.querySelectorAll("[data-app-link]")) {
    a.href = APP + (a.getAttribute("data-app-link") || "/");
  }
}
