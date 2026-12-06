import InlineScript from './InlineScript';
import { HOW_IT_WORKS_SCRIPT } from './scripts';
import { HIW_ART } from './hiw-art';

export interface HowStep { title: string; text: string }

const DEFAULT_STEPS: HowStep[] = [
  { title: 'We *map* your business', text: 'A short call to learn your workflows, policies, scripts and systems â€” clinic, portfolio, service area or storefront.' },
  { title: 'Agents get *trained*', text: 'We configure your agents on your knowledge and rules, then test them on real scenarios with your team before launch.' },
  { title: 'Live in your *stack*', text: 'Agents go live on your number and tools. Start with one, add more as you see results â€” no rip-and-replace.' },
];

/** `*word*` is set in italic. */
const title = (t: string) => t.split(/\*(.+?)\*/g).map((x, i) => (i % 2 ? <em key={i}>{x}</em> : x));

/** "How it works" (navy band): photo plus a three-step timeline that lights up as you scroll. Pass `steps` to change the copy. */
export default function HowItWorks({ steps = DEFAULT_STEPS, art }: { steps?: HowStep[]; art?: 'neutral' | 'retail' | 'property' | 'home' }) {
  const a = art ? HIW_ART[art] : null;
  return (
  <section className="hiw-sec">
    <span className="hiw-blob" aria-hidden="true" />
    <div className="wrap hiw-grid">
      <div className="hiw-left">
        <p className="eyebrow">
          How it works
        </p>
        <h2 className="hiw-h2">
          {"Two weeks from "}
          <em>
            first call to live agent.
          </em>
        </h2>
        <figure className="hiw-photo">
          {a ? (
            <div dangerouslySetInnerHTML={{ __html: a.svg }} />
          ) : (
            <img src="/images/home/how-it-works-clinic.jpg" alt="A doctor listening to a patient in a bright consultation room" loading="lazy" decoding="async" width="1000" height="750" />
          )}
          <figcaption className="hiw-toast">
            <span className="hiw-toast-ic">
              {a ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: a.icon }} />
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4" />
                </svg>
              )}
            </span>
            <span>
              <b>{a ? a.title : 'Reminder sent'}</b>
              <span>{a ? a.sub : 'Patient confirmed for Thursday 10:15'}</span>
            </span>
          </figcaption>
        </figure>
      </div>
      <div className="hiw-right">
        <div className="pst" id="pstRoot">
          <div className="pst-rail" aria-hidden="true">
            <span className="pst-fill" id="pstFill" />
          </div>
          <div className="pst-step">
            <span className="pst-node" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14.1 2.5 9.9 4.6 4.6 2.2A1 1 0 0 0 3 3.1v14.3a1 1 0 0 0 .6.9l5.2 2.6a2 2 0 0 0 1.8 0l4.2-2.1 5.3 2.4a1 1 0 0 0 1.4-.9V6a1 1 0 0 0-.6-.9l-5.2-2.6a2 2 0 0 0-1.8 0Z" />
                <path d="M9 4.5v16M15 2.5v16" />
              </svg>
            </span>
            <div className="pst-card">
              <div className="pst-head">
                <span className="pst-num">
                  01
                </span>
                <span className="pst-step-label">
                  Discover
                </span>
              </div>
              <h3>{title(steps[0].title)}</h3>
              <p>{steps[0].text}</p>
            </div>
          </div>
          <div className="pst-step">
            <span className="pst-node" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 8V4H8" />
                <rect x="4" y="8" width="16" height="12" rx="2" />
                <path d="M2 14h2M20 14h2M15 13v2M9 13v2" />
              </svg>
            </span>
            <div className="pst-card">
              <div className="pst-head">
                <span className="pst-num">
                  02
                </span>
                <span className="pst-step-label">
                  Train
                </span>
              </div>
              <h3>{title(steps[1].title)}</h3>
              <p>{steps[1].text}</p>
            </div>
          </div>
          <div className="pst-step">
            <span className="pst-node" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.2 2.2 0 0 0-2.9-.1Z" />
                <path d="m12 15-3-3a22 22 0 0 1 2-3.9A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22.4 22.4 0 0 1-4 2Z" />
                <path d="M9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5" />
              </svg>
            </span>
            <div className="pst-card">
              <div className="pst-head">
                <span className="pst-num">
                  03
                </span>
                <span className="pst-step-label">
                  Launch
                </span>
              </div>
              <h3>{title(steps[2].title)}</h3>
              <p>{steps[2].text}</p>
            </div>
          </div>
        </div>
        <InlineScript code={HOW_IT_WORKS_SCRIPT} />
      </div>
    </div>
  </section>
  );
}

