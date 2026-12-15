import React from "react";
import { Calendar, FileText, CreditCard, TrendingUp, ShieldCheck } from "lucide-react";
import maLogo from "../../../../imports/ma_logo-1.png";

export default function PatientAuthHero() {
  return (
    <div
      className="hidden lg:flex w-full lg:w-1/2 relative overflow-hidden flex-col justify-between"
      style={{
        background: "linear-gradient(135deg, #0F172A 0%, #1E293B 50%, #0F172A 100%)",
      }}
    >
      {/* Subtle Ambient Glow Overlays */}
      <div className="absolute top-0 right-0 w-[450px] h-[450px] bg-primary-500-alt/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-primary-500-alt/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2 pointer-events-none" />

      <div className="relative z-10 flex flex-col justify-between p-8 xl:p-12 2xl:p-14 w-full h-full">
        {/* 1. Logo with Companion Text in Front */}
        <div className="flex items-center gap-2.5">
          <img
            src={maLogo}
            alt="MantraAssist"
            className="h-8 w-auto drop-shadow-md"
            style={{ filter: "brightness(0) invert(1)" }}
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
          <div className="h-4 w-px bg-fg-on-emphasis/25" />
          <span
            className="text-fg-on-emphasis/80 font-bold text-sm tracking-tight"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            Companion
          </span>
        </div>

        {/* 2 & 3. Main Content: Headline & Subtext */}
        <div className="my-auto py-6 max-w-2xl">
          <h1
            className="font-bold text-fg-on-emphasis text-3xl sm:text-4xl xl:text-[46px] 2xl:text-[52px] leading-[1.15] tracking-tight mb-4"
            style={{ fontFamily: "Inter, sans-serif", fontWeight: 800 }}
          >
            Your AI Care{" "}
            <span className="text-primary-fg-500-alt underline decoration-2 underline-offset-8 decoration-primary-fg-500-alt">
              Companion
            </span>
            <br />
            for Better Health.
          </h1>

          <p
            className="text-fg-faint-alt3 text-sm sm:text-base leading-relaxed mb-8 max-w-xl"
            style={{ fontFamily: "Inter, sans-serif" }}
          >
            From booking appointments to reviewing lab reports and digital prescriptions, MantraAssist Companion empowers patients with a seamless, 24/7 personalized care experience.
          </p>

          {/* 4. Row of 3 Glass Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 mb-8">
            <div
              className="p-5 rounded-[22px] border border-line-on-emphasis/8 backdrop-blur-md shadow-xl flex flex-col justify-between"
              style={{
                background: "rgba(255, 255, 255, 0.06)",
                boxShadow: "0 10px 30px -10px rgba(0,0,0,0.3)",
              }}
            >
              <div>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3.5 bg-primary-500-alt/15 border border-primary-500-alt/20">
                  <Calendar className="w-4.5 h-4.5 text-primary-fg-500-alt" />
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-primary-fg-500-alt mb-1">
                  APPOINTMENTS
                </div>
                <h3 className="text-sm font-bold text-fg-on-emphasis mb-1.5" style={{ fontFamily: "Inter, sans-serif" }}>
                  Smart Scheduling
                </h3>
                <p className="text-xs text-fg-faint-alt3 leading-relaxed" style={{ fontFamily: "Inter, sans-serif" }}>
                  Book, reschedule, and check in to doctor visits dynamically in real-time.
                </p>
              </div>
            </div>

            <div
              className="p-5 rounded-[22px] border border-line-on-emphasis/8 backdrop-blur-md shadow-xl flex flex-col justify-between"
              style={{
                background: "rgba(255, 255, 255, 0.06)",
                boxShadow: "0 10px 30px -10px rgba(0,0,0,0.3)",
              }}
            >
              <div>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3.5 bg-primary-500-alt/15 border border-primary-500-alt/20">
                  <FileText className="w-4.5 h-4.5 text-primary-fg-500-alt" />
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-primary-fg-500-alt mb-1">
                  HEALTH RECORDS
                </div>
                <h3 className="text-sm font-bold text-fg-on-emphasis mb-1.5" style={{ fontFamily: "Inter, sans-serif" }}>
                  Records &amp; Forms
                </h3>
                <p className="text-xs text-fg-faint-alt3 leading-relaxed" style={{ fontFamily: "Inter, sans-serif" }}>
                  Access prescriptions, lab results, and pre-visit intake forms with total privacy.
                </p>
              </div>
            </div>

            <div
              className="p-5 rounded-[22px] border border-line-on-emphasis/8 backdrop-blur-md shadow-xl flex flex-col justify-between"
              style={{
                background: "rgba(255, 255, 255, 0.06)",
                boxShadow: "0 10px 30px -10px rgba(0,0,0,0.3)",
              }}
            >
              <div>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3.5 bg-primary-500-alt/15 border border-primary-500-alt/20">
                  <CreditCard className="w-4.5 h-4.5 text-primary-fg-500-alt" />
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-primary-fg-500-alt mb-1">
                  FINANCIAL
                </div>
                <h3 className="text-sm font-bold text-fg-on-emphasis mb-1.5" style={{ fontFamily: "Inter, sans-serif" }}>
                  Digital Billing
                </h3>
                <p className="text-xs text-fg-faint-alt3 leading-relaxed" style={{ fontFamily: "Inter, sans-serif" }}>
                  View itemized clinic charges, insurance claims, and settle copays instantly.
                </p>
              </div>
            </div>
          </div>

          {/* 5. Bottom Wide Glass Stats Bar */}
          <div
            className="p-4 px-5 rounded-[20px] border border-line-on-emphasis/8 backdrop-blur-md shadow-xl flex flex-wrap items-center justify-between gap-4"
            style={{
              background: "rgba(255, 255, 255, 0.06)",
              boxShadow: "0 10px 30px -10px rgba(0,0,0,0.3)",
            }}
          >
            <div className="flex items-center gap-4 sm:gap-6 min-w-0">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-primary-500-alt/15 border border-primary-500-alt/20 shrink-0">
                <TrendingUp className="w-4.5 h-4.5 text-primary-fg-500-alt" />
              </div>

              <div className="flex items-center gap-4 sm:gap-6">
                <div>
                  <div className="text-[10px] uppercase font-bold tracking-wider text-fg-subtle-alt5">
                    CARE RESPONSE
                  </div>
                  <div className="text-lg font-extrabold text-fg-on-emphasis flex items-center gap-1 leading-tight">
                    &lt; 2 min <span className="text-primary-fg-500-alt text-sm">↑</span>
                  </div>
                </div>

                <div className="h-7 w-px bg-fg-on-emphasis/10 shrink-0" />

                <div>
                  <div className="text-[10px] uppercase font-bold tracking-wider text-fg-subtle-alt5">
                    CLINIC CONNECTIVITY
                  </div>
                  <div className="text-lg font-extrabold text-fg-on-emphasis leading-tight">
                    24/7 <span className="text-xs font-normal text-fg-faint-alt3">AI Assist</span>
                  </div>
                </div>
              </div>
            </div>

            <div
              className="text-fg-on-emphasis/70 text-xs font-medium flex items-center gap-1.5"
              style={{ fontFamily: "Inter, sans-serif" }}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-success-fg-400" />
              <span>HIPAA Compliant</span>
            </div>
          </div>
        </div>

        {/* 6. Footer Links */}
        <div
          className="flex items-center gap-3 text-xs text-fg-subtle-alt5"
          style={{ fontFamily: "Inter, sans-serif" }}
        >
          <button type="button" className="hover:text-fg-on-emphasis transition-colors cursor-pointer">
            English
          </button>
          <span className="text-fg-on-emphasis/20">•</span>
          <button type="button" className="hover:text-fg-on-emphasis transition-colors cursor-pointer">
            Accessibility
          </button>
          <span className="text-fg-on-emphasis/20">•</span>
          <button type="button" className="hover:text-fg-on-emphasis transition-colors cursor-pointer">
            Privacy &amp; Security
          </button>
        </div>
      </div>
    </div>
  );
}
