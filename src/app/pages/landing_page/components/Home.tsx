import { SITE } from '../lib/site';
import HeroBanner from './home/HeroBanner';
import TrustBand from './home/TrustBand';
import IndustryCards from './home/IndustryCards';
import MeetTheAgents from './home/MeetTheAgents';
import StatsSection from './home/StatsSection';
import CustomerStory from './home/CustomerStory';
import HowItWorks from './home/HowItWorks';
import FaqSection, { FAQS } from './home/FaqSection';
import ClosingCta from './home/ClosingCta';

/** Homepage. Each section lives in components/home; styles are in styles/redesign.css. */
export default function Home() {
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': SITE.url + '/#org', name: SITE.name, url: SITE.url },
      { '@type': 'WebSite', '@id': SITE.url + '/#site', url: SITE.url, name: SITE.name, publisher: { '@id': SITE.url + '/#org' } },
      { '@type': 'FAQPage', mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    ],
  };
  return (
    <main id="main">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <HeroBanner />
      <TrustBand />
      <IndustryCards />
      <MeetTheAgents />
      <StatsSection />
      <CustomerStory />
      <HowItWorks art="neutral" />
      <FaqSection />
      <ClosingCta />
    </main>
  );
}

