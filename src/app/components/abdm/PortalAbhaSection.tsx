import { useEffect, useState } from "react";
import { abdm, type AbhaLink } from "../../../lib/abdm";
import { maskAbhaNumber } from "../../../lib/abdm/compare";

/** The patient's view of their ABHA. It cannot create, edit, link or unlink. */
export default function PortalAbhaSection({ orgId, link }: { orgId: string; link: AbhaLink | null }) {
  const [card, setCard] = useState("");
  useEffect(() => setCard(""), [link?.patientId]);

  return (
    <section className="bg-surface rounded-3xl border border-line/90 p-5 shadow-xs space-y-3" aria-label="ABHA">
      <h3 className="text-xs font-bold text-fg">ABHA (view only)</h3>
      {link ? (
        <>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
            <dt className="text-fg-muted">Number</dt>
            <dd className="font-semibold text-fg-soft">{maskAbhaNumber(link.abhaNumber)}</dd>
            <dt className="text-fg-muted">Address</dt>
            <dd className="font-semibold text-fg-soft break-all">{link.preferredAddress}</dd>
            <dt className="text-fg-muted">Verified</dt>
            <dd className="font-semibold text-fg-soft">{new Date(link.verifiedAt).toLocaleDateString()}</dd>
          </dl>
          <button
            type="button"
            className="text-xs font-bold text-primary-fg-600 cursor-pointer"
            onClick={() => (card ? setCard("") : abdm.getCard(orgId, link.profile).then((c) => setCard(c.dataUrl)))}
          >
            {card ? "Hide card" : "View card"}
          </button>
          {card && <img src={card} alt="Sample ABHA card" className="max-w-full" />}
        </>
      ) : (
        <p className="text-xs text-fg-muted">No ABHA is linked to your record.</p>
      )}
      <p className="text-xs text-fg-muted">To correct these details, ask the clinic.</p>
    </section>
  );
}
