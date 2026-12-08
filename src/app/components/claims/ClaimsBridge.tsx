import { useEffect } from "react";
import { toast } from "sonner";
import { BRIDGE, adoptWindow, sendToRcm } from "../../../lib/mantraBridge";
import { applyTeamSync, sendAllRaised, type TeamSync } from "../../../lib/claimRaise";

/**
 * Listens for the claims team's app (RCM.MA). It answers "hello" with every raised claim,
 * applies the team's updates to the claims, and tells the clinic when the team asks for something.
 */
export default function ClaimsBridge() {
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const m = e.data;
      if (!m || m.app !== BRIDGE) return;
      adoptWindow(e.source as Window);
      if (m.kind === "hello") {
        sendToRcm({ kind: "hello", from: "ma", reply: true });
        sendAllRaised();
      } else if (m.kind === "team.sync") {
        const r = applyTeamSync(m as TeamSync);
        r?.fresh.forEach((a) =>
          toast("Claims team needs something", { description: `${r.claim.patientName}: ${a.title}`, duration: 8000 }),
        );
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  return null;
}
