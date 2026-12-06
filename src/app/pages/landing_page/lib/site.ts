export const SITE = {
  name: 'MantraAssist',
  url: 'https://mantraassist.com',
  description:
    'AI employees for healthcare practices, property managers, home service businesses and online stores: calls, chat, WhatsApp, scheduling and follow-up, 24/7.',
  demoPath: '/demo/',
  bookingPath: '/book-a-demo/',
  calendlyUrl: import.meta.env.VITE_CALENDLY_URL || 'https://calendly.com/mantraassist/discussion',
  loginUrl: '/login',
};

export const INDUSTRY_LABEL: Record<string, string> = {
  healthcare: 'Healthcare',
  'property-management': 'Property Management',
  'home-services': 'Home Services',
  'retail-ecommerce': 'Retail & Ecommerce',
  all: 'All industries',
};

export const abs = (path: string) => SITE.url + path;

/** Props for hero and in-page "Book a demo" links: jump to the demo form (#book-demo, the closing CTA) instead of leaving the page. */
export const DEMO_FORM = { href: '#book-demo', 'data-scroll-to': 'book-demo' } as const;
