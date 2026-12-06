import InlineScript from './InlineScript';
import { STORY_SCRIPT } from './scripts';

/** Customer story quote with three result counters. */
export default function CustomerStory() {
  return (
  <section className="csq-sec">
    <div className="wrap">
      <div className="csq">
        <div className="csq-card">
          <span className="csq-mark" aria-hidden="true">
            â€
          </span>
          <div className="csq-top">
            <span className="csq-tag">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
              {" Customer story "}
            </span>
            <span className="csq-meta">
              Orthopedics Â· 6 providers
            </span>
          </div>
          <blockquote className="csq-quote">
            {" A six-provider orthopedic group moved reminders, recalls and post-op check-ins to MantraAssist â€” and their front desk "}
            <em>
              finally got to focus on the patients in front of them.
            </em>
          </blockquote>
          <div className="csq-stats" id="csqStats">
            <div className="csq-stat">
              <span className="csq-ico">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 6v6l4 2" />
                </svg>
              </span>
              <div>
                <p className="csq-num">
                  <span className="csq-val" data-to="2.8" data-dec="1">
                    2.8
                  </span>
                  <span className="csq-unit">
                    hrs
                  </span>
                </p>
                <p className="csq-label">
                  given back to each provider every day
                </p>
              </div>
            </div>
            <div className="csq-stat">
              <span className="csq-ico">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" />
                </svg>
              </span>
              <div>
                <p className="csq-num">
                  <span className="csq-val" data-to="3.4" data-dec="1">
                    3.4
                  </span>
                  <span className="csq-unit">
                    x
                  </span>
                </p>
                <p className="csq-label">
                  more recall calls completed per week
                </p>
              </div>
            </div>
            <div className="csq-stat">
              <span className="csq-ico">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 17l6-6 4 4 8-8" />
                  <path d="M14 7h7v7" />
                </svg>
              </span>
              <div>
                <p className="csq-num">
                  <span className="csq-pre">
                    $
                  </span>
                  <span className="csq-val" data-to="18" data-dec="0">
                    18
                  </span>
                  <span className="csq-unit">
                    k
                  </span>
                </p>
                <p className="csq-label">
                  {"monthly revenue recovered "}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
      <InlineScript code={STORY_SCRIPT} />
    </div>
  </section>
  );
}

