import InlineScript from './InlineScript';
import { AGENTS_SCRIPT } from './scripts';

/** "Meet the agents" (navy band): industry tabs that swap the agent cards and the integrations marquee. Card copy lives in the script below. */
export default function MeetTheAgents() {
  return (
  <section className="mta-band">
    <span className="mta-blob mta-blob-a" aria-hidden="true" />
    <span className="mta-blob mta-blob-b" aria-hidden="true" />
    <div className="wrap">
      <div className="mta" id="mtaRoot">
        <div className="mta-head">
          <div>
            <p className="mta-eyebrow">
              Meet the agents
            </p>
            <h2 className="mta-title">
              {"Your AI team for "}
              <span className="mta-hl" id="mtaHl">
                healthcare.
              </span>
            </h2>
            <p className="mta-sub" id="mtaSub" />
          </div>
          <div className="mta-count" aria-hidden="true">
            <strong id="mtaCount">
              06
            </strong>
            <span>
              <b>
                AI agents
              </b>
              working as one team
            </span>
          </div>
        </div>
        <div className="mta-tabs" role="tablist" aria-label="Industries">
          <span className="mta-ind" id="mtaInd" />
          <div className="mta-tab is-active" role="tab" aria-selected="true" tabIndex={0} data-k="health">
            <span className="mta-ti">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
            </span>
            {"Healthcare "}
          </div>
          <div className="mta-tab" role="tab" aria-selected="false" tabIndex={-1} data-k="property">
            <span className="mta-ti">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="2" width="16" height="20" rx="2" />
                <path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M8 10h.01M16 10h.01M12 10h.01M8 14h.01M16 14h.01M12 14h.01" />
              </svg>
            </span>
            {"Property management "}
          </div>
          <div className="mta-tab" role="tab" aria-selected="false" tabIndex={-1} data-k="home">
            <span className="mta-ti">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 10.5 12 3l9 7.5" />
                <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
                <path d="M10 21v-6h4v6" />
              </svg>
            </span>
            {"Home services "}
          </div>
          <div className="mta-tab" role="tab" aria-selected="false" tabIndex={-1} data-k="retail">
            <span className="mta-ti">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                <path d="M3 6h18M16 10a4 4 0 0 1-8 0" />
              </svg>
            </span>
            {"Retail & ecommerce "}
          </div>
        </div>
        <div className="mta-grid" id="mtaGrid" role="tabpanel" />
        <div className="mta-stack">
          <span className="mta-stack-label">
            Plugs into the stack you already pay for
          </span>
          <div className="mta-marquee">
            <ul className="mta-track" id="mtaTrack" />
          </div>
        </div>
      </div>
      <InlineScript code={AGENTS_SCRIPT} />
    </div>
  </section>
  );
}

