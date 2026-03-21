import "./index.css";
import { loadSystemState } from "./system/systemState";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

async function boot() {
  await loadSystemState();

  const root = ReactDOM.createRoot(
    document.getElementById("root") as HTMLElement
  );

  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}

boot();
