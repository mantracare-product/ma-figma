// ReferAndEarn.tsx
import React, { useState } from "react";
import {
  Gift,
  Copy,
  Check,
  Users,
  DollarSign,
  TrendingUp,
  Award,
  Search,
  Info,
  ChevronDown,
  ArrowRight,
  ArrowLeft,
  HelpCircle,
  PackageCheck,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import PageHeader from "../components/layout/PageHeader";
import { HowItWorksButton } from "../components/help/HowItWorksModal";
import ReferralShareDrawer from "../components/refer-earn/ReferralShareDrawer";
import { ReferralShareTarget } from "../components/refer-earn/referralShareTypes";
import TableComponent, { TableColumn, TableRowAction } from "../components/ui/TableComponent";

type PlanTier = "Starter" | "Growth" | "Scale" | "Enterprise";

interface ReferralRecord {
  id: string;
  name: string;
  contact: string;
  date: string;
  plan: PlanTier;
  status: "paid" | "pending" | "signed_up";
  rate: string;
  reward: number;
}

const PLANS: PlanTier[] = ["Starter", "Growth", "Scale", "Enterprise"];

const PLAN_RATES: Record<PlanTier, string> = {
  Starter: "14%",
  Growth: "12%",
  Scale: "10%",
  Enterprise: "7%",
};

const MOCK_REFERRALS: ReferralRecord[] = [
  { id: "ref-1", name: "Dr. Marcus Vance", contact: "marcus.v@healthclinic.org", date: "Jul 24, 2026", plan: "Scale", status: "paid", rate: "10%", reward: 59.8 },
  { id: "ref-2", name: "Elena Rostova", contact: "+1 (555) 342-9911", date: "Jul 22, 2026", plan: "Growth", status: "paid", rate: "12%", reward: 29.8 },
  { id: "ref-3", name: "Apex Dental Group", contact: "billing@apexdental.com", date: "Jul 18, 2026", plan: "Scale", status: "pending", rate: "10%", reward: 59.8 },
  { id: "ref-4", name: "Jonathan Miller", contact: "j.miller@medpractice.io", date: "Jul 15, 2026", plan: "Starter", status: "signed_up", rate: "14%", reward: 9.8 },
  { id: "ref-5", name: "Sophia Reynolds", contact: "+1 (555) 887-1200", date: "Jul 10, 2026", plan: "Enterprise", status: "paid", rate: "7%", reward: 119.8 },
  { id: "ref-6", name: "Summit Wellness", contact: "contact@summitwellness.com", date: "Jul 02, 2026", plan: "Growth", status: "paid", rate: "12%", reward: 29.8 },
];

const FAQ_ITEMS = [
  {
    q: "What counts as a successful referral?",
    a: "When a referred practice signs up via your link and upgrades to any paid plan.",
  },
  {
    q: "When and how do I get paid?",
    a: "Commission payouts hit your account balance within 24 hours of payment confirmation.",
  },
  {
    q: "Is there a limit on how much I can earn?",
    a: "No, referral rewards are uncapped across all plan tiers.",
  },
  {
    q: "How does my referral get their 15% discount?",
    a: "Their 15% discount is automatically applied at checkout when using your link or code.",
  },
];

export default function ReferAndEarn() {
  const [activeTab, setActiveTab] = useState<"overview" | "referrals">("overview");

  // Selected plan state & derived link details
  const [selectedPlan, setSelectedPlan] = useState<PlanTier>("Starter");
  const [isCopied, setIsCopied] = useState(false);
  const [shareTarget, setShareTarget] = useState<ReferralShareTarget | null>(null);

  const currentLink = `https://mantraassist.com/signup?ref=MANTRA-ALEX2026&plan=${selectedPlan.toLowerCase()}`;
  const currentCode = `MANTRA-${selectedPlan.toUpperCase()}`;
  const currentRate = PLAN_RATES[selectedPlan];

  // Table filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "paid" | "pending" | "signed_up">("all");
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());

  // FAQ Accordion state
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const handleCopyCurrentLink = () => {
    navigator.clipboard.writeText(currentLink);
    setIsCopied(true);
    toast.success(`Referral link for ${selectedPlan} (${currentRate}) copied!`);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleOpenShareDrawer = () => {
    setShareTarget({
      plan: selectedPlan,
      link: currentLink,
      code: currentCode,
      rate: currentRate,
    });
  };

  const filteredReferrals = MOCK_REFERRALS.filter((r) => {
    const matchesSearch =
      !searchQuery.trim() ||
      r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.contact.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.plan.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === "all" || r.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="min-h-screen bg-canvas">
      <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
        {/* Page Header */}
        <PageHeader
          title="Refer & Earn"
          subtitle="Invite colleagues and healthcare practices to MantraAssist and earn recurring rewards"
          badge={
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-primary-50 text-brand-fg border border-primary-200/60">
              Rewards
            </span>
          }
        >
          <HowItWorksButton onClick={() => setActiveTab("overview")} label="How Referrals Work" />
        </PageHeader>

        {/* Content Area (Full Width, No Sub-Sidebar) */}
        <main className="w-full space-y-8 min-w-0">
          {/* =========================================================================
              VIEW 1: OVERVIEW (Informational Program Brochure)
             ========================================================================= */}
          {activeTab === "overview" && (
            <div className="space-y-8">
              {/* Hero Banner */}
              <div
                className="rounded-xl p-6 md:p-8 text-fg-on-emphasis shadow-md space-y-4"
                style={{ backgroundColor: "var(--emphasis-soft-alt)" }}
              >
                <div className="max-w-2xl space-y-2">
                  <h2 className="text-2xl md:text-3xl font-bold leading-tight" style={{ fontFamily: "DM Sans, sans-serif" }}>
                    Earn credits every time a practice signs up through you
                  </h2>
                  <p className="text-primary-fg-50 text-sm leading-relaxed">
                    MantraAssist partner program rewards you for helping businesses double their growth — from converting every lead to bringing customers back.
                  </p>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab("referrals")}
                      className="px-5 py-2.5 bg-surface text-[#4F8EF7] hover:bg-primary-50 font-bold rounded-xl text-xs flex items-center gap-2 shadow-md transition-colors"
                      style={{ fontFamily: "DM Sans, sans-serif" }}
                    >
                      View My Referrals <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* 3-Step Explainer */}
              <div className="bg-surface border border-line-alt p-6 md:p-8 rounded-xl space-y-6 shadow-sm">
                <div className="text-center max-w-xl mx-auto space-y-1">
                  <h3 className="text-xl font-bold text-fg-max-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                    How Referral Rewards Work
                  </h3>
                  <p className="text-xs text-fg-muted-alt2">
                    3 simple steps to earn recurring rewards for growing our healthcare automation network.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-surface-subtle/70 border border-line-alt/80 p-5 rounded-xl space-y-2">
                    <div className="w-7 h-7 rounded-full bg-accent-indigo-50-alt2 text-[#4F8EF7] flex items-center justify-center text-xs font-extrabold font-mono shrink-0">
                      1
                    </div>
                    <h4 className="text-sm font-bold text-fg-max-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                      Select Plan & Share Link
                    </h4>
                    <p className="text-xs text-fg-muted-alt2">
                      Pick a plan tier, get your unique link.
                    </p>
                  </div>

                  <div className="bg-surface-subtle/70 border border-line-alt/80 p-5 rounded-xl space-y-2">
                    <div className="w-7 h-7 rounded-full bg-accent-indigo-50-alt2 text-[#4F8EF7] flex items-center justify-center text-xs font-extrabold font-mono shrink-0">
                      2
                    </div>
                    <h4 className="text-sm font-bold text-fg-max-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                      Friend Signs Up
                    </h4>
                    <p className="text-xs text-fg-muted-alt2">
                      Your contact registers on any paid plan.
                    </p>
                  </div>

                  <div className="bg-surface-subtle/70 border border-line-alt/80 p-5 rounded-xl space-y-2">
                    <div className="w-7 h-7 rounded-full bg-accent-indigo-50-alt2 text-[#4F8EF7] flex items-center justify-center text-xs font-extrabold font-mono shrink-0">
                      3
                    </div>
                    <h4 className="text-sm font-bold text-fg-max-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                      Earn Commission Rate
                    </h4>
                    <p className="text-xs text-fg-muted-alt2">
                      Reward hits your balance within 24 hrs.
                    </p>
                  </div>
                </div>
              </div>

                {/* Commission by Plan Section (Compact Table) */}
                <div className="bg-surface p-6 rounded-xl border border-line-alt shadow-sm space-y-4">
                  <div>
                    <h3 className="text-lg font-bold text-fg-max-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                      Commission by Plan
                    </h3>
                    <p className="text-xs text-fg-muted-alt2 mt-0.5">
                      Your reward scales with the plan your referral signs up for — bigger accounts, bigger payouts.
                    </p>
                  </div>

                  {(() => {
                    const tierData = [
                      { id: "starter", tier: "Starter", firstPayment: "₹6,999/mo", rate: "14% Rate", payout: "~₹980" },
                      { id: "growth", tier: "Growth", firstPayment: "₹19,999/mo", rate: "12% Rate", payout: "~₹2,400" },
                      { id: "scale", tier: "Scale", firstPayment: "₹44,999/mo", rate: "10% Rate", payout: "~₹4,500" },
                      { id: "enterprise", tier: "Enterprise", firstPayment: "Custom", rate: "~7% Rate", payout: "Scales with deal" },
                    ];
                    const tierColumns: TableColumn<typeof tierData[0]>[] = [
                      { key: "tier", header: "Plan Tier", render: (item) => <span className="font-bold text-fg-max-alt">{item.tier}</span> },
                      { key: "firstPayment", header: "First Payment", align: "center", render: (item) => <span className="text-fg-muted-alt2">{item.firstPayment}</span> },
                      { key: "rate", header: "Commission Rate", align: "center", render: (item) => <span className="font-semibold text-[#4F8EF7]">{item.rate}</span> },
                      { key: "payout", header: "Estimated Payout", align: "right", render: (item) => <span className="font-bold text-fg-max-alt">{item.payout}</span> },
                    ];
                    return (
                      <TableComponent
                        columns={tierColumns}
                        data={tierData}
                        getRowId={(item) => item.id}
                      />
                    );
                  })()}

                  <p className="text-[11px] text-fg-muted-alt2">
                    * Referrals who choose annual billing earn you a further boosted rate.
                  </p>
                </div>

                {/* FAQ Accordion Section */}
                <div className="bg-surface p-6 md:p-8 rounded-xl border border-line-alt shadow-sm space-y-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#4F8EF7] uppercase tracking-wider">
                    <HelpCircle className="w-4 h-4" /> Frequently Asked Questions
                  </div>

                  <div className="divide-y divide-line-subtle-alt border-t border-line-subtle-alt">
                    {FAQ_ITEMS.map((item, idx) => {
                      const isOpen = openFaqIndex === idx;
                      return (
                        <div key={idx} className="py-2.5">
                          <button
                            type="button"
                            onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                            className="w-full flex items-center justify-between text-left py-1 hover:text-[#4F8EF7] transition-colors"
                          >
                            <span className="text-xs font-semibold text-fg-max-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                              {item.q}
                            </span>
                            <ChevronDown
                              className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                                isOpen ? "rotate-180 text-[#4F8EF7]" : "text-fg-subtle-alt"
                              }`}
                            />
                          </button>
                          {isOpen && (
                            <div className="pt-1.5 pb-1 text-xs text-fg-muted-alt2">
                              {item.a}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* =========================================================================
                VIEW 2: MY REFERRALS (Personal Actionable Dashboard)
               ========================================================================= */}
            {activeTab === "referrals" && (
              <div className="space-y-6">
                {/* Back to Overview Button */}
                <div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("overview")}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted-alt2 hover:text-[#4F8EF7] transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Overview</span>
                  </button>
                </div>

                {/* Merged Plan Selector & Link Output Card */}
                <div className="bg-surface p-5 rounded-xl border border-line-alt shadow-sm space-y-4">
                  {/* Plan Selector */}
                  <div className="space-y-2">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-fg-muted-alt2">
                      Select Target Plan Tier
                    </label>

                    {/* Desktop Segmented Control */}
                    <div className="hidden sm:inline-flex bg-surface-muted-alt p-1 rounded-xl gap-1 border border-line-alt/60">
                      {PLANS.map((plan) => {
                        const isSelected = selectedPlan === plan;
                        return (
                          <button
                            key={plan}
                            type="button"
                            onClick={() => setSelectedPlan(plan)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                              isSelected
                                ? "bg-[#4F8EF7] text-fg-on-emphasis shadow-xs"
                                : "text-fg-muted-alt2 hover:bg-surface-strong-alt/70 hover:text-fg-max-alt"
                            }`}
                          >
                            {plan} <span className="opacity-80 font-normal">· {PLAN_RATES[plan]}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Mobile Dropdown Control */}
                    <select
                      className="sm:hidden w-full bg-surface-subtle text-fg-max-alt rounded-xl px-3 py-2 text-xs font-bold border border-line-alt focus:outline-none"
                      value={selectedPlan}
                      onChange={(e) => setSelectedPlan(e.target.value as PlanTier)}
                    >
                      {PLANS.map((p) => (
                        <option key={p} value={p}>
                          {p} Plan · {PLAN_RATES[p]} Rate
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Link Output Header & Input */}
                  <div className="pt-2 border-t border-line-subtle-alt space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-fg-max-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                        {selectedPlan} Plan Link
                      </span>
                      <span className="text-[11px] text-fg-muted-alt2 font-mono">Code: {currentCode}</span>
                    </div>

                    <div className="flex items-center gap-2 bg-surface-subtle rounded-lg p-2 pl-3 border border-line-alt">
                      <input
                        type="text"
                        readOnly
                        value={currentLink}
                        className="w-full text-xs font-mono text-fg-secondary-alt bg-transparent truncate focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleCopyCurrentLink}
                        className="shrink-0 px-3.5 py-1.5 bg-[#4F8EF7] hover:bg-[#3B7ADF] text-fg-on-emphasis rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
                      >
                        {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {isCopied ? "Copied" : "Copy"}
                      </button>
                      <button
                        type="button"
                        onClick={handleOpenShareDrawer}
                        className="shrink-0 p-1.5 bg-surface hover:bg-surface-muted-alt border border-line-strong text-fg-secondary-alt rounded-lg text-xs font-semibold transition-colors"
                        title="Share Link"
                      >
                        <Share2 className="w-3.5 h-3.5 text-[#4F8EF7]" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* 4 Metric Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  <div className="bg-surface p-6 rounded-xl border border-line-alt shadow-sm flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-fg-muted-alt2">Total Earned</p>
                      <h3 className="text-2xl font-extrabold text-fg-max-alt mt-1" style={{ fontFamily: "DM Sans, sans-serif" }}>
                        $1,250.00
                      </h3>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent-green-fg-600-alt mt-1">
                        <TrendingUp className="w-3 h-3" /> Historical payouts
                      </span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-[rgba(22,163,74,0.10)] text-accent-green-fg-600-alt flex items-center justify-center shrink-0">
                      <DollarSign className="w-5 h-5" />
                    </div>
                  </div>

                  <div className="bg-surface p-6 rounded-xl border border-line-alt shadow-sm flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-fg-muted-alt2">Successful Referrals</p>
                      <h3 className="text-2xl font-extrabold text-fg-max-alt mt-1" style={{ fontFamily: "DM Sans, sans-serif" }}>
                        18
                      </h3>
                      <span className="text-xs font-medium text-fg-muted-alt2 mt-1 block">
                        10 Starter · 5 Growth · 3 Scale
                      </span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-accent-indigo-50-alt2 text-[#4F8EF7] flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                  </div>

                  <div className="bg-surface p-6 rounded-xl border border-line-alt shadow-sm flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-fg-muted-alt2">Pending Referrals</p>
                      <h3 className="text-2xl font-extrabold text-fg-max-alt mt-1" style={{ fontFamily: "DM Sans, sans-serif" }}>
                        7 Referrals
                      </h3>
                      <span className="text-xs font-medium text-warning-fg-700 mt-1 block">7–14% Commission Rate</span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-warning-50 border border-warning-200/60 text-warning-fg-600 flex items-center justify-center shrink-0">
                      <Gift className="w-5 h-5" />
                    </div>
                  </div>

                  <div className="bg-surface p-6 rounded-xl border border-line-alt shadow-sm flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-fg-muted-alt2">Conversion Rate</p>
                      <h3 className="text-2xl font-extrabold text-fg-max-alt mt-1" style={{ fontFamily: "DM Sans, sans-serif" }}>
                        72.0%
                      </h3>
                      <span className="text-xs font-medium text-fg-muted-alt2 mt-1 block">Above average conversion</span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-accent-indigo-50-alt2 text-[#4F8EF7] flex items-center justify-center shrink-0">
                      <Award className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                {/* Referral Activity Log Table */}
                <div className="bg-surface rounded-xl border border-line-alt shadow-sm overflow-hidden space-y-4 p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="text-base font-bold text-fg-max-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                        Referral Activity Log
                      </h3>
                      <p className="text-xs text-fg-muted-alt2">Track status and commission rates for all your invited contacts</p>
                    </div>

                    <div className="flex items-center gap-3">
                      {/* Search Input */}
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-fg-subtle-alt absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search referrals..."
                          className="pl-9 pr-3 py-1.5 border border-line-alt rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#4F8EF7]/20 bg-surface"
                        />
                      </div>

                      {/* Filter Dropdown */}
                      <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as any)}
                        className="px-3 py-1.5 border border-line-alt rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#4F8EF7]/20 text-fg-max-alt bg-surface"
                      >
                        <option value="all">All Statuses</option>
                        <option value="paid">Paid</option>
                        <option value="pending">Pending</option>
                        <option value="signed_up">Signed Up</option>
                      </select>
                    </div>
                  </div>

                  {/* Table with TableComponent */}
                  {(() => {
                    const columns: TableColumn<(typeof MOCK_REFERRALS)[0]>[] = [
                      {
                        id: "name",
                        header: "CONTACT NAME",
                        align: "left",
                        render: (item) => (
                          <span className="font-bold text-fg-max-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                            {item.name}
                          </span>
                        ),
                      },
                      {
                        id: "contact",
                        header: "EMAIL / PHONE",
                        align: "left",
                        render: (item) => <span className="text-fg-muted-alt2 font-mono text-xs">{item.contact}</span>,
                      },
                      {
                        id: "date",
                        header: "INVITED DATE",
                        align: "center",
                        render: (item) => <span className="text-fg-muted-alt2">{item.date}</span>,
                      },
                      {
                        id: "plan",
                        header: "PLAN",
                        align: "center",
                        render: (item) => (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-surface-muted-alt text-fg-secondary-alt border border-line-alt">
                            <PackageCheck className="w-3 h-3 text-[#4F8EF7]" /> {item.plan}
                          </span>
                        ),
                      },
                      {
                        id: "status",
                        header: "STATUS",
                        align: "center",
                        render: (item) => (
                          item.status === "paid" ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[rgba(22,163,74,0.10)] text-accent-green-fg-600-alt border border-accent-green-200/60">
                              <Check className="w-3 h-3 text-accent-green-fg-600-alt" /> Paid
                            </span>
                          ) : item.status === "pending" ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-warning-50 text-warning-fg-700 border border-warning-200/60">
                              Pending Approval
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-accent-indigo-50-alt2 text-[#4F8EF7] border border-primary-200/60">
                              Signed Up (Trial)
                            </span>
                          )
                        ),
                      },
                      {
                        id: "rate",
                        header: "COMMISSION RATE",
                        align: "right",
                        render: (item) => (
                          <span className="inline-flex items-center gap-1 font-bold text-fg-max-alt">
                            <span className="text-[#4F8EF7]">{item.rate} Rate</span>
                            {item.status === "paid" && <span className="text-fg-subtle-alt font-normal">(${item.reward.toFixed(2)})</span>}
                          </span>
                        ),
                      },
                    ];

                    const rowActions: TableRowAction<(typeof MOCK_REFERRALS)[0]>[] = [
                      {
                        label: "Share Referral",
                        icon: <Share2 className="w-3.5 h-3.5" />,
                        onClick: () => handleOpenShareDrawer(),
                      },
                      {
                        label: "Copy Invite Link",
                        icon: <Copy className="w-3.5 h-3.5" />,
                        onClick: () => handleCopyCurrentLink(),
                      },
                    ];

                    return (
                      <TableComponent
                        data={filteredReferrals}
                        columns={columns}
                        getRowId={(item) => item.id}
                        rowActions={rowActions}
                        selectedIds={selectedRows}
                        onSelectionChange={(ids) => setSelectedRows(new Set(Array.from(ids) as string[]))}
                        defaultRowsPerPage={20}
                        emptyMessage="No matching referral records found."
                      />
                    );
                  })()}
                </div>
              </div>
            )}
          </main>
      </div>

      <ReferralShareDrawer
        target={shareTarget}
        onClose={() => setShareTarget(null)}
        onSend={(payload) => {
          console.log("Referral share payload:", payload);
          // TODO: wire to actual send API
        }}
      />
    </div>
  );
}
