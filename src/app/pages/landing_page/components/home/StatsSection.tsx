import InlineScript from './InlineScript';
import { STATS_SCRIPT } from './scripts';

/** "Safety by design" stat counters that count up when scrolled into view. */
export default function StatsSection() {
  return (
  <section className="stx-sec">
    <span className="stx-deco stx-deco-a" aria-hidden="true" />
    <span className="stx-deco stx-deco-b" aria-hidden="true" />
    <div className="wrap">
      <p className="eyebrow">
        Safety by design
      </p>
      <h2 className="stx-h2">
        {"Agents already doing "}
        <em>
          the unglamorous work.
        </em>
      </h2>
      <div className="stx" id="stxRoot">
        <div className="stx-card">
          <div className="stx-top">
            <span className="stx-ico">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" />
                <path d="M14.5 2a7.5 7.5 0 0 1 7.5 7.5M14.5 6A3.5 3.5 0 0 1 18 9.5" />
              </svg>
            </span>
            <span className="stx-live">
              Live
            </span>
          </div>
          <p className="stx-num">
            <span className="stx-val" data-to="1284000">
              1,284,000
            </span>
          </p>
          <p className="stx-label">
            Patient calls answered
          </p>
        </div>
        <div className="stx-card">
          <div className="stx-top">
            <span className="stx-ico">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
              </svg>
            </span>
            <span className="stx-live">
              Live
            </span>
          </div>
          <p className="stx-num">
            <span className="stx-val" data-to="9400000">
              9,400,000
            </span>
          </p>
          <p className="stx-label">
            Minutes scribed
          </p>
        </div>
        <div className="stx-card">
          <div className="stx-top">
            <span className="stx-ico">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 2v20l3-2 3 2 3-2 3 2 3-2 3 2V2l-3 2-3-2-3 2-3-2-3 2Z" />
                <path d="M16 8H8M16 12H8M12 16H8" />
              </svg>
            </span>
            <span className="stx-live">
              Live
            </span>
          </div>
          <p className="stx-num">
            <span className="stx-val" data-to="730000">
              730,000
            </span>
          </p>
          <p className="stx-label">
            Claims prepared
          </p>
        </div>
        <div className="stx-card">
          <div className="stx-top">
            <span className="stx-ico">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />
              </svg>
            </span>
            <span className="stx-live">
              Live
            </span>
          </div>
          <p className="stx-num">
            <span className="stx-val" data-to="4200">
              4,200
            </span>
            <span className="stx-suf">
              +
            </span>
          </p>
          <p className="stx-label">
            Clinicians supported
          </p>
        </div>
      </div>
      <InlineScript code={STATS_SCRIPT} />
    </div>
  </section>
  );
}

