import React, { useState, useEffect } from "react";
import { Mic, Sparkles } from "lucide-react";
import AIAssistantPopup from "./AIAssistantPopup";
import AIScribePopup from "../scribe/AIScribePopup";
import TranscriptDetailDrawer from "../scribe/TranscriptDetailDrawer";
import { ScribeSession } from "../../../lib/scribeSessionStore";

export const OPEN_SCRIBE_DRAWER_EVENT = "open-scribe-drawer";
export const OPEN_AI_ASSISTANT_EVENT = "open-ai-assistant";

export default function AIAssistantCapsule() {
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [isNewConsultationOpen, setIsNewConsultationOpen] = useState(false);
  const [selectedDetailSession, setSelectedDetailSession] = useState<ScribeSession | null>(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);

  // Global listener for opening Scribe or AI Assistant from anywhere in the app
  useEffect(() => {
    const handleOpenScribe = () => {
      setIsNewConsultationOpen(true);
    };
    const handleOpenAssistant = () => {
      setIsAssistantOpen(true);
    };
    window.addEventListener(OPEN_SCRIBE_DRAWER_EVENT, handleOpenScribe);
    window.addEventListener(OPEN_AI_ASSISTANT_EVENT, handleOpenAssistant);
    return () => {
      window.removeEventListener(OPEN_SCRIBE_DRAWER_EVENT, handleOpenScribe);
      window.removeEventListener(OPEN_AI_ASSISTANT_EVENT, handleOpenAssistant);
    };
  }, []);

  return (
    <>
      {/* Mobile (<md): icon-only Scribe, same handler as the desktop Scribe button below (that button is unconditional) */}
      <button
        type="button"
        onClick={() => setIsNewConsultationOpen(true)}
        className="mtb-hit-seg md:hidden order-last inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-fg-secondary-alt hover:bg-surface-muted-alt active:scale-[0.96] transition-transform cursor-pointer"
        title="Start AI Scribe Consultation"
        aria-label="Scribe"
      >
        <Mic className="h-5 w-5" aria-hidden="true" />
      </button>

      {/* Mobile (<md): single icon-only AI Assistant button; same click behavior as below */}
      <button
        type="button"
        onClick={() => setIsAssistantOpen((prev) => !prev)}
        className="mtb-hit-seg md:hidden order-last inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-brand-fg active:scale-[0.96] transition-transform cursor-pointer"
        title={isAssistantOpen ? "Close AI Clinical Assistant" : "Open AI Clinical Assistant"}
        aria-label="AI Assistant"
      >
        <Sparkles className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>

      {/* ── Top Header AI Action Buttons (Crisp SaaS rectangular style) ── */}
      <div className="flex items-center gap-2 shrink-0 max-md:hidden" style={{ fontFamily: "Outfit, sans-serif" }}>
        {/* AI Scribe Button */}
        <button
          type="button"
          onClick={() => setIsNewConsultationOpen(true)}
          className="h-8 max-lg:h-10 max-lg:w-10 max-lg:justify-center max-lg:px-0 flex items-center gap-1.5 px-3 rounded-[8px] text-xs font-semibold text-fg-soft-alt bg-surface hover:bg-surface-subtle border border-line hover:border-line-strong shadow-2xs active:scale-[0.98] transition-all cursor-pointer"
          title="Start AI Scribe Consultation"
          aria-label="Start AI Scribe Consultation"
        >
          <Mic className="w-3.5 h-3.5 text-fg-soft-alt shrink-0" />
          <span className="tracking-tight max-lg:sr-only">Scribe</span>
        </button>

        {/* AI Assistant Button */}
        <button
          type="button"
          onClick={() => setIsAssistantOpen((prev) => !prev)}
          className={`app-ai-btn h-8 max-lg:h-10 max-lg:w-10 max-lg:justify-center max-lg:px-0 flex items-center gap-1.5 px-3.5 rounded-[8px] text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer ${
            isAssistantOpen
              ? "bg-emphasis text-fg-on-emphasis border border-emphasis shadow-xs ring-2 ring-emphasis/15"
              : "bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis border border-emphasis-soft-alt3 shadow-xs"
          }`}
          title={isAssistantOpen ? "Close AI Clinical Assistant" : "Open AI Clinical Assistant"}
          aria-label="AI Assistant"
        >
          <Sparkles className="w-3.5 h-3.5 text-fg-on-emphasis-muted shrink-0" />
          <span className="tracking-tight max-lg:sr-only">AI Assistant</span>
        </button>
      </div>

      {/* ── Draggable AI Assistant Popup Window ── */}
      <AIAssistantPopup
        isOpen={isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
        onOpenScribe={() => {
          setIsAssistantOpen(false);
          setIsNewConsultationOpen(true);
        }}
      />

      {/* ── Slim Draggable AI Scribe Popup Window ── */}
      <AIScribePopup
        isOpen={isNewConsultationOpen}
        onClose={() => setIsNewConsultationOpen(false)}
        initialStep="record"
        zIndex={2147483645}
        onSessionCreated={() => {
          window.dispatchEvent(new Event("scribe-store-updated"));
        }}
        onViewTranscript={(newSession) => {
          setIsNewConsultationOpen(false);
          setSelectedDetailSession(newSession);
          setIsDetailDrawerOpen(true);
        }}
      />

      {/* ── Scribe Transcript Detail Drawer ── */}
      <TranscriptDetailDrawer
        isOpen={isDetailDrawerOpen}
        onClose={() => setIsDetailDrawerOpen(false)}
        session={selectedDetailSession}
        zIndex={2147483645}
      />
    </>
  );
}
