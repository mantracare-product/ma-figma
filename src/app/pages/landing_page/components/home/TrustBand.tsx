/** "Trusted by leading hospitals worldwide" logo strip. Logo files live in /public/images/logos. */
export default function TrustBand() {
  return (
  <section className="trust-band" aria-label="Trusted by leading hospitals worldwide">
    <div className="wrap tb-inner">
      <p className="tb-label">
        {"Trusted by Leading "}
        <br />
        Hospitals Worldwide
      </p>
      <div className="tb-viewport">
        <div className="tb-track">
          <ul className="tb-set">
            <li>
              <span className="tb-logo tb-narayana" style={{ width: "95px", height: "42px" }} role="img" aria-label="Narayana Health" />
            </li>
            <li>
              <span className="tb-logo tb-apollo" style={{ width: "61px", height: "45px" }} role="img" aria-label="Apollo Hospitals" />
            </li>
            <li>
              <span className="tb-logo tb-indira" style={{ width: "95px", height: "24px" }} role="img" aria-label="Indira IVF" />
            </li>
            <li>
              <span className="tb-logo tb-kaya" style={{ width: "82px", height: "44px" }} role="img" aria-label="Kaya Clinic" />
            </li>
            <li>
              <span className="tb-logo tb-cleveland" style={{ width: "98px", height: "20px" }} role="img" aria-label="Cleveland Clinic" />
            </li>
            <li>
              <span className="tb-logo tb-trinity" style={{ width: "98px", height: "32px" }} role="img" aria-label="Trinity Health" />
            </li>
            <li>
              <span className="tb-logo tb-burjeel" style={{ width: "87px", height: "28px" }} role="img" aria-label="Burjeel Holdings" />
            </li>
            <li>
              <span className="tb-logo tb-dallah" style={{ width: "98px", height: "40px" }} role="img" aria-label="Dallah Health" />
            </li>
          </ul>
          <ul className="tb-set" aria-hidden="true">
            <li>
              <span className="tb-logo tb-narayana" style={{ width: "95px", height: "42px" }} />
            </li>
            <li>
              <span className="tb-logo tb-apollo" style={{ width: "61px", height: "45px" }} />
            </li>
            <li>
              <span className="tb-logo tb-indira" style={{ width: "95px", height: "24px" }} />
            </li>
            <li>
              <span className="tb-logo tb-kaya" style={{ width: "82px", height: "44px" }} />
            </li>
            <li>
              <span className="tb-logo tb-cleveland" style={{ width: "98px", height: "20px" }} />
            </li>
            <li>
              <span className="tb-logo tb-trinity" style={{ width: "98px", height: "32px" }} />
            </li>
            <li>
              <span className="tb-logo tb-burjeel" style={{ width: "87px", height: "28px" }} />
            </li>
            <li>
              <span className="tb-logo tb-dallah" style={{ width: "98px", height: "40px" }} />
            </li>
          </ul>
        </div>
      </div>
    </div>
  </section>
  );
}

