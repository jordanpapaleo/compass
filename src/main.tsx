import { applyTerminalSettings } from "@jordanpapaleo/voltron-ui/terminal";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./lib/icons";
import { applyCompassTypography } from "./lib/typography";
import { useAppearance } from "./store/appearance";
import "./styles/globals.css";

applyTerminalSettings();

applyCompassTypography();

// Apply the saved theme before the first paint (no flash).
useAppearance.getState().apply();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
