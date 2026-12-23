import React, { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router";
import PageHeader from "../../components/layout/PageHeader";
import AdminSupportTickets from "./AdminSupportTickets";
import AdminSupportChats from "./AdminSupportChats";
import AdminIntegrationRequests from "./AdminIntegrationRequests";
import {
  INTEGRATION_REQUESTS_EVENT,
  countNewIntegrationRequests,
} from "../../../lib/integrationRequestsStore";

type SupportTab = "tickets" | "chats" | "integration-requests";

export default function AdminSupport() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [newRequestCount, setNewRequestCount] = useState(() =>
    countNewIntegrationRequests()
  );

  useEffect(() => {
    const update = () => setNewRequestCount(countNewIntegrationRequests());
    update();
    window.addEventListener(INTEGRATION_REQUESTS_EVENT, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(INTEGRATION_REQUESTS_EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);

  const resolveTabFromUrl = (): SupportTab => {
    const q = searchParams.get("tab");
    if (q === "chats") return "chats";
    if (q === "integration-requests" || q === "requests") return "integration-requests";
    if (q === "tickets") return "tickets";
    if (location.pathname.endsWith("/chats")) return "chats";
    if (location.pathname.endsWith("/integration-requests")) return "integration-requests";
    return "tickets";
  };

  const activeTab = resolveTabFromUrl();

  const handleTabChange = (next: SupportTab) => {
    setSearchParams((prev) => {
      const updated = new URLSearchParams(prev);
      updated.set("tab", next);
      return updated;
    });
  };

  const tabs: Array<{ id: SupportTab; label: string; badge?: number }> = [
    { id: "tickets", label: "Tickets" },
    { id: "chats", label: "Chats" },
    { id: "integration-requests", label: "Int. Requests", badge: newRequestCount },
  ];

  const supportSwitcher = (
    <div className="inline-flex items-center p-0.5 bg-surface-muted-alt/80 border border-line-alt/80 rounded-xl gap-0.5 shrink-0">
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleTabChange(tab.id)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              isActive
                ? "bg-surface text-fg shadow-2xs border border-line-alt/60"
                : "text-fg-tertiary hover:text-fg"
            }`}
          >
            <span>{tab.label}</span>
            {tab.badge && tab.badge > 0 ? (
              <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-accent-rose-500 text-fg-on-emphasis text-[10px] font-bold flex items-center justify-center tabular-nums">
                {tab.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas">
      <PageHeader
        title="Support"
        subtitle="Manage support tickets, live support chats, and integration requests across all organizations."
      />

      {activeTab === "tickets" && (
        <AdminSupportTickets embedded supportSwitcher={supportSwitcher} />
      )}
      {activeTab === "chats" && (
        <AdminSupportChats embedded supportSwitcher={supportSwitcher} />
      )}
      {activeTab === "integration-requests" && (
        <AdminIntegrationRequests embedded supportSwitcher={supportSwitcher} />
      )}
    </div>
  );
}
