import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { AvisoProvider } from "./components/Aviso";
import { SessaoProvider } from "./lib/sessao";
import "./styles.css";
import "./styles-agenda.css";
import "./styles-tutor.css";
import "./styles-whats.css";
import "./styles-desktop.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SessaoProvider>
      <AvisoProvider>
        <App />
      </AvisoProvider>
    </SessaoProvider>
  </StrictMode>,
);
