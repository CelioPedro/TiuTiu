// Links da landing para o app (agendamento / área do cliente).
// - computador de desenvolvimento: o app local (npm run dev em ../app, porta 5228);
// - GitHub Pages: o app fica na subpasta app/ do mesmo endereço (…/TiuTiu/app/);
// - domínio próprio: https://app.tiu26.com.br.
function enderecoDoApp() {
  if (["localhost", "127.0.0.1"].includes(location.hostname)) return "http://localhost:5228";
  if (location.hostname.endsWith("github.io")) return location.origin + import.meta.env.BASE_URL + "app";
  return "https://app.tiu26.com.br";
}

export function initAppLinks() {
  const app = enderecoDoApp();
  for (const a of document.querySelectorAll("[data-app-link]")) {
    a.href = app + (a.getAttribute("data-app-link") || "/");
  }
}
