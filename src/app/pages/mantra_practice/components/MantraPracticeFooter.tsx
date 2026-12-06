export default function MantraPracticeFooter() {
  return (
    <footer className="mp-footer">
      <div className="mp-wrap">
        <div className="mp-footer-grid">
          <div>
            <p className="mp-footer-title">
              <a href="/mantra_practice">MantraPractice</a>
            </p>
            <p style={{ fontSize: 14, margin: 0 }}>
              Empowering healthcare providers to automate patient interactions and administrative tasks,
              enhancing efficiency, reducing costs, and improving patient outcomes.
            </p>
          </div>

          <div>
            <p className="mp-footer-title">Our Solutions</p>
            <ul className="mp-footer-links">
              <li><a href="https://mantrapractice.com/ehr-emr/">EHR</a></li>
              <li><a href="https://mantrapractice.com/crm/">CRM</a></li>
              <li><a href="https://mantrapractice.com/rcm/">RCM</a></li>
              <li><a href="https://mantrapractice.com/ai-scribe/">AI Scribe</a></li>
              <li><a href="https://mantrapractice.com/ai-receptionist/">AI Receptionist</a></li>
              <li><a href="https://mantrapractice.com/credentialing/">Credentialing</a></li>
            </ul>
          </div>

          <div>
            <p className="mp-footer-title">Who we’re for</p>
            <ul className="mp-footer-links">
              <li><a href="https://mantrapractice.com/therapists/">Therapists</a></li>
              <li><a href="https://mantrapractice.com/occupational-therapists/">Occupational Therapists</a></li>
              <li><a href="https://mantrapractice.com/psychiatrist/">Psychiatrists</a></li>
              <li><a href="https://mantrapractice.com/substance-use-couselors/">Substance Use Counselors</a></li>
              <li><a href="https://mantrapractice.com/physical-therapists/">Physical Therapists</a></li>
              <li><a href="https://mantrapractice.com/dietitians-nutritionists/">Dietitians / Nutritionists</a></li>
            </ul>
          </div>

          <div>
            <p className="mp-footer-title">Who We Are</p>
            <ul className="mp-footer-links">
              <li><a href="https://mantrapractice.com/about-us/">About Us</a></li>
              <li><a href="https://mantrapractice.com/contact-us/">Contact Us</a></li>
              <li><a href="https://mantrapractice.com/careers/">Careers</a></li>
              <li><a href="/pricing">Pricing</a></li>
              <li><a href="https://mantrapractice.com/blogs/">Blogs</a></li>
            </ul>
          </div>
        </div>

        <div className="mp-footer-bottom">
          <span>
            Copyright © {new Date().getFullYear()} MantraPractice | All Rights Reserved |{" "}
            <a href="https://mantrapractice.com/privacy-policy/">Privacy Policy</a> |{" "}
            <a href="https://mantrapractice.com/terms/">Terms of Use</a> |{" "}
            <a href="https://mantrapractice.com/refund-policy/">Refund Policy</a>
          </span>
          <div className="mp-badges">
            <span className="mp-badge">GDPR Compliant</span>
            <span className="mp-badge">SOC II Certified</span>
            <span className="mp-badge">ISO 27001</span>
            <span className="mp-badge">Data Protected</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
