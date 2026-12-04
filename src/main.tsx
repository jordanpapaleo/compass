import { applyTerminalSettings } from "@jordanpapaleo/voltron-ui/terminal";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./lib/icons";
import { useAppearance } from "./store/appearance";
import "./styles/globals.css";

applyTerminalSettings();

// Apply the saved theme and text size before the first paint (no flash).
useAppearance.getState().apply();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
