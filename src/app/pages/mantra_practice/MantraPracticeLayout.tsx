import { Outlet } from "react-router";
import MantraPracticeHeader from "./components/MantraPracticeHeader";
import MantraPracticeFooter from "./components/MantraPracticeFooter";
import "./styles/mantraPractice.css";

export default function MantraPracticeLayout() {
  return (
    <div className="mp-page">
      <MantraPracticeHeader />
      <main>
        <Outlet />
      </main>
      <MantraPracticeFooter />
    </div>
  );
}
