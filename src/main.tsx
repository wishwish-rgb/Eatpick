import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import "./liquid-glass.css";
import "./product-redesign.css";
import "./clean-ui.css";
import "./meal-ui.css";
import "./motion-reveal.css";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
