import React, { useState, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  ArrowRight,
  Phone,
  Mail,
  User,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  getStoredClients,
  saveStoredClients,
  Client,
  findClientsByPhone,
} from "../../../lib/clientsStore";
import { findClientPortalQRCode, getQRMappings } from "../../../lib/clientPortalSettingsStore";
import { enrollContactFromQR } from "../../../lib/qrEnrollment";
import { addProcessCallLog } from "../../../lib/processLogsStore";
import { useOrganization } from "../../context/OrganizationContext";
import PatientAuthHero from "./components/PatientAuthHero";
import maLogo from "../../../imports/ma_logo-1.png";

export default function PatientRegisterScreen() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const qrId = searchParams.get("qr");
  const orgId = searchParams.get("org");

  const { organizations, activeOrganization } = useOrganization();
  const [clients, setClients] = useState<Client[]>(getStoredClients);

  const qrMatch = useMemo(() => findClientPortalQRCode(qrId, orgId), [qrId, orgId]);
  const targetOrg = useMemo(() => {
    const resolvedOrgId = qrMatch?.orgId || orgId;
    return (
      organizations.find((o) => o.id === resolvedOrgId) ||
      activeOrganization ||
      organizations[0]
    );
  }, [organizations, activeOrganization, qrMatch?.orgId, orgId]);

  // Legacy QR / no QR: single default workflow. Multi-workflow QR: the contact is enrolled in all of them.
  const qrMappings = qrMatch?.qr ? getQRMappings(qrMatch.qr) : [];
  const pipelineName = qrMappings[0]?.pipelineName || "Patient Intake";
  const stageName = qrMappings[0]?.stageName || "Client Checked In";

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const phoneMatches = useMemo(() => findClientsByPhone(clients, phone), [clients, phone]);

  const loginAsClient = (client: Client) => {
    sessionStorage.setItem("patient_portal_active_client_id", client.id);
    localStorage.setItem("patient_portal_active_client_id", client.id);
    window.dispatchEvent(
      new CustomEvent("patient_portal_client_changed", { detail: client.id })
    );
    navigate(`/patient/${encodeURIComponent(client.id)}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fullName.trim() || fullName.trim().length < 2) {
      setError("Please enter your full name");
      return;
    }
    if (!phone.trim() || phone.replace(/\D/g, "").length < 7) {
      setError("Please enter a valid phone number");
      return;
    }

    setLoading(true);
    setTimeout(() => {
      const newId = `CL-${String(Date.now()).slice(-4)}`;
      const isRelated = phoneMatches.length > 0;
      const newClient: Client = {
        id: newId,
        name: fullName.trim(),
        email:
          email.trim().toLowerCase() ||
          `${fullName.trim().toLowerCase().replace(/\s+/g, ".")}@patient.local`,
        phone: phone.trim(),
        country: "United States",
        countryCode: "+1",
        countryFlag: "🇺🇸",
        processes: [pipelineName],
        stage: `${pipelineName}: ${stageName}`,
        status: "Active",
        source: qrMatch?.qr ? `QR: ${qrMatch.qr.name}` : "QR Registration",
        contactType: "Patient",
        contact_type: "Patient",
        lastContact: new Date().toISOString().split("T")[0],
        createdAt: new Date().toISOString(),
        ...(targetOrg?.id ? { orgId: targetOrg.id } : {}),
        ...(isRelated ? { relatedToPrimaryPhone: true } : {}),
      } as Client;

      if (qrMatch?.qr && qrMappings.length > 0) {
        // One contact, enrolled in every mapped workflow, with each workflow's task templates created once.
        const enr = enrollContactFromQR(newClient, qrMatch.qr);
        Object.assign(newClient, enr.clientPatch);
      }
      const updated = [newClient, ...clients];
      saveStoredClients(updated);
      setClients(updated);

      try {
        addProcessCallLog({
          clientId: newClient.id,
          clientName: newClient.name,
          processName: pipelineName,
          stageName,
        });
        // extra workflows from a multi-workflow QR get their own call-log entry
        qrMappings.slice(1).forEach((m) =>
          addProcessCallLog({ clientId: newClient.id, clientName: newClient.name, processName: m.pipelineName, stageName: m.stageName || "" })
        );
      } catch {}

      try {
        const rawDeals = sessionStorage.getItem("deals");
        const existingDeals: any[] = rawDeals ? JSON.parse(rawDeals) : [];
        const newDeal = {
          id: `DEAL-${newClient.id}-1`,
          dealName: `${newClient.name} - ${pipelineName}`,
          clientName: newClient.name,
          amount: 0,
          currency: "₹",
          createdDate: new Date().toISOString().split("T")[0],
          status: "In Progress" as const,
          responsible: "Assigned Staff",
          stage: `${pipelineName}: ${stageName}`,
        };
        sessionStorage.setItem("deals", JSON.stringify([newDeal, ...existingDeals]));
        window.dispatchEvent(new Event("deals_updated"));
      } catch {}

      setLoading(false);
      toast.success(`Welcome to ${targetOrg?.name || "MantraCare"}, ${newClient.name}!`);
      loginAsClient(newClient);
    }, 300);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface relative overflow-hidden">
      {/* ── LEFT COLUMN: Same Companion Brand & Showcase as Login ── */}
      <PatientAuthHero />

      {/* ── RIGHT COLUMN: Clean Registration Form ── */}
      <div className="w-full lg:w-1/2 flex flex-col justify-between p-6 sm:p-10 md:p-14 lg:p-16 xl:p-20 bg-surface min-h-screen">
        {/* Mobile Header */}
        <div className="lg:hidden flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <img src={maLogo} alt="MantraAssist" className="h-6 w-auto" />
            <div className="h-3.5 w-px bg-surface-strong" />
            <span className="text-xs font-bold text-fg-muted" style={{ fontFamily: "Outfit, sans-serif" }}>
              Companion
            </span>
          </div>
        </div>

        {/* Center Card */}
        <div className="w-full max-w-md mx-auto my-auto py-4">
          <div className="mb-8">
            <h2
              className="text-3xl sm:text-4xl font-bold mb-2 text-fg-alt tracking-tight"
              style={{ fontFamily: "Inter, sans-serif", fontWeight: 700 }}
            >
              Welcome to {targetOrg?.name || "MantraCare"}
            </h2>
            <p
              className="text-sm sm:text-base text-fg-tertiary-alt"
              style={{ fontFamily: "Inter, sans-serif", fontWeight: 400 }}
            >
              Create your patient profile to access your care portal.
            </p>
          </div>

          {error && (
            <div className="mb-6 p-3.5 rounded-xl bg-danger-50 border border-danger-200 text-xs text-danger-fg-700 flex items-start gap-2.5 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-danger-fg-500 shrink-0 mt-0.5" />
              <p className="leading-relaxed font-medium">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                className="block text-sm font-bold mb-1.5 text-fg-alt"
                style={{ fontFamily: "Inter, sans-serif", fontWeight: 600 }}
              >
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-fg-muted absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Sarah Johnson"
                  className="w-full pl-11 pr-4 py-3.5 bg-surface border-2 border-line-alt rounded-xl text-base focus:outline-none focus:ring-4 focus:ring-primary-500/20 focus:border-primary-500 transition-all shadow-xs font-medium text-fg"
                  style={{ fontFamily: "Inter, sans-serif" }}
                  autoFocus
                />
              </div>
            </div>

            <div>
              <label
                className="block text-sm font-bold mb-1.5 text-fg-alt"
                style={{ fontFamily: "Inter, sans-serif", fontWeight: 600 }}
              >
                Phone Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-fg-muted absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +1 555 234 5678"
                  className="w-full pl-11 pr-4 py-3.5 bg-surface border-2 border-line-alt rounded-xl text-base focus:outline-none focus:ring-4 focus:ring-primary-500/20 focus:border-primary-500 transition-all shadow-xs font-medium text-fg"
                  style={{ fontFamily: "Inter, sans-serif" }}
                />
              </div>
            </div>

            {phoneMatches.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                <p className="text-xs font-semibold text-amber-900">
                  Existing profile(s) found on this number. You can create a new profile or continue as:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {phoneMatches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => loginAsClient(m)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-amber-200 hover:bg-amber-100/60 text-[11px] font-semibold text-amber-900 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>{m.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label
                className="block text-sm font-bold mb-1.5 text-fg-alt"
                style={{ fontFamily: "Inter, sans-serif", fontWeight: 600 }}
              >
                Email Address <span className="text-fg-muted font-normal">(Optional)</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-fg-muted absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full pl-11 pr-4 py-3.5 bg-surface border-2 border-line-alt rounded-xl text-base focus:outline-none focus:ring-4 focus:ring-primary-500/20 focus:border-primary-500 transition-all shadow-xs font-medium text-fg"
                  style={{ fontFamily: "Inter, sans-serif" }}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 mt-2 bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis font-bold text-base rounded-xl transition-all shadow-md shadow-primary-600/20 active:scale-[0.99] cursor-pointer flex items-center justify-center gap-2 disabled:opacity-70"
              style={{ fontFamily: "Inter, sans-serif" }}
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-line-surface border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>Complete Registration</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => navigate("/patient/login")}
              className="text-xs font-semibold text-fg-muted hover:text-fg cursor-pointer"
            >
              Already registered? Sign in here
            </button>
          </div>
        </div>

        <div className="hidden lg:block h-4" />
      </div>
    </div>
  );
}
