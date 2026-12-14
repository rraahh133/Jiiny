import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource-variable/geist";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "./styles/theme.css";
import "./styles/components.css";
import "./styles/overlays.css";
import "./styles/layout.css";
import "./styles/chat.css";
import "./styles/transcript.css";
import "./styles/orchestra.css";
import "./styles/board.css";
import "./styles/views.css";
import "./styles/home.css";
import "./styles/home-parts.css";
import "./styles/home-art.css";
import "./styles/home-lower.css";
import "./styles/memory.css";
import { App } from "./App";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
