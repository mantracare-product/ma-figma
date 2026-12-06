import nav from '../content/nav.json';
import { SITE } from '../lib/site';

type Item = { label: string; desc?: string; path: string };
type Tab = { key: string; label: string; icon: string; iconPath?: string; title: string; tagline: string; items: Item[]; pop?: { label: string; links: Item[]; more?: { label: string; path: string } } | null; pop2?: { label: string; links: Item[]; more?: { label: string; path: string } } | null; all?: Item | null };
type Menu = { key: string; label: string; seeAll: Item; tabs: Tab[] };
const MENUS = nav as unknown as Menu[];

const ICONS: Record<string, string> = {
  phone: 'M5 4h3l1.5 4-2 1.2a10 10 0 0 0 5.3 5.3L14 12.5l4 1.5v3a1.5 1.5 0 0 1-1.6 1.5A14 14 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4Z',
  chat: 'M4 5h14v9H9l-4 4v-4H4zM8 9h6',
  calendar: 'M4 6h14v13H4zM4 10h14M8 3v4M14 3v4M8 14h2',
  chart: 'M4 18V4M4 18h14M8 15v-4M12 15V8M16 15v-6',
  loop: 'M4 11a7 7 0 0 1 12.2-4.7L18 8M18 11a7 7 0 0 1-12.2 4.7L4 14M18 4v4h-4M4 18v-4h4',
  cross: 'M9 4h4v5h5v4h-5v5H9v-5H4V9h5z',
  building: 'M5 19V4h8v15M13 9h4v10M3 19h16M8 7h2M8 10h2M8 13h2',
  house: 'M3 10l8-6 8 6M5 9v10h12V9M9 19v-5h4v5',
  bag: 'M5 7h12l-1 12H6L5 7zM8 7a3 3 0 0 1 6 0',
  handshake: 'M2 10l4-4 3 1.5L12 6l3 1 5 4-6.5 6.5L11 15l-2.5 2.5L2 10zM9 7.5l-2 2.5 1.5 1.5L12 9',
  plug: 'M8 3v4M14 3v4M6 7h10v3a5 5 0 0 1-10 0V7zM11 15v4',
  book: 'M4 5a2 2 0 0 1 2-2h11v15H6a2 2 0 0 0-2 2V5zM17 18v2H6',
  calc: 'M5 3h12v16H5zM8 6h6M8 10h1M11 10h1M8 13h1M11 13h1M8 16h1M11 16h1M14 13v3',
  scale: 'M11 4v15M6 19h10M4 8h14M6 8l-3 6h6zM16 8l-3 6h6z',
  info: 'M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM11 10v5M11 7v.5',
  mic: 'M8.5 3h5a1 1 0 0 1 1 1v6a3.5 3.5 0 0 1-7 0V4a1 1 0 0 1 1-1zM4.5 10a6.5 6.5 0 0 0 13 0M11 16.5V20M8 20h6',
  globe: 'M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM3 11h16M11 3c2.5 2.3 3.5 5 3.5 8s-1 5.7-3.5 8c-2.5-2.3-3.5-5-3.5-8s1-5.7 3.5-8z',
  mail: 'M3 5h16v12H3zM3 6l8 6 8-6',
  users: 'M8 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.5 18a5.5 5.5 0 0 1 11 0M14.5 4.5a3 3 0 0 1 0 5.5M16 12.5a5.5 5.5 0 0 1 3.5 5.5',
  doc: 'M6 3h7l4 4v12H6zM13 3v4h4M9 11h5M9 14h5',
  coin: 'M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM13.5 8.5c-.5-.7-1.4-1-2.5-1-1.4 0-2.5.7-2.5 1.8 0 2.4 5 1.2 5 3.6 0 1.1-1.1 1.8-2.5 1.8-1.1 0-2-.4-2.6-1.1M11 6v1.5M11 14.5V16',
  bell: 'M5 15V10a6 6 0 0 1 12 0v5l1.5 2h-15zM9 19a2 2 0 0 0 4 0',
  wrench: 'M14.5 4a4 4 0 0 0-3.8 5.3L4 16l2 2 6.7-6.7A4 4 0 0 0 18 7.5L15.5 10 13 9l-.5-2.5z',
  star: 'M11 3l2.4 5 5.6.8-4 3.9.9 5.5L11 15.5 6.1 18.2l.9-5.5-4-3.9L8.6 8z',
  shield: 'M11 3l7 2.5v5.5c0 4-3 7-7 8-4-1-7-4-7-8V5.5zM8 11l2.2 2.2L14.5 9',
  search: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM19 19l-4-4',
  sparkle: 'M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8zM17.5 15l.6 1.9 1.9.6-1.9.6-.6 1.9-.6-1.9-1.9-.6 1.9-.6z',
  code: 'M8 7l-4 4 4 4M14 7l4 4-4 4M12.5 4l-3 14',
  tag: 'M3 11.5V4h7.5l8 8-7.5 7.5zM7 7.5h.01',
  bolt: 'M12 3L5 12h5l-1 7 7-9h-5z',
  play: 'M5 4l12 7-12 7z',
  headset: 'M4 12a7 7 0 0 1 14 0v4a2 2 0 0 1-2 2h-1.5v-5H18M4 12v2.5M4 13h1.5v5H4M15 18.5c0 1-1.5 1.5-3 1.5',
  send: 'M18.5 3.5L3 9.5l6 2.5 2.5 6zM9 12l5.5-5.5',
};

const RULES: [RegExp, string][] = [
  [/voice ?bot|voicebot|talk to|speech/, 'mic'], [/multilingual|language|translat|hindi|arabic/, 'globe'],
  [/email|inbox|newsletter/, 'mail'], [/sms|text|chat|whatsapp|messag|social|dm\b|instagram|facebook|conversation/, 'chat'],
  [/receptionist|answering|csr|hotline/, 'headset'], [/outbound|reach|broadcast/, 'send'],
  [/phone|call|voice|emergency/, 'phone'],
  [/schedul|appointment|tour|booking|calendar|board fill|no-show|reminder/, 'calendar'],
  [/crm|contact|customer|patient|lead|resident|member|guest/, 'users'],
  [/insight|analytic|report|dashboard|metric|benchmark|data|performance/, 'chart'],
  [/coach|qa\b|quality|review|rating|testimonial|score/, 'star'],
  [/billing|payment|rent|collection|invoice|claim|rcm|revenue|pricing|cost|price|roi|coin|deposit|refund/, 'coin'],
  [/maintenance|dispatch|repair|work order|plumb|hvac|electric|pest|roof|service/, 'wrench'],
  [/lease|leasing|property|home|housing|hoa|renewal|multifamily|student/, 'house'],
  [/security|privacy|hipaa|complian|trust|safety|consent|terms|gdpr|soc/, 'shield'],
  [/integrat|api|webhook|zapier|connect|epic|cerner|salesforce|hubspot|yardi|shopify|servicetitan|plug/, 'plug'],
  [/automat|workflow|follow|nurtur|campaign|sequence|loop|renew|recover|cart|return|cod|ndr|order|wismo/, 'loop'],
  [/doc|note|scribe|template|form|generator|letter|script|checklist|coding|ehr|emr/, 'doc'],
  [/blog|guide|learn|resource|case stud|webinar|ebook|academy|help|docs/, 'book'],
  [/calculator|estimat/, 'calc'], [/compare|vs\b|alternative/, 'scale'],
  [/partner|reseller|referral|affiliate|agency|agent program/, 'handshake'],
  [/about|career|company|team|press|contact us|location/, 'building'],
  [/shop|store|retail|ecommerce|cart/, 'bag'], [/clinic|health|medical|dental|therapy|nurse|care/, 'cross'],
  [/search|find|discover/, 'search'], [/code|developer|sdk/, 'code'], [/pricing|plan/, 'tag'], [/demo|watch|video|try/, 'play'],
];
export function itemIcon(label: string, path: string): string {
  const k = (label + ' ' + path).toLowerCase();
  for (const [re, n] of RULES) if (re.test(k)) return n;
  return 'sparkle';
}

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true">
      <path d={ICONS[name] || ICONS.info} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo() {
  return (
    <a href="/mantra_assist" className="logo" aria-label="MantraAssist home">
      <img src="/images/logo.svg" alt="MantraAssist" width="225" height="36" />
    </a>
  );
}

function TabsPanel({ m }: { m: Menu }) {
  return (
    <div className="mega-tabs">
      <div className="mega-side" role="tablist" aria-label={m.label}>
        {m.tabs.map((t, i) => (
          <button key={t.key} type="button" role="tab" className="mega-tab" data-tab={`${m.key}:${t.key}`} aria-selected={i === 0} aria-controls={`tp-${m.key}-${t.key}`}>
            <span className="tile"><Icon name={t.icon} size={18} /></span>
            <span className="grow">{t.label}</span>
            <span aria-hidden="true">â€º</span>
          </button>
        ))}
        <a className="see-all" href={m.seeAll.path}>{m.seeAll.label} â€º</a>
      </div>
      <div className="mega-body">
        {m.tabs.map((t, i) => (
          <div key={t.key} id={`tp-${m.key}-${t.key}`} role="tabpanel" className="mega-panel" data-panel={`${m.key}:${t.key}`} hidden={i !== 0}>
            <div className="mega-head">
              <span className="tile tile-lg"><Icon name={t.icon} /></span>
              <div className="mega-hd-txt">
                <p className="mega-title">{t.title}</p>
                <p className="mega-tagline">{t.tagline}</p>
              </div>
              {t.all ? <a className="mega-all mega-head-all" href={t.all.path}>{t.all.label} â†’</a> : null}
            </div>
            <ul className="mega-grid">
              {t.items.map((it) => (
                <li key={it.path + it.label}>
                  <a href={it.path} className="mi">
                    <span className="mi-tile"><Icon name={itemIcon(it.label, it.path)} size={20} /></span>
                    <span className="mi-txt">
                      <span className="mega-item">{it.label}</span>
                      {it.desc ? <span className="mega-desc">{it.desc}</span> : null}
                    </span>
                    <span className="mi-go" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 14 14"><path d="M2.5 7h9M8 3.5 11.5 7 8 10.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
                  </a>
                </li>
              ))}
            </ul>
            {t.pop ? (
              <div className="mega-foot">
                {[t.pop, t.pop2].filter(Boolean).map((row) => (
                  <div className="mega-row" key={row!.label}>
                    <span className="label">{row!.label}</span>
                    {row!.links.map((l) => (
                      <a key={l.path} className="chip" href={l.path}>{l.label}</a>
                    ))}
                    {row!.more ? <a className="mega-more" href={row!.more.path}>{row!.more.label} <span aria-hidden="true">â†’</span></a> : null}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Header() {
  return (
    <header className="site-header" data-menu-root>
      <div className="wrap header-bar">
        <Logo />
        <nav aria-label="Main" className="main-nav">
          {MENUS.map((m) => (
            <button key={m.key} type="button" className="nav-btn" data-menu={m.key} aria-expanded="false" aria-controls={`menu-${m.key}`}>
              {m.label} <span className="chev" aria-hidden="true">â–¾</span>
            </button>
          ))}
          <a className="nav-link" href="/pricing/">Pricing</a>
        </nav>
        <div className="header-actions">
          <a className="nav-link hide-sm" href="/try-our-ai/">Talk to our AI</a>
          <a className="nav-link hide-sm" href={SITE.loginUrl}>Log in</a>
          <a className="btn" href="#book-demo" data-scroll-to="book-demo">Start Free Trial</a>
          <button type="button" className="burger" aria-label="Open menu" aria-expanded="false" data-burger>
            <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M3 6h16M3 11h16M3 16h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </button>
        </div>
      </div>
      {MENUS.map((m) => (
        <div key={m.key} id={`menu-${m.key}`} className="mega" data-mega={m.key} hidden>
          <div className="wrap"><TabsPanel m={m} /></div>
        </div>
      ))}
      <div className="mobile-menu" data-mobile hidden>
        {MENUS.map((m) => (
          <details key={m.key} className="m-group">
            <summary>{m.label}</summary>
            {m.tabs.map((t) => (
              <details key={t.key} className="m-sub">
                <summary>{t.label}</summary>
                <ul>
                  {t.items.map((it) => (
                    <li key={it.path + it.label}><a href={it.path}>{it.label}</a></li>
                  ))}
                  {t.all ? <li><a className="mega-all" href={t.all.path}>{t.all.label} â†’</a></li> : null}
                </ul>
              </details>
            ))}
            <a className="mega-all m-all" href={m.seeAll.path}>{m.seeAll.label} â†’</a>
          </details>
        ))}
        <a className="m-link" href="/pricing/">Pricing</a>
        <div className="m-actions">
          <a className="btn" href="#book-demo" data-scroll-to="book-demo">Start Free Trial</a>
          <a className="ghost" href={SITE.loginUrl}>Log in</a>
        </div>
      </div>
    </header>
  );
}

/**
 * Progressive enhancement for the menus: all links are in the HTML for crawlers; this only toggles visibility.
 * - Hovering opens a menu on desktop; a click right after that hover keeps it open (it used to close it again).
 * - Clicking outside the header closes any open menu.
 * - The header turns frosted once the page is scrolled, so it stays readable over dark sections.
 */
export const MENU_SCRIPT = `(()=>{const r=document.querySelector('[data-menu-root]');if(!r)return;
const btns=[...r.querySelectorAll('[data-menu]')],megas=[...r.querySelectorAll('[data-mega]')];
let t=null;const close=()=>{btns.forEach(b=>b.setAttribute('aria-expanded','false'));megas.forEach(m=>m.hidden=true)};
const open=k=>{btns.forEach(b=>b.setAttribute('aria-expanded',String(b.dataset.menu===k)));megas.forEach(m=>m.hidden=m.dataset.mega!==k)};
btns.forEach(b=>{b.addEventListener('click',()=>{if(b.getAttribute('aria-expanded')==='true'){if(Date.now()-(b._hov||0)>600)close()}else open(b.dataset.menu)});
b.addEventListener('mouseenter',()=>{if(matchMedia('(hover:hover) and (min-width:1100px)').matches){clearTimeout(t);if(b.getAttribute('aria-expanded')!=='true'){open(b.dataset.menu);b._hov=Date.now()}}})});
r.addEventListener('mouseleave',()=>{t=setTimeout(close,180)});r.addEventListener('mouseenter',()=>clearTimeout(t));
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
document.addEventListener('click',e=>{if(!r.contains(e.target))close()});
r.querySelectorAll('[data-tab]').forEach(tb=>{const act=()=>{const[m]=tb.dataset.tab.split(':');
r.querySelectorAll('[data-tab^="'+m+':"]').forEach(x=>x.setAttribute('aria-selected',String(x===tb)));
r.querySelectorAll('[data-panel^="'+m+':"]').forEach(p=>p.hidden=p.dataset.panel!==tb.dataset.tab)};
tb.addEventListener('click',act);tb.addEventListener('mouseenter',act);tb.addEventListener('focus',act)});
const bg=r.querySelector('[data-burger]'),mm=r.querySelector('[data-mobile]');
if(bg&&mm)bg.addEventListener('click',()=>{const o=mm.hidden;mm.hidden=!o;bg.setAttribute('aria-expanded',String(o));bg.setAttribute('aria-label',o?'Close menu':'Open menu')});
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('[data-scroll-to]');if(!a)return;const t=document.getElementById(a.getAttribute('data-scroll-to'));if(!t)return;e.preventDefault();t.scrollIntoView({behavior:'smooth',block:'start'})});
const scr=()=>r.classList.toggle('is-scrolled',scrollY>8);addEventListener('scroll',scr,{passive:true});scr();})();`;

