import { createRoot, hydrateRoot } from "react-dom/client";
import { HomeApp } from "./HomeApp";
import "./styles.css";
import "./design-system.css";
import "./landing.css";
import "./reference.css";

if (import.meta.env.DEV) {
  import("react-grab");
}

// Static hash destinations are restored after React renders them. Browser pixel
// restoration could otherwise overwrite the anchor after a language change.
history.scrollRestoration = window.location.hash ? "manual" : "auto";

const root = document.getElementById("root");
if (root?.firstElementChild) hydrateRoot(root, <HomeApp />);
else if (root) createRoot(root).render(<HomeApp />);
