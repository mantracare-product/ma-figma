
  import { createRoot } from "react-dom/client";
  import App from "./app/App.tsx";
  import "./styles/index.css";
  import "./lib/ruleEngine";
import { runRcmBootstrap } from "./lib/rcmBootstrap";

runRcmBootstrap();

  createRoot(document.getElementById("root")!).render(<App />);
  