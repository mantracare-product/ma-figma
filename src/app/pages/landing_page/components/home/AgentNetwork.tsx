import InlineScript from './InlineScript';
import { NETWORK_SCRIPT, NETWORK_SCRIPT_HS, NETWORK_SCRIPT_PM, NETWORK_SCRIPT_RT, NETWORK_SCRIPT_TH } from './scripts';

const PM_PILLS: Record<string, string> = {
  interpreter: 'AI Renewals',
  triage: 'AI Leasing Agent',
  consultant: 'AI Tours',
  coder: 'AI Collections',
  nurse: 'AI Support',
  pharmacist: 'AI Dispatch',
  scribe: 'AI Maintenance',
  receptionist: 'AI Leasing Voice',
  researcher: 'AI Lead Nurturing',
};
const HS_PILLS: Record<string, string> = {
  interpreter: 'AI Memberships',
  triage: 'AI Receptionist',
  consultant: 'AI Dispatch',
  coder: 'AI Text-Back',
  nurse: 'AI Reviews',
  pharmacist: 'AI Estimates',
  scribe: 'AI Online Booking',
  receptionist: 'AI Answering',
  researcher: 'AI Speed-to-Lead',
};
const HS_DEFAULT = { title: 'AI Receptionist', label: 'Every call answered', features: ['Answers in seconds, 24/7', 'Books jobs into your software', 'Escalates real emergencies'] };
const RT_PILLS: Record<string, string> = {
  interpreter: 'AI Win-Back',
  triage: 'AI Support',
  consultant: 'AI Shopping',
  coder: 'AI COD Confirm',
  nurse: 'AI Post-Purchase',
  pharmacist: 'AI Returns',
  scribe: 'AI Order Status',
  receptionist: 'AI WhatsApp',
  researcher: 'AI Cart Recovery',
};
const RT_DEFAULT = { title: 'AI Customer Support', label: 'Resolves tickets', features: ['Order, delivery and return questions', 'Live data from your store', 'Hands over with full history'] };
const TH_PILLS: Record<string, string> = {
  interpreter: 'AI Safety Net',
  triage: 'AI Receptionist',
  consultant: 'AI Telehealth',
  coder: 'AI Billing & Claims',
  nurse: 'AI Follow-up',
  pharmacist: 'AI Measures',
  scribe: 'AI Scribe',
  receptionist: 'AI Scheduling',
  researcher: 'AI Intake',
};
const TH_DEFAULT = { title: 'AI Receptionist', label: 'Warm first contact', features: ['Answers new-client calls warmly', 'Checks insurance, offers intake times', 'Never discusses clinical matters'] };
const PM_DEFAULT = { title: 'AI Leasing Agent', label: 'Prospect response', features: ['Instant replies to every enquiry', 'Prospect qualification', 'Tour booking and follow-up'] };

/** Interactive "agent network" for the healthcare hero: pick an agent, see what it does and who it works with. */
export default function AgentNetwork({ industry, focus, agent }: { industry?: string; focus?: string; agent?: { title?: string; label?: string; features?: string[]; url?: string } }) {
  const hs = industry === 'home-services';
  const rt = industry === 'retail-ecommerce';
  const th = industry === 'therapy';
  const pm = industry === 'property-management' || hs || rt || th;
  const D = rt ? RT_DEFAULT : hs ? HS_DEFAULT : th ? TH_DEFAULT : PM_DEFAULT;
  const pill = (k: string, d: string) => (focus && agent?.title && k === focus ? agent.title : rt ? RT_PILLS[k] : hs ? HS_PILLS[k] : th ? TH_PILLS[k] : pm ? PM_PILLS[k] : d);
  return (
    <>
    <div className="mn-wrap" data-focus={focus || undefined} data-agent={focus && agent ? JSON.stringify(agent) : undefined}>
      <div className="mantra-network">
        <div className="mn-glow" />
        <div className="mn-ring mn-ring-1" />
        <div className="mn-ring mn-ring-2" />
        <div className="mn-ring mn-ring-3" />
        <svg className="mn-connections" viewBox="0 0 760 740" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <path className="mn-bus" />
          <g className="mn-lines" />
          <g className="mn-dots" />
        </svg>
        <button type="button" className="mn-pill pill-interpreter" data-agent="interpreter" aria-pressed="false">
          <span className="mn-orb orb-orange" />
          <span className="mn-pill-text">
            {pill('interpreter', 'AI Interpreter')}
          </span>
        </button>
        <button type="button" className="mn-pill pill-triage" data-agent="triage" aria-pressed="false">
          <span className="mn-orb orb-green" />
          <span className="mn-pill-text">
            {pill('triage', 'AI Triage Nurse')}
          </span>
        </button>
        <button type="button" className="mn-pill pill-consultant" data-agent="consultant" aria-pressed="false">
          <span className="mn-orb orb-blue" />
          <span className="mn-pill-text">
            {pill('consultant', 'AI Consultant')}
          </span>
        </button>
        <button type="button" className="mn-pill pill-coder" data-agent="coder" aria-pressed="false">
          <span className="mn-orb orb-purple" />
          <span className="mn-pill-text">
            {pill('coder', 'AI Medical Coder')}
          </span>
        </button>
        <button type="button" className="mn-pill pill-nurse" data-agent="nurse" aria-pressed="false">
          <span className="mn-orb orb-gold" />
          <span className="mn-pill-text">
            {pill('nurse', 'AI Nurse')}
          </span>
        </button>
        <button type="button" className="mn-pill pill-pharmacist" data-agent="pharmacist" aria-pressed="false">
          <span className="mn-orb orb-pharma" />
          <span className="mn-pill-text">
            {pill('pharmacist', 'AI Pharmacist')}
          </span>
        </button>
        <button type="button" className="mn-pill pill-scribe" data-agent="scribe" aria-pressed="false">
          <span className="mn-orb orb-red" />
          <span className="mn-pill-text">
            {pill('scribe', 'AI Scribe')}
          </span>
        </button>
        <button type="button" className="mn-pill pill-receptionist" data-agent="receptionist" aria-pressed="false">
          <span className="mn-orb orb-reception" />
          <span className="mn-pill-text">
            {pill('receptionist', 'AI Receptionist')}
          </span>
        </button>
        <button type="button" className="mn-pill pill-researcher" data-agent="researcher" aria-pressed="false">
          <span className="mn-orb orb-pink" />
          <span className="mn-pill-text">
            {pill('researcher', 'AI Researcher')}
          </span>
        </button>
        <div className="mn-card" aria-live="polite">
          <div className="mn-card-inner">
            <div className="mn-progress" aria-hidden="true">
              <span />
            </div>
            <div className="mn-card-body">
              <div className="mn-card-heading">
                <span className="mn-card-orb orb-green" />
                <h2 className="mn-card-title">
                  {pm ? D.title : 'AI Triage Nurse'}
                </h2>
              </div>
              <div className="mn-section-label mn-eyebrow">
                {pm ? D.label : 'Initial assessment'}
              </div>
              <ul className="mn-features">
                <li className="mn-feature">
                  <span className="mn-feature-icon">
                    âœ¦
                  </span>
                  <span>
                    {pm ? D.features[0] : 'Patient triage'}
                  </span>
                </li>
                <li className="mn-feature">
                  <span className="mn-feature-icon">
                    âœ¦
                  </span>
                  <span>
                    {pm ? D.features[1] : 'Initial assessment'}
                  </span>
                </li>
                <li className="mn-feature">
                  <span className="mn-feature-icon">
                    âœ¦
                  </span>
                  <span>
                    {pm ? D.features[2] : 'Urgency prioritization'}
                  </span>
                </li>
              </ul>
              <div className="mn-divider" />
              <div className="mn-section-label">
                Collaborates with
              </div>
              <div className="mn-collaborators" />
            </div>
            <a className="mn-explore" href="#">
              <span className="mn-explore-text">
                {pm ? 'Explore ' + D.title : 'Explore AI Triage Nurse'}
              </span>
              <b aria-hidden="true">
                âœ¦
              </b>
            </a>
          </div>
        </div>
      </div>
    </div>
      <InlineScript code={rt ? NETWORK_SCRIPT_RT : hs ? NETWORK_SCRIPT_HS : th ? NETWORK_SCRIPT_TH : pm ? NETWORK_SCRIPT_PM : NETWORK_SCRIPT} />
    </>
  );
}

