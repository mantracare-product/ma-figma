import { useNavigate } from "react-router";
import { Button } from "../components/ui/Button";

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-subtle">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-fg-alt mb-4">404</h1>
        <p className="text-xl text-fg-tertiary-alt mb-8">Page not found</p>
        <Button onClick={() => navigate("/")}>Go to Home</Button>
      </div>
    </div>
  );
}
