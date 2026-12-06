import { SITE } from '../../lib/site';
import DemoForm from './DemoForm';

/** Closing call to action with the "Book your live demo" form. */
export default function ClosingCta({ heading, em, desc, scheduleHref }: { heading?: string; em?: string; desc?: string; scheduleHref?: string } = {}) {
  return (
  <section className="cta2-sec" id="book-demo">
    <span className="cta2-c cta2-c1" aria-hidden="true" />
    <span className="cta2-c cta2-c2" aria-hidden="true" />
    <span className="cta2-c cta2-c3" aria-hidden="true" />
    <div className="wrap">
      <div className="cta2-card">
        <span className="cta2-blob" aria-hidden="true" />
        <span className="cta2-blob2" aria-hidden="true" />
        <div className="cta2-left">
          <p className="eyebrow">
            Take the first step
          </p>
          <h2 className="cta2-h2">
            {heading ?? "Hear MantraAssist answer a call "}
            <em>
              {em ?? 'from your own line.'}
            </em>
          </h2>
          <p className="cta2-desc">
            {desc ?? 'A 30-minute live session. We’ll set up an agent on your real workflows and let you call it yourself — whatever business you run.'}
          </p>
          <ul className="cta2-list">
            <li>
              <a href={scheduleHref ?? SITE.demoPath}>
                <span className="cta2-ic">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                </span>
                <span>
                  <b>
                    Start Free Trial
                  </b>
                  <span>
                    A live, customized walkthrough for your team.
                  </span>
                </span>
              </a>
            </li>
            <li>
              <a href="mailto:contact@mantraassist.com">
                <span className="cta2-ic">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <path d="m22 7-10 6L2 7" />
                  </svg>
                </span>
                <span>
                  <b>
                    Email Us
                  </b>
                  <span>
                    contact@mantraassist.com
                  </span>
                </span>
              </a>
            </li>
          </ul>
        </div>
        <div className="cta2-right">
          <DemoForm />
        </div>
      </div>
    </div>
  </section>
  );
}

