import { DEMO_FORM } from '../../lib/site';
import InlineScript from './InlineScript';
import { CALL_DEMO_SCRIPT } from './scripts';

/** Banner: headline, industry shortcuts, CTAs, trust row, and the animated AI receptionist call demo. */
export default function HeroBanner() {
  return (
  <section className="hero hero-home">
    <div className="wrap hero-inner">
      <div className="hero-copy hb">
        <p className="hb-eyebrow">
          AI employees for every front office
        </p>
        <h1 className="hb-title">
          Run your business,
          <br />
          <em>
            powered by AI.
          </em>
        </h1>
        <p className="hb-lead">
          MantraAssist gives clinics, property managers, home service companies and retailers a team of AI employees that work 24/7 â€” on your phone lines, chat, text and email, inside the software you already use.
        </p>
        <div className="hb-built">
          <p className="hb-built-l">
            Built for
          </p>
          <div className="hb-inds">
            <a className="hb-ind" href="/healthcare/">
              <span className="hb-ic">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M19.5 12.6 12 20l-7.5-7.4A5 5 0 1 1 12 6a5 5 0 1 1 7.5 6.6z" />
                  <path d="M3.5 12h4l2-3 3 6 2-3h6" />
                </svg>
              </span>
              Healthcare
            </a>
            <a className="hb-ind" href="/property-management/">
              <span className="hb-ic">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="5" y="3" width="14" height="18" rx="2" />
                  <path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M10 21v-3h4v3" />
                </svg>
              </span>
              Property management
            </a>
            <a className="hb-ind" href="/home-services/">
              <span className="hb-ic">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z" />
                </svg>
              </span>
              Home services
            </a>
            <a className="hb-ind" href="/retail-ecommerce/">
              <span className="hb-ic">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 7h12l-1 13H7L6 7z" />
                  <path d="M9 10V6a3 3 0 0 1 6 0v4" />
                </svg>
              </span>
              Retail & ecommerce
            </a>
          </div>
        </div>
        <div className="hb-ctas">
          <a className="hb-btn" {...DEMO_FORM}>
            {"Start Free Trial "}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </a>
          <a className="hb-ghost" href="/platform/">
            Meet the agents
          </a>
        </div>
        <ul className="hb-trust">
          <li>
            <span className="hb-chk">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            <span>
              {"Live in "}
              <b>
                2 weeks
              </b>
            </span>
          </li>
          <li>
            <span className="hb-chk">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            <span>
              {"Keeps your "}
              <b>
                phone number
              </b>
            </span>
          </li>
          <li>
            <span className="hb-chk">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            <a className="hb-badge" href="/security/">
              HIPAA-aligned
            </a>
            <a className="hb-badge" href="/security/">
              SOC 2
            </a>
          </li>
        </ul>
      </div>
      <div className="hero-demo">
        <div className="acd" id="acdRoot">
          <div className="hd-float" aria-hidden="true">
            <span className="hd-float-ics">
              <i>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 4h3l1.5 4-2 1.2a10 10 0 0 0 5.3 5.3L14 12.5l4 1.5v3a1.5 1.5 0 0 1-1.6 1.5A14 14 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4Z" />
                </svg>
              </i>
              <i>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3.5 20.5l1.3-4A8.5 8.5 0 1 1 8 19.3z" />
                </svg>
              </i>
              <i>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </i>
              <i>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="M3 7l9 6 9-6" />
                </svg>
              </i>
            </span>
            <span className="hd-float-t">
              <b>
                Same agent, every channel
              </b>
              <span>
                Phone Â· WhatsApp Â· SMS Â· Email
              </span>
            </span>
          </div>
          <div className="acd-card">
            <div className="acd-head">
              <span className="acd-av">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="9" y="2" width="6" height="12" rx="3" />
                  <path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4" />
                </svg>
              </span>
              <div className="acd-id">
                <b>
                  AI Receptionist
                </b>
                <span>
                  Inbound call Â· Front desk line
                </span>
              </div>
              <span className="acd-wave" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
                <i />
              </span>
              <span className="acd-status" id="acdStatus">
                Ringingâ€¦
              </span>
            </div>
            <div className="acd-prog" aria-hidden="true">
              <i id="acdProg" />
            </div>
            <div className="acd-chat" id="acdChat" aria-live="polite" />
            <div className="acd-auto">
              <div className="acd-auto-top">
                <p className="acd-auto-h">
                  Done automatically
                </p>
                <span className="acd-count" id="acdCount">
                  0 / 3
                </span>
                <span className="acd-replay" id="acdReplay" role="button" tabIndex={0} hidden>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                    <path d="M3 3v5h5" />
                  </svg>
                  {"Replay "}
                </span>
              </div>
              <ul className="acd-tasks" id="acdTasks">
                <li>
                  <div className="acd-ti">
                    <i>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="4" width="18" height="18" rx="2" />
                        <path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4" />
                      </svg>
                    </i>
                    <b>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    </b>
                  </div>
                  {" Rescheduled in EHR "}
                </li>
                <li>
                  <div className="acd-ti">
                    <i>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />
                      </svg>
                    </i>
                    <b>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    </b>
                  </div>
                  {" Freed slot offered "}
                </li>
                <li>
                  <div className="acd-ti">
                    <i>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                      </svg>
                    </i>
                    <b>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    </b>
                  </div>
                  {" SMS confirmation sent "}
                </li>
              </ul>
            </div>
          </div>
        </div>
        <InlineScript code={CALL_DEMO_SCRIPT} />
      </div>
    </div>
  </section>
  );
}

