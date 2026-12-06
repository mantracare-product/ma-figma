import { useState } from "react";
import { Menu, X, ChevronDown } from "lucide-react";
import mantraPracticeLogo from "../../../../imports/MantraPractice-logo.webp";

const PRODUCTS = [
  { label: "EHR / EMR", href: "https://mantrapractice.com/ehr-emr/" },
  { label: "AI Prescriptions", href: "https://mantrapractice.com/ai-prescriptions/" },
  { label: "AI Medical Scribe", href: "https://mantrapractice.com/ai-medical-scribe/" },
  { label: "Session Notes", href: "https://mantrapractice.com/session-notes/" },
  { label: "Task Management", href: "https://mantrapractice.com/task-management/" },
  { label: "CRM", href: "https://mantrapractice.com/crm/" },
  { label: "AI Receptionist", href: "https://mantrapractice.com/ai-receptionist/" },
  { label: "RCM & Claims", href: "https://mantrapractice.com/rcm/" },
];

const SPECIALTIES = [
  { label: "Therapy / Counseling", href: "https://mantrapractice.com/ehr-emr/mental-health/" },
  { label: "Psychiatry", href: "https://mantrapractice.com/ehr-emr/psychiatry/" },
  { label: "Physiotherapy", href: "https://mantrapractice.com/ehr-emr/physiotherapy/" },
  { label: "Ophthalmology", href: "https://mantrapractice.com/ehr-emr/ophthalmology/" },
  { label: "Dermatology", href: "https://mantrapractice.com/ehr-emr/dermatology/" },
  { label: "Cardiology", href: "https://mantrapractice.com/ehr-emr/cardiology/" },
  { label: "Pediatrics", href: "https://mantrapractice.com/ehr-emr/pediatrics/" },
  { label: "Dentistry", href: "https://mantrapractice.com/ehr-emr/dentistry/" },
  { label: "Women's Health", href: "https://mantrapractice.com/ehr-emr/women-health/" },
];

export default function MantraPracticeHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="mp-header">
      <div className="mp-header-inner">
        <a href="/mantra_practice" className="mp-logo" aria-label="MantraPractice home">
          <img src={mantraPracticeLogo} alt="MantraPractice" />
        </a>

        <nav className="mp-nav" aria-label="Main navigation">
          <div className="mp-nav-item">
            <button type="button" className="mp-nav-trigger">
              Products <ChevronDown size={14} />
            </button>
            <div className="mp-dropdown">
              {PRODUCTS.map((item) => (
                <a key={item.label} href={item.href}>
                  {item.label}
                </a>
              ))}
            </div>
          </div>

          <div className="mp-nav-item">
            <button type="button" className="mp-nav-trigger">
              Who we’re for <ChevronDown size={14} />
            </button>
            <div className="mp-dropdown">
              {SPECIALTIES.map((item) => (
                <a key={item.label} href={item.href}>
                  {item.label}
                </a>
              ))}
            </div>
          </div>

          <a className="mp-nav-link" href="/pricing">
            Pricing
          </a>

          <div className="mp-nav-item">
            <button type="button" className="mp-nav-trigger">
              Who we’re <ChevronDown size={14} />
            </button>
            <div className="mp-dropdown">
              <a href="https://mantrapractice.com/about-us/">About Us</a>
              <a href="https://mantrapractice.com/contact-us/">Contact Us</a>
            </div>
          </div>

          <a className="mp-nav-link" href="/login">
            Sign In
          </a>

          <a className="mp-nav-cta" href="#form">
            Start Free Trial
          </a>
        </nav>

        <button
          type="button"
          className="mp-burger"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      <div className={`mp-mobile-drawer ${mobileOpen ? "open" : ""}`}>
        <a href="https://mantrapractice.com/ehr-emr/" onClick={() => setMobileOpen(false)}>
          Products (EHR / CRM / RCM)
        </a>
        <a href="https://mantrapractice.com/ehr-emr/mental-health/" onClick={() => setMobileOpen(false)}>
          Who we’re for
        </a>
        <a href="/pricing" onClick={() => setMobileOpen(false)}>
          Pricing
        </a>
        <a href="https://mantrapractice.com/about-us/" onClick={() => setMobileOpen(false)}>
          About Us
        </a>
        <a href="/login" onClick={() => setMobileOpen(false)}>
          Sign In
        </a>
        <div style={{ marginTop: 14 }}>
          <a className="mp-nav-cta" href="#form" onClick={() => setMobileOpen(false)}>
            Start Free Trial
          </a>
        </div>
      </div>
    </header>
  );
}
