import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router';
import InlineScript from './InlineScript';
import { COUNTRY_SCRIPT, PHONE_SCRIPT } from './scripts';

/** The "Start Free Trial" form with its scripts. */
export default function DemoForm() {
  const navigate = useNavigate();
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const company = String(data.get('company') || '').trim();
    const email = String(data.get('email') || '').trim();
    const phone = String(data.get('phone') || '').trim();
    const role = String(data.get('role') || '').trim();
    const industry = String(data.get('industry') || '').trim();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrorMsg('Please enter a valid work email.');
      return;
    }

    setErrorMsg('');
    const prefillPayload = {
      source: 'mantra_assist',
      email,
      orgName: company,
      name,
      phone,
      role,
      industry,
    };
    localStorage.setItem('signup_entry_source', 'mantra_assist');
    localStorage.setItem('signup_prefill_data', JSON.stringify(prefillPayload));

    navigate('/signup?source=mantra_assist', {
      state: prefillPayload,
    });
  };

  return (
    <>
      <form className="cf-form" onSubmit={handleSubmit} noValidate>
        <input type="text" name="website" className="cf-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <h3 className="cf-title">
          Start Free Trial
        </h3>
        <p className="cf-sub">
          Answer a couple of questions and we’ll connect you with the right team member.
        </p>
        <span className="cf-rule" aria-hidden="true" />
        <div className="cf-grid">
          <label className="cf-field">
            <span className="cf-sr">
              Name
            </span>
            <input type="text" name="name" placeholder="Name" required autoComplete="name" />
          </label>
          <label className="cf-field">
            <span className="cf-sr">
              Company name
            </span>
            <input type="text" name="company" placeholder="Company name" required autoComplete="organization" />
          </label>
          <label className="cf-field">
            <span className="cf-sr">
              Work email
            </span>
            <input type="email" name="email" placeholder="Work email" required autoComplete="email" />
          </label>
          <div className="cf-field cf-phone">
            <div className="cf-cc">
              <input type="hidden" name="code" defaultValue="+91" />
              <button type="button" className="cf-cc-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="Country code">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="https://flagcdn.com/w40/in.png" alt="India" width="22" height="16" />
              </button>
              <ul className="cf-cc-list" role="listbox" aria-label="Country" />
            </div>
            <label className="cf-sr" htmlFor="cfPhone">
              Contact number
            </label>
            <input id="cfPhone" type="tel" name="phone" placeholder="Phone" autoComplete="tel-national" inputMode="tel" aria-describedby="cfPhoneHint" required />
          </div>
          <p className="cf-hint" id="cfPhoneHint" aria-live="polite" />
          <label className="cf-field">
            <span className="cf-sr">
              Select job title
            </span>
            <select name="role" required defaultValue="">
              <option value="" disabled>
                Select job title
              </option>
              <option>
                Owner / Founder
              </option>
              <option>
                Practice or office manager
              </option>
              <option>
                Operations
              </option>
              <option>
                Front desk lead
              </option>
              <option>
                IT / Technology
              </option>
              <option>
                Other
              </option>
            </select>
          </label>
          <label className="cf-field">
            <span className="cf-sr">
              Industry
            </span>
            <select name="industry" required defaultValue="">
              <option value="" disabled>
                Industry
              </option>
              <option>
                Healthcare
              </option>
              <option>
                Property management
              </option>
              <option>
                Home services
              </option>
              <option>
                Retail & ecommerce
              </option>
              <option>
                Other
              </option>
            </select>
          </label>
        </div>
        <button type="submit" className="cf-btn">
          Start Free Trial
        </button>
        <p className="cf-msg" role="status" aria-live="polite">{errorMsg}</p>
      </form>
      <InlineScript code={COUNTRY_SCRIPT} />
      <InlineScript code={PHONE_SCRIPT} />
    </>
  );
}

