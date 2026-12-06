import { useEffect } from "react";
import { Outlet } from "react-router";
import Header, { MENU_SCRIPT } from "./components/Header";
import Footer from "./components/Footer";
import RunEnhancements from "./components/RunEnhancements";
import "./styles/globals.css";
import "./styles/health.css";
import "./styles/redesign.css";

export default function LandingLayout() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-menu-root]");
    if (root && !root.dataset.menuBound) {
      root.dataset.menuBound = "1";
      try {
        new Function(MENU_SCRIPT)();
      } catch (err) {
        console.error("Menu script failed", err);
      }
    }
  }, []);

  return (
    <div className="ma-landing">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header />
      <Outlet />
      <Footer />
      <RunEnhancements />
    </div>
  );
}
