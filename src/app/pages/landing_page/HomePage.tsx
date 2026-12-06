import { useEffect } from "react";
import Home from "./components/Home";

export default function HomePage() {
  useEffect(() => {
    document.title = "MantraAssist | AI Receptionist & AI Agents for Every Industry";
  }, []);

  return <Home />;
}
