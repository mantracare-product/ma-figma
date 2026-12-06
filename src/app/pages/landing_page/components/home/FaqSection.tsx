import InlineScript from './InlineScript';
import { FAQ_SCRIPT } from './scripts';

/** Homepage FAQs. Also used for the FAQPage JSON-LD in Home.tsx, so the two always match. */
export const FAQS = [
  { q: 'Will my customers know they are talking to AI?', a: 'You decide how the agent introduces itself. Most businesses have it say it is an AI assistant, and callers can ask for a person at any point.' },
  { q: 'How long does setup take?', a: 'Most teams go live in about two weeks: connect your calendar or practice software, agree the rules and scripts, run test calls with your staff, then a supervised pilot.' },
  { q: 'Can I keep my existing phone number?', a: 'Yes. Calls forward to MantraAssist from the number your customers already know.' },
  { q: 'What happens when the AI does not know an answer?', a: 'It says so, takes the details and hands the conversation to the right person with a written summary, instead of guessing.' },
  { q: 'Can I start with just one agent?', a: 'Yes. Most teams start with the front desk or after-hours calls, then add scheduling, follow-ups or industry-specific agents.' },
];

/** FAQ accordion. The script turns each item into an accessible button + answer region and runs the autoplay. */
export default function FaqSection({
  faqs = FAQS,
  kicker = 'FAQ',
  heading = 'Choosing an AI team shouldnâ€™t be a leap of faith. *Start with these questions.*',
}: { faqs?: { q: string; a: string }[]; kicker?: string; heading?: string }) {
  const parts = heading.split(/\*(.+?)\*/g);
  return (
    <section className="faq-sec">
      <span className="faq-c faq-c1" aria-hidden="true" />
      <span className="faq-c faq-c2" aria-hidden="true" />
      <span className="faq-c faq-c3" aria-hidden="true" />
      <span className="faq-c faq-c4" aria-hidden="true" />
      <div className="wrap">
        <div className="faq-inner">
          <p className="eyebrow">{kicker}</p>
          <h2 className="faq-h2">{parts.map((t, i) => (i % 2 ? <em key={i}>{t}</em> : t))}</h2>
          <div className="rc-faq">
            <div className="rc-faq__grid">
              <div>
                <div className="rc-faq__list">
                  {faqs.map((f, i) => (
                    <div key={f.q} className="rc-faq__item" data-open={i === 0 ? '' : undefined}>
                      <h3 className="rc-faq__qtext">{f.q}</h3>
                      <div className="rc-faq__answer"><p>{f.a}</p></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        <InlineScript code={FAQ_SCRIPT} />
      </div>
    </section>
  );
}

