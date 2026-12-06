import { useEffect, useState, FormEvent } from "react";
import { useNavigate } from "react-router";
import {
  ArrowRight,
  Sparkles,
  ScanEye,
  QrCode,
  CreditCard,
  SkipForward,
  Stethoscope,
  Bell,
  BadgeCheck,
  ShieldCheck,
  ArrowLeftRight,
  FileText,
  BarChart3,
  Calendar,
  Mail,
  Plus,
  Minus,
  Video,
  Check,
} from "lucide-react";

const COUNTRIES = [
  { name: "India", href: "https://mantrapractice.com/india/" },
  { name: "United States", href: "https://mantrapractice.com/usa/" },
  { name: "United Kingdom", href: "https://mantrapractice.com/uk/" },
  { name: "Canada", href: "https://mantrapractice.com/canada/" },
  { name: "Australia", href: "https://mantrapractice.com/australia/" },
  { name: "New Zealand", href: "https://mantrapractice.com/new-zealand/" },
  { name: "Ireland", href: "https://mantrapractice.com/ireland/" },
  { name: "Germany", href: "https://mantrapractice.com/germany/" },
  { name: "Netherlands", href: "https://mantrapractice.com/netherlands/" },
  { name: "United Arab Emirates", href: "https://mantrapractice.com/uae/" },
  { name: "France", href: "https://mantrapractice.com/france/" },
  { name: "Singapore", href: "https://mantrapractice.com/singapore/" },
  { name: "Saudi Arabia", href: "https://mantrapractice.com/saudi-arabia/" },
  { name: "Switzerland", href: "https://mantrapractice.com/switzerland/" },
  { name: "Spain", href: "https://mantrapractice.com/spain/" },
  { name: "Italy", href: "https://mantrapractice.com/italy/" },
  { name: "Belgium", href: "https://mantrapractice.com/belgium/" },
  { name: "Sweden", href: "https://mantrapractice.com/sweden/" },
  { name: "South Africa", href: "https://mantrapractice.com/south-africa/" },
  { name: "Brazil", href: "https://mantrapractice.com/brazil/" },
];

const FLOW_STEPS = [
  { num: "01", title: "Attract", desc: "Turn new interest into patient opportunities." },
  { num: "02", title: "Schedule", desc: "Coordinate visits, availability, and calendars." },
  { num: "03", title: "Prepare", desc: "Streamline intake and coverage preparation." },
  { num: "04", title: "Treat", desc: "Bring clinical information & care workflows together." },
  { num: "05", title: "Document", desc: "Turn conversations into structured clinical notes." },
  { num: "06", title: "Bill", desc: "Connect claims, payments, and revenue operations." },
  { num: "07", title: "Follow Up", desc: "Keep patients engaged after every visit." },
];

const CORE_MODULES = [
  {
    num: "01",
    title: "EHR / EMR",
    desc: "Manage patient records, clinical notes, prescriptions, and care workflows.",
    href: "https://mantrapractice.com/ehr-emr/",
  },
  {
    num: "02",
    title: "CRM",
    desc: "Manage leads, patient communication, referrals, and the patient journey.",
    href: "https://mantrapractice.com/crm/",
  },
  {
    num: "03",
    title: "Scheduling",
    desc: "Coordinate appointments, calendars, reminders, and provider availability.",
    href: "https://mantrapractice.com/task-management/",
  },
  {
    num: "05",
    title: "Billing & RCM",
    desc: "Connect eligibility, claims, billing, payments, and revenue workflows.",
    href: "https://mantrapractice.com/rcm/",
  },
  {
    num: "06",
    title: "Patient Engagement",
    desc: "Simplify intake, communication, reminders, and follow-ups.",
    href: "https://mantrapractice.com/ai-appointment-followups/",
  },
  {
    num: "07",
    title: "Telehealth",
    desc: "Conduct virtual visits within a connected clinical workflow.",
    href: "https://mantrapractice.com/lead-management/",
  },
];

const AGENTS = [
  {
    key: "receptionist",
    name: "AI Receptionist",
    eyebrow: "Patient Communication",
    color: "#508ed9",
    intro:
      "Answer inbound calls, make outbound calls, schedule appointments, send reminders, answer common questions, and transfer patients to your team when needed.",
    label: "PATIENT COMMUNICATION",
    features: ["Answer inbound and make outbound calls", "Schedule appointments and send reminders"],
    outcome: "Make every patient interaction easier",
    url: "https://mantrapractice.com/ai-receptionist/",
  },
  {
    key: "crm",
    name: "AI CRM",
    eyebrow: "Lead & Patient Relationships",
    color: "#526da5",
    intro:
      "Capture and qualify leads, follow up automatically, reactivate inactive patients, manage referrals, and communicate through WhatsApp, SMS, and email.",
    label: "LEAD & PATIENT RELATIONSHIPS",
    features: ["Capture leads and automate follow-ups", "Manage referrals and patient communication"],
    outcome: "Build stronger patient relationships",
    url: "https://mantrapractice.com/crm/",
  },
  {
    key: "notes",
    name: "AI Prescription",
    eyebrow: "Clinical Documentation",
    color: "#873ac4",
    intro:
      "Listen to visits and turn conversations and clinical inputs into structured documentation, notes, prescriptions, and coding support.",
    label: "CLINICAL DOCUMENTATION",
    features: ["Create structured clinical notes", "Support prescriptions and coding"],
    outcome: "Spend less time on documentation",
    url: "https://mantrapractice.com/ai-prescriptions/",
  },
  {
    key: "nurse",
    name: "AI Nurse",
    eyebrow: "Post-Op & Follow-Up Care",
    color: "#6dbb3e",
    intro:
      "Provide AI-powered post-op check-ins, recovery guidance, reminders and follow-up support.",
    label: "POST-OP & FOLLOW-UP CARE",
    features: ["Provide recovery guidance and check-ins", "Send reminders and follow-up support"],
    outcome: "Keep patients supported after visits",
    url: "https://mantrapractice.com/ai-appointment-followups/",
  },
  {
    key: "billing",
    name: "AI Billing & Claims",
    eyebrow: "Billing & Claims",
    color: "#bf8a15",
    intro:
      "Simplify billing and claims with coding support, claim preparation, eligibility checks & fewer administrative errors.",
    label: "BILLING & CLAIMS",
    features: ["Support coding and claim preparation", "Check eligibility and reduce admin errors"],
    outcome: "Make billing workflows more efficient",
    url: "https://mantrapractice.com/claims-management/",
  },
  {
    key: "transcriber",
    name: "AI Scribe",
    eyebrow: "Transcription",
    color: "#d83f57",
    intro:
      "Automatically capture patient conversations and clinical details with accurate, confidential transcription.",
    label: "TRANSCRIPTION",
    features: ["Capture patient conversations automatically", "Transcribe clinical details confidentially"],
    outcome: "Capture the details that matter",
    url: "https://mantrapractice.com/ai-scribe/",
  },
  {
    key: "automation",
    name: "Smart Automation",
    eyebrow: "Workflow Automation",
    color: "#c71a91",
    intro:
      "Automate reminders, follow-ups, recalls, onboarding and routine administrative tasks to save time.",
    label: "WORKFLOW AUTOMATION",
    features: ["Automate reminders, recalls and follow-ups", "Streamline onboarding and routine admin"],
    outcome: "Give your team more time for patients",
    url: "https://mantrapractice.com/task-management/",
  },
];

const SPECIALTIES = [
  {
    title: "Mental Health",
    desc: "Therapy, psychiatry, assessments, notes, telehealth, and care workflows.",
    href: "https://mantrapractice.com/ehr-emr/mental-health/",
  },
  {
    title: "Physical Therapy",
    desc: "Evaluations, treatment plans, therapy documentation, scheduling, and follow-ups.",
    href: "https://mantrapractice.com/ehr-emr/physiotherapy/",
  },
  {
    title: "Ophthalmology",
    desc: "Specialty-specific clinical workflows, examinations, prescriptions, procedures, and follow-up care.",
    href: "https://mantrapractice.com/ehr-emr/ophthalmology/",
  },
  {
    title: "Dermatology",
    desc: "Consultations, procedures, prescriptions, patient records, and follow-up workflows.",
    href: "https://mantrapractice.com/ehr-emr/dermatology/",
  },
  {
    title: "Cardiology",
    desc: "Patient management, clinical documentation, appointments, and ongoing care workflows.",
    href: "https://mantrapractice.com/ehr-emr/cardiology/",
  },
  {
    title: "Pediatrics",
    desc: "Child-focused clinical workflows, scheduling, documentation, communication, and follow-ups.",
    href: "https://mantrapractice.com/ehr-emr/pediatrics/",
  },
  {
    title: "Women's Health",
    desc: "Connected workflows for consultations, clinical documentation, appointments, and ongoing care.",
    href: "https://mantrapractice.com/ehr-emr/women-health/",
  },
  {
    title: "Dental",
    desc: "Patient management, scheduling, clinical documentation, billing, and engagement.",
    href: "https://mantrapractice.com/ehr-emr/dentistry/",
  },
];

const FAQS = [
  {
    q: "What is practice management software?",
    a: "Software that runs the business side of a healthcare practice, including scheduling, billing, insurance claims, and patient communication in one organized system.",
  },
  {
    q: "What is the difference between electronic health record and practice management software?",
    a: "An EHR stores clinical notes and patient records. Practice management software handles scheduling and billing. MantraPractice does both in one platform.",
  },
  {
    q: "Is MantraPractice HIPAA compliant?",
    a: "Yes. Encrypted records, secure telehealth, and audit-ready documentation meet HIPAA requirements for practices of any size.",
  },
  {
    q: "Does MantraPractice support telehealth?",
    a: "Yes, with built-in HIPAA-compliant video, so notes, scheduling, and billing stay connected for in-person or virtual visits.",
  },
  {
    q: "What are the benefits of medical practice management software?",
    a: "Less admin time, fewer missed appointments, faster insurance payments, and one system instead of several.",
  },
  {
    q: "Is MantraPractice suitable for multi-location and international practices?",
    a: "Yes. MantraPractice supports multi-provider, multi-location, and centralized practice management across the United States, India, Canada, Australia, the UK, and other countries with country-specific workflows, billing, compliance, and integrations.",
  },
];

export default function MantraPracticeHomePage() {
  const navigate = useNavigate();
  const [activeFlow, setActiveFlow] = useState(0);
  const [activeAgentKey, setActiveAgentKey] = useState("receptionist");
  const [activeSpecialty, setActiveSpecialty] = useState(0);
  const [openFaq, setOpenFaq] = useState<number>(0);

  useEffect(() => {
    document.title = "All in One Electronic Health Record software | MantraPractice";
    const timer = setInterval(() => {
      setActiveFlow((prev) => (prev + 1) % FLOW_STEPS.length);
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  const currentAgent = AGENTS.find((a) => a.key === activeAgentKey) || AGENTS[0];

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const name = String(data.get("name") || "").trim();
    const orgName = String(data.get("orgName") || "").trim();
    const role = String(data.get("jobTitle") || "").trim();
    const industry = String(data.get("typeOfCare") || "").trim();
    const email = String(data.get("email") || "").trim();
    const providerCount = String(data.get("providers") || "").trim();
    const phone = String(data.get("phone") || "").trim();

    const prefillPayload = {
      source: "mantra_practice",
      email,
      orgName,
      name,
      role,
      industry,
      providerCount,
      phone,
    };

    localStorage.setItem("signup_entry_source", "mantra_practice");
    localStorage.setItem("signup_prefill_data", JSON.stringify(prefillPayload));

    navigate("/signup?source=mantra_practice", {
      state: prefillPayload,
    });
  };

  return (
    <>
      {/* HERO */}
      <section className="mp-bg-sky mp-hero">
        <div className="mp-wrap mp-hero-grid">
          <div>
            <div className="mp-eyebrow-line">
              <span>One platform for your whole practice.</span>
            </div>
            <h1 className="mp-h1">
              <span className="mp-em">The AI-powered operating system</span> for your healthcare practice.
            </h1>
            <p className="mp-lead">
              MantraPractice brings your EHR, scheduling, CRM, billing, telehealth, patient engagement, and AI-powered
              workflows into one connected platform—so your team spends less time switching between tools and more time
              focused on patients.
            </p>
            <a href="#form" className="mp-btn-primary">
              <span>Book a Free Demo</span>
              <ArrowRight size={15} />
            </a>

            <div className="mp-hero-stats">
              <div>
                <div className="mp-hero-stat-num">5x</div>
                <div className="mp-hero-stat-label">Faster Charting &amp; Prescriptions</div>
              </div>
              <div>
                <div className="mp-hero-stat-num">100%</div>
                <div className="mp-hero-stat-label">Patient Calls Answered</div>
              </div>
              <div>
                <div className="mp-hero-stat-num">30%</div>
                <div className="mp-hero-stat-label">Less Staff Needed</div>
              </div>
              <div>
                <div className="mp-hero-stat-num">50%</div>
                <div className="mp-hero-stat-label">Shorter Patient Wait Times</div>
              </div>
            </div>
          </div>

          <div className="mp-hero-visual">
            <div className="mp-hero-frame">
              <div className="mp-hero-frame-pattern" />
              <a href="#form" className="mp-play-btn" aria-label="Play Demo Walkthrough">
                <span />
              </a>
            </div>

            <div className="mp-float-card mp-float-top">
              <div className="mp-float-icon">
                <Sparkles size={20} />
              </div>
              <div>
                <div className="mp-float-title">AI Scribe</div>
                <div className="mp-float-sub">Charting completed automatically</div>
              </div>
            </div>

            <div className="mp-float-card mp-float-bottom">
              <div className="mp-float-icon">
                <ScanEye size={20} />
              </div>
              <div>
                <div className="mp-float-title">AI Follow-up</div>
                <div className="mp-float-sub">Patient follow-up scheduled</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* COUNTRY CAROUSEL */}
      <section className="mp-country-band">
        <div className="mp-country-inner">
          <h2 className="mp-country-heading">Trusted in 20+ Countries</h2>
          <div className="mp-country-marquee">
            <div className="mp-country-track">
              {[...COUNTRIES, ...COUNTRIES].map((c, idx) => (
                <a key={`${c.name}-${idx}`} href={c.href} className="mp-country-item">
                  {c.name}
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CONNECTED WORKFLOW + CORE MODULES */}
      <section className="mp-bg-sky mp-section">
        <div className="mp-wrap">
          <div className="mp-split-2">
            <div>
              <div className="mp-eyebrow-line">
                <span>Everything Your Practice Needs. Connected.</span>
              </div>
              <h2 className="mp-h2">
                One platform for the work <span className="mp-em">behind every patient.</span>
              </h2>
              <p className="mp-lead" style={{ marginTop: 22 }}>
                From solo practitioners to large healthcare organizations, MantraPractice powers seamless care delivery
                across the globe.
              </p>
            </div>

            <div className="mp-flow-list">
              {FLOW_STEPS.map((step, idx) => (
                <div
                  key={step.num}
                  className={`mp-flow-card ${activeFlow === idx ? "active" : ""}`}
                  onClick={() => setActiveFlow(idx)}
                >
                  <div className="mp-flow-num">{step.num}</div>
                  <div className="mp-flow-title">{step.title}</div>
                  <div className="mp-flow-desc">{step.desc}</div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ marginTop: 96 }}>
            <div className="mp-split-2" style={{ alignItems: "end" }}>
              <div>
                <div className="mp-eyebrow-line">
                  <span>One Platform. Every Part of Your Practice.</span>
                </div>
                <h2 className="mp-h2">
                  Everything works together, <span className="mp-em">instead of working separately.</span>
                </h2>
              </div>
              <p style={{ margin: 0, fontSize: 18, textAlign: "right" }}>
                MantraPractice brings your core practice systems into one connected workspace.
              </p>
            </div>

            <div className="mp-cards-3">
              {CORE_MODULES.map((m) => (
                <div key={m.num} className="mp-module-card">
                  <span className="mp-module-num">{m.num}</span>
                  <h3 className="mp-module-title">{m.title}</h3>
                  <p className="mp-module-desc">{m.desc}</p>
                  <a href={m.href} className="mp-module-link">
                    Learn More <ArrowRight size={15} />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ONE PATIENT JOURNEY (DARK NAVY) */}
      <section className="mp-bg-navy mp-section">
        <div className="mp-wrap">
          <div style={{ textAlign: "center", maxWidth: 780, margin: "0 auto" }}>
            <p className="mp-kicker-light">One Patient. One Connected Journey.</p>
            <h2 className="mp-h2 mp-h2-white">
              From first inquiry <span className="mp-em-white">to ongoing care.</span>
            </h2>
            <p style={{ color: "#a7cdff", fontSize: 18, marginTop: 14 }}>
              Every patient generates dozens of tasks. MantraPractice connects them into one continuous workflow.
            </p>
          </div>

          <div className="mp-journey-grid">
            <div>
              <div className="mp-journey-icon"><QrCode size={22} /></div>
              <span className="mp-journey-step">STEP 1</span>
              <h3 className="mp-journey-title">Scan &amp; Register</h3>
              <p className="mp-journey-desc">
                Patients complete secure intake, screening, consent, &amp; demographics before visit.
              </p>
            </div>
            <div>
              <div className="mp-journey-icon"><CreditCard size={22} /></div>
              <span className="mp-journey-step">STEP 2</span>
              <h3 className="mp-journey-title">Pay &amp; Get Ready</h3>
              <p className="mp-journey-desc">
                Coordinate coverage, appointments, reminders, &amp; required pre-visit information.
              </p>
            </div>
            <div>
              <div className="mp-journey-icon"><SkipForward size={22} /></div>
              <span className="mp-journey-step">STEP 3</span>
              <h3 className="mp-journey-title">Skip the Wait</h3>
              <p className="mp-journey-desc">
                Turn assessments and patient goals into a clear, measurable treatment plan.
              </p>
            </div>
            <div>
              <div className="mp-journey-icon"><Sparkles size={22} /></div>
              <span className="mp-journey-step">STEP 4</span>
              <h3 className="mp-journey-title">AI-Powered Consults</h3>
              <p className="mp-journey-desc">
                AI assists with session notes while the care team reviews and stays in control.
              </p>
            </div>
            <div>
              <div className="mp-journey-icon"><Stethoscope size={22} /></div>
              <span className="mp-journey-step">STEP 5</span>
              <h3 className="mp-journey-title">AI Surgery &amp; Insurance</h3>
              <p className="mp-journey-desc">
                Connect medications, groups, labs, referrals, billing, and care-team tasks.
              </p>
            </div>
            <div>
              <div className="mp-journey-icon"><Bell size={22} /></div>
              <span className="mp-journey-step">STEP 6</span>
              <h3 className="mp-journey-title">Automated Follow-Up</h3>
              <p className="mp-journey-desc">
                Send follow-ups, monitor engagement, and keep continuing care on track.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* MEET YOUR AI TEAM + SPECIALTIES */}
      <section className="mp-bg-sky mp-section">
        <div className="mp-wrap">
          <div className="mp-split-2">
            <div>
              <div className="mp-eyebrow-line">
                <span>Meet Your AI-Powered Practice Team</span>
              </div>
              <h2 className="mp-h2">
                AI Employees that works <span className="mp-em">alongside your team.</span>
              </h2>
              <p className="mp-lead" style={{ marginTop: 20 }}>
                Give your practice an intelligent layer that can handle repetitive administrative, clinical, and
                operational work.
              </p>

              <div className="mp-pills-wrap">
                <span className="mp-pill"><Bell size={15} /> Smart Scheduling &amp; Reminders</span>
                <span className="mp-pill"><FileText size={15} /> Secure Digital Patient Records</span>
                <span className="mp-pill"><Video size={15} /> Integrated Telehealth &amp; Billing</span>
                <span className="mp-pill"><Sparkles size={15} /> AI-Powered Automation</span>
                <span className="mp-pill mp-pill-gradient">&amp; More →</span>
              </div>
            </div>

            <div>
              <div className="mp-agent-tabs">
                {AGENTS.map((ag) => (
                  <button
                    key={ag.key}
                    type="button"
                    className={`mp-agent-tab ${activeAgentKey === ag.key ? "active" : ""}`}
                    onClick={() => setActiveAgentKey(ag.key)}
                  >
                    <span className="mp-agent-dot" style={{ background: ag.color }} />
                    <span>{ag.name}</span>
                  </button>
                ))}
              </div>

              <div className="mp-agent-card">
                <span className="mp-agent-eyebrow">{currentAgent.eyebrow}</span>
                <h3 className="mp-agent-title">{currentAgent.name}</h3>
                <p style={{ fontSize: 13.5, margin: "0 0 16px" }}>{currentAgent.intro}</p>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "#043570", marginBottom: 10 }}>
                  {currentAgent.label}
                </div>
                {currentAgent.features.map((feat) => (
                  <div key={feat} className="mp-agent-feature">
                    <Check size={15} color="#00c0ff" />
                    <span>{feat}</span>
                  </div>
                ))}
                <div className="mp-agent-outcome">{currentAgent.outcome}</div>
                <a href={currentAgent.url} className="mp-agent-btn">
                  Explore {currentAgent.name} →
                </a>
              </div>
            </div>
          </div>

          {/* SPECIALTY ACCORDION */}
          <div style={{ marginTop: 96 }}>
            <div className="mp-split-2" style={{ alignItems: "end" }}>
              <div>
                <div className="mp-eyebrow-line">
                  <span>Built Around Your Specialty</span>
                </div>
                <h2 className="mp-h2">
                  Workflows that fit <span className="mp-em">the way your practice works.</span>
                </h2>
              </div>
              <p style={{ margin: 0, fontSize: 18, textAlign: "right" }}>
                MantraPractice adapts to the clinical workflows, documentation needs, and operational requirements of
                different specialties.
              </p>
            </div>

            <div className="mp-spec-grid">
              {SPECIALTIES.map((sp, idx) => (
                <div
                  key={sp.title}
                  className={`mp-spec-card ${activeSpecialty === idx ? "active" : ""}`}
                  onMouseEnter={() => setActiveSpecialty(idx)}
                  onClick={() => setActiveSpecialty(idx)}
                >
                  <div className="mp-spec-vertical">{sp.title}</div>
                  <div className="mp-spec-body">
                    <h3 style={{ fontFamily: "var(--mp-serif)", fontSize: 22, margin: "0 0 8px", color: "#fff" }}>
                      {sp.title}
                    </h3>
                    <p style={{ fontSize: 14, color: "#a7cdff", margin: "0 0 16px" }}>{sp.desc}</p>
                    <a href={sp.href} style={{ color: "#00c0ff", fontWeight: 600, fontSize: 14 }}>
                      Learn More →
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* PRACTICE REVENUE (DARK NAVY) */}
      <section className="mp-bg-navy mp-section">
        <div className="mp-wrap mp-split-2">
          <div>
            <p className="mp-kicker-light">From Patient Care to Practice Revenue</p>
            <h2 className="mp-h2 mp-h2-white">
              Connect every step of care <span className="mp-em-white">to the business behind it.</span>
            </h2>
            <p style={{ color: "#a7cdff", fontSize: 18, marginTop: 18 }}>
              The work doesn’t stop when the appointment ends. MantraPractice connects credentialing, eligibility,
              referrals, billing, claims, and payments with your clinical workflow—so information keeps moving and your
              team stays in control.
            </p>
          </div>

          <div className="mp-rev-grid">
            <div className="mp-rev-cell">
              <div className="mp-rev-icon"><BadgeCheck size={20} /></div>
              <h3 className="mp-rev-title">Credentialing</h3>
              <p className="mp-rev-desc">Application, documents, &amp; renewal in one spot.</p>
            </div>
            <div className="mp-rev-cell">
              <div className="mp-rev-icon"><ShieldCheck size={20} /></div>
              <h3 className="mp-rev-title">Benefits Verification</h3>
              <p className="mp-rev-desc">Real-time eligibility answers before the visit.</p>
            </div>
            <div className="mp-rev-cell">
              <div className="mp-rev-icon"><ArrowLeftRight size={20} /></div>
              <h3 className="mp-rev-title">Referral Management</h3>
              <p className="mp-rev-desc">Track referrals in and out without the chaos.</p>
            </div>
            <div className="mp-rev-cell">
              <div className="mp-rev-icon"><FileText size={20} /></div>
              <h3 className="mp-rev-title">Billing &amp; Claims</h3>
              <p className="mp-rev-desc">Clean claims, submitted &amp; tracked to payment.</p>
            </div>
            <div className="mp-rev-cell">
              <div className="mp-rev-icon"><CreditCard size={20} /></div>
              <h3 className="mp-rev-title">Payments</h3>
              <p className="mp-rev-desc">Balances and payment activity, always current.</p>
            </div>
            <div className="mp-rev-cell">
              <div className="mp-rev-icon"><BarChart3 size={20} /></div>
              <h3 className="mp-rev-title">Revenue Visibility</h3>
              <p className="mp-rev-desc">The financial pulse of your practice, live.</p>
            </div>
          </div>
        </div>
      </section>

      {/* KEY FEATURES / IMPACT STATS + FAQ + CLOSING CTA */}
      <section className="mp-bg-sky mp-section">
        <div className="mp-wrap">
          <p style={{ fontSize: 12, letterSpacing: "2.6px", textTransform: "uppercase", color: "#00c0ff", margin: "0 0 8px" }}>
            Key features
          </p>
          <h2 className="mp-h2">
            What Your Practice <span className="mp-em">Can Do With MantraPractice</span>
          </h2>

          <div className="mp-impact-grid">
            <div className="mp-impact-cell">
              <div className="mp-impact-num">20%</div>
              <h3 className="mp-impact-title">Reduction in Administrative Work</h3>
              <p className="mp-impact-desc">Automate routine work that takes time away from care.</p>
            </div>
            <div className="mp-impact-cell">
              <div className="mp-impact-num">30%</div>
              <h3 className="mp-impact-title">Less Staff Needed</h3>
              <p className="mp-impact-desc">Let AI handle calls, reminders, and repeatable tasks.</p>
            </div>
            <div className="mp-impact-cell">
              <div className="mp-impact-num">24/7</div>
              <h3 className="mp-impact-title">Patient Support</h3>
              <p className="mp-impact-desc">Give patients helpful answers beyond office hours.</p>
            </div>
            <div className="mp-impact-cell">
              <div className="mp-impact-num">20%</div>
              <h3 className="mp-impact-title">More Revenue Captured</h3>
              <p className="mp-impact-desc">Reduce missed visits and keep revenue workflows moving.</p>
            </div>
            <div className="mp-impact-cell">
              <div className="mp-impact-num">50%</div>
              <h3 className="mp-impact-title">Shorter Patient Wait Times</h3>
              <p className="mp-impact-desc">Make registration, forms, and booking easier.</p>
            </div>
            <div className="mp-impact-cell">
              <div className="mp-impact-num">2x</div>
              <h3 className="mp-impact-title">More Patients Served</h3>
              <p className="mp-impact-desc">Grow volume without matching every increase with another hire.</p>
            </div>
          </div>

          {/* FAQ */}
          <div className="mp-faq-wrap" style={{ marginTop: 96 }}>
            <p style={{ fontSize: 12, letterSpacing: "2.6px", textTransform: "uppercase", color: "#00c0ff", margin: "0 0 8px" }}>
              Questions, gently answered
            </p>
            <h2 className="mp-h2">
              Questions <span className="mp-em">practices</span> ask us
            </h2>
            <p className="mp-lead" style={{ marginTop: 12 }}>
              Everything you need to know about implementing MantraPractice in your organization.
            </p>

            <div className="mp-faq-list">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <details
                    key={item.q}
                    className="mp-faq-item"
                    open={isOpen}
                    onClick={(e) => {
                      e.preventDefault();
                      setOpenFaq(isOpen ? -1 : idx);
                    }}
                  >
                    <summary>
                      <span>{item.q}</span>
                      {isOpen ? <Minus size={18} /> : <Plus size={18} />}
                    </summary>
                    <div className="mp-faq-ans">{item.a}</div>
                  </details>
                );
              })}
            </div>
          </div>

          {/* CLOSING CTA & FORM */}
          <div id="form" className="mp-cta-box">
            <div className="mp-cta-grid">
              <div>
                <p className="mp-kicker-light">Take the first step</p>
                <h2 className="mp-h2 mp-h2-white">
                  Run your entire practice from <span className="mp-em-white">one intelligent platform.</span>
                </h2>
                <p style={{ color: "#a7cdff", fontSize: 18, marginTop: 14 }}>
                  Book a 30-minute walkthrough. We’ll map a real assessment, show how documentation and follow-ups
                  work, and discuss a practical transition plan for your clinic.
                </p>

                <div className="mp-cta-info-row">
                  <div className="mp-cta-icon-box"><Calendar size={20} /></div>
                  <div>
                    <div style={{ fontFamily: "var(--mp-serif)", fontSize: 18, fontWeight: 600 }}>Schedule a Demo</div>
                    <div style={{ color: "#a7cdff", fontSize: 15 }}>A live, customized walkthrough for your team.</div>
                  </div>
                </div>

                <div className="mp-cta-info-row">
                  <div className="mp-cta-icon-box"><Mail size={20} /></div>
                  <div>
                    <div style={{ fontFamily: "var(--mp-serif)", fontSize: 18, fontWeight: 600 }}>Email Us</div>
                    <div style={{ color: "#a7cdff", fontSize: 15 }}>
                      <a href="mailto:clients@mantrapractice.com">clients@mantrapractice.com</a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mp-form-card">
                <h3 style={{ fontFamily: "var(--mp-serif)", fontSize: 22, fontWeight: 700, margin: "0 0 6px", textAlign: "center" }}>
                  Start Free Trial
                </h3>
                <p style={{ fontSize: 14, color: "#a7cdff", textAlign: "center", margin: 0 }}>
                  Answer a couple of questions and we’ll connect you with the right team member.
                </p>

                  <form onSubmit={handleSubmit}>
                    <div className="mp-form-grid">
                      <input className="mp-input" name="name" type="text" placeholder="Name" required />
                      <input className="mp-input" name="orgName" type="text" placeholder="Practice/Company Name" required />
                      <select className="mp-select" name="jobTitle" defaultValue="" required>
                        <option value="" disabled>Select Job title</option>
                        <option value="CEO / Founder/ Owner">CEO / Founder/ Owner</option>
                        <option value="Clinical / Medical Leadership">Clinical / Medical Leadership</option>
                        <option value="Practice Operations / Administration">Practice Operations / Administration</option>
                        <option value="Billing / Revenue Cycle">Billing / Revenue Cycle</option>
                        <option value="IT / Technology">IT / Technology</option>
                        <option value="Other">Other</option>
                      </select>
                      <select className="mp-select" name="typeOfCare" defaultValue="" required>
                        <option value="" disabled>Type of care</option>
                        <option value="Behavioral / Mental Health">Behavioral / Mental Health</option>
                        <option value="Physiotherapy / Rehabilitation">Physiotherapy / Rehabilitation</option>
                        <option value="Eye Care / Ophthalmology">Eye Care / Ophthalmology</option>
                        <option value="Dermatology / Aesthetics">Dermatology / Aesthetics</option>
                        <option value="Cardiologists">Cardiologists</option>
                        <option value="Dental / Oral Health">Dental / Oral Health</option>
                        <option value="Primary Care">Primary Care</option>
                        <option value="Multi-Specialty Practice">Multi-Specialty Practice</option>
                        <option value="Other">Other</option>
                      </select>
                      <input className="mp-input" name="email" type="email" placeholder="Email" required />
                      <select className="mp-select" name="providers" defaultValue="" required>
                        <option value="" disabled>No. of providers</option>
                        <option value="1">1</option>
                        <option value="2–5">2–5</option>
                        <option value="6–10">6–10</option>
                        <option value="11–25">11–25</option>
                        <option value="26–50">26–50</option>
                        <option value="51–100">51–100</option>
                        <option value="100+">100+</option>
                      </select>
                      <input className="mp-input mp-form-full" name="phone" type="tel" placeholder="Contact Number" required />
                    </div>
                    <button type="submit" className="mp-submit-btn">
                      Start Free Trial
                    </button>
                  </form>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
