const COLS: { title: string; links: [string, string][] }[] = [
  { title: 'Platform', links: [['AI Phone Receptionist', '/platform/ai-phone-receptionist/'], ['AI WhatsApp Agent', '/platform/ai-whatsapp-agent/'], ['AI Web Chatbot', '/platform/ai-web-chatbot/'], ['AI CRM', '/platform/ai-crm/'], ['Integrations', '/integrations/']] },
  { title: 'Industries', links: [['Healthcare', '/healthcare/'], ['Property Management', '/property-management/'], ['Home Services', '/home-services/'], ['Retail & Ecommerce', '/retail-ecommerce/']] },
  { title: 'Resources', links: [['Blog', '/blog/'], ['Free tools', '/tools/'], ['Compare', '/compare/'], ['Partners', '/partners/'], ['Help center', '/help/']] },
  { title: 'Company', links: [['About us', '/about-us/'], ['Customers', '/customers/'], ['Security', '/security/'], ['Careers', '/careers/'], ['Contact', '/contact-us/']] },
];

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="foot-grid">
          <div className="foot-brand">
            <p className="foot-logo"><img src="/images/logo-white.svg" alt="MantraAssist" width="225" height="36" /></p>
            <p>AI employees for healthcare practices, property managers, home service businesses and online stores.</p>
          </div>
          {COLS.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <p className="foot-title">{c.title}</p>
              <ul>
                {c.links.map(([l, h]) => (
                  <li key={h}><a href={h}>{l}</a></li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="foot-bottom">
          <span>© {new Date().getFullYear()} MantraAssist. All rights reserved.</span>
          <span className="foot-legal">
            <a href="/privacy-policy/">Privacy Policy</a>
            <a href="/terms/">Terms of Use</a>
            <a href="/refund-policy/">Refund Policy</a>
          </span>
        </div>
      </div>
    </footer>
  );
}
