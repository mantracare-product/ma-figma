import InlineScript from './InlineScript';
import { INDUSTRY_CARDS_SCRIPT } from './scripts';

/** Industries section: four photo cards with AI roles. Photos live in /public/images/home. */
export default function IndustryCards() {
  return (
  <section className="ind-sec">
    <span className="ind-deco ind-deco-a" aria-hidden="true" />
    <span className="ind-deco ind-deco-b" aria-hidden="true" />
    <span className="ind-deco ind-deco-c" aria-hidden="true" />
    <div className="wrap">
      <div className="ind-head">
        <div>
          <p className="eyebrow">
            Industries
          </p>
          <h2 className="ind-h2">
            {"One platform. Full stack. "}
            <em>
              All-in-one solutions for your industry.
            </em>
          </h2>
        </div>
        <p className="ind-intro">
          Each team of agents is trained on the language, workflows and software of your industry â€” not a generic chatbot with your logo on it.
        </p>
      </div>
      <div className="ic-wrap">
        <article className="ic-card" style={{ '--i': 0 } as React.CSSProperties}>
          <span className="ic-spot" aria-hidden="true" />
          <div className="ic-media">
            <div className="ic-media-img">
              <img src="/images/home/industry-healthcare.jpg" alt="Clinician talking with a patient at a bright clinic desk" loading="lazy" decoding="async" width="1000" height="625" />
            </div>
            <span className="ic-num" aria-hidden="true">
              01
            </span>
            <span className="ic-ico" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
            </span>
          </div>
          <div className="ic-body">
            <h3 className="ic-title">
              Healthcare
            </h3>
            <p className="ic-desc">
              The full stack for clinics and hospitals, from the first call to the clean claim.
            </p>
            <p className="ic-roles-label">
              {"AI roles "}
              <span className="ic-count">
                5
              </span>
            </p>
            <ul className="ic-tags">
              <li>
                Receptionist
              </li>
              <li>
                Scribe
              </li>
              <li>
                Nurse & CRM
              </li>
              <li>
                Medical coder
              </li>
              <li>
                RCM
              </li>
            </ul>
            <a className="ic-link" href="/healthcare/">
              <span className="ic-link-text">
                Explore healthcare
              </span>
              <span className="ic-arrow" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </a>
          </div>
        </article>
        <article className="ic-card" style={{ '--i': 1 } as React.CSSProperties}>
          <span className="ic-spot" aria-hidden="true" />
          <div className="ic-media">
            <div className="ic-media-img">
              <img src="/images/home/industry-property.jpg" alt="Modern apartment building with landscaped entrance" loading="lazy" decoding="async" width="1000" height="625" />
            </div>
            <span className="ic-num" aria-hidden="true">
              02
            </span>
            <span className="ic-ico" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="2" width="16" height="20" rx="2" />
                <path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M8 10h.01M16 10h.01M12 10h.01M8 14h.01M16 14h.01M12 14h.01" />
              </svg>
            </span>
          </div>
          <div className="ic-body">
            <h3 className="ic-title">
              Property management
            </h3>
            <p className="ic-desc">
              Leasing, resident requests and rent, handled around the clock.
            </p>
            <p className="ic-roles-label">
              {"AI roles "}
              <span className="ic-count">
                4
              </span>
            </p>
            <ul className="ic-tags">
              <li>
                Leasing agent
              </li>
              <li>
                Maintenance
              </li>
              <li>
                Collections
              </li>
              <li>
                Renewals & CRM
              </li>
            </ul>
            <a className="ic-link" href="/property-management/">
              <span className="ic-link-text">
                Explore property
              </span>
              <span className="ic-arrow" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </a>
          </div>
        </article>
        <article className="ic-card" style={{ '--i': 2 } as React.CSSProperties}>
          <span className="ic-spot" aria-hidden="true" />
          <div className="ic-media">
            <div className="ic-media-img">
              <img src="/images/home/industry-home-services.jpg" alt="Electrician working on a home switchboard" loading="lazy" decoding="async" width="1000" height="625" />
            </div>
            <span className="ic-num" aria-hidden="true">
              03
            </span>
            <span className="ic-ico" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 10.5 12 3l9 7.5" />
                <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
                <path d="M10 21v-6h4v6" />
              </svg>
            </span>
          </div>
          <div className="ic-body">
            <h3 className="ic-title">
              Home services
            </h3>
            <p className="ic-desc">
              From first call to final invoice for HVAC, plumbing, electrical and more.
            </p>
            <p className="ic-roles-label">
              {"AI roles "}
              <span className="ic-count">
                4
              </span>
            </p>
            <ul className="ic-tags">
              <li>
                CSR
              </li>
              <li>
                Dispatcher
              </li>
              <li>
                Estimates
              </li>
              <li>
                Invoicing & CRM
              </li>
            </ul>
            <a className="ic-link" href="/home-services/">
              <span className="ic-link-text">
                Explore home services
              </span>
              <span className="ic-arrow" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </a>
          </div>
        </article>
        <article className="ic-card" style={{ '--i': 3 } as React.CSSProperties}>
          <span className="ic-spot" aria-hidden="true" />
          <div className="ic-media">
            <div className="ic-media-img">
              <img src="/images/home/industry-retail.jpg" alt="Shoppers browsing in a modern retail store" loading="lazy" decoding="async" width="1000" height="571" />
            </div>
            <span className="ic-num" aria-hidden="true">
              04
            </span>
            <span className="ic-ico" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                <path d="M3 6h18M16 10a4 4 0 0 1-8 0" />
              </svg>
            </span>
          </div>
          <div className="ic-body">
            <h3 className="ic-title">
              Retail & ecommerce
            </h3>
            <p className="ic-desc">
              Order questions, returns and buying help answered instantly, online and in store.
            </p>
            <p className="ic-roles-label">
              {"AI roles "}
              <span className="ic-count">
                4
              </span>
            </p>
            <ul className="ic-tags">
              <li>
                Support
              </li>
              <li>
                Returns
              </li>
              <li>
                Shopping assistant
              </li>
              <li>
                Win-back & CRM
              </li>
            </ul>
            <a className="ic-link" href="/retail-ecommerce/">
              <span className="ic-link-text">
                Explore retail
              </span>
              <span className="ic-arrow" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </a>
          </div>
        </article>
      </div>
      <InlineScript code={INDUSTRY_CARDS_SCRIPT} />
    </div>
  </section>
  );
}

