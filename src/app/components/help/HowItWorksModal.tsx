import React, { ReactNode, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Play, CheckCircle2, X } from "lucide-react";
import { useNavigate, useLocation } from "react-router";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { getAdminHowItWorksOverride } from "../../../lib/howItWorksStore";

interface HowItWorksModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;              // e.g. "How Appointments Works"
  videoUrl?: string;           // optional embed src; falls back to placeholder
  thumbnailUrl?: string;       // optional thumbnail image shown before playing
  summary: string;             // 1-2 sentence plain-language overview
  bullets?: string[];          // 3-5 short "what you can do here" bullets
  guideUrl?: string;           // link to a full written guide (opens in new tab or route)
  extraFooterButtons?: ReactNode;
}

export function HowItWorksModal({
  isOpen,
  onClose,
  title,
  videoUrl,
  thumbnailUrl,
  summary,
  bullets = [],
  guideUrl,
  extraFooterButtons,
}: HowItWorksModalProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [isVideoFullView, setIsVideoFullView] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setIsVideoFullView(false);
    }
  }, [isOpen]);

  const override = getAdminHowItWorksOverride(title, location.pathname);
  const effectiveTitle = override ? override.title : title;
  const rawVideoUrl = override ? override.videoUrl : videoUrl;
  const effectiveThumbnailUrl = override ? override.thumbnailUrl : thumbnailUrl;
  const effectiveSummary = override ? override.description : summary;
  const effectiveBullets = override ? override.bullets || [] : bullets;
  const effectiveGuideUrl = override ? override.resourceLink : guideUrl;

  const normalizeEmbedUrl = (url?: string) => {
    if (!url) return undefined;
    const ytWatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]+)/i);
    if (ytWatch?.[1]) return `https://www.youtube.com/embed/${ytWatch[1]}?autoplay=1`;
    return url;
  };
  const effectiveVideoUrl = normalizeEmbedUrl(rawVideoUrl);
  const isDirectVideoFile = Boolean(
    effectiveVideoUrl && /\.(mp4|webm|ogg)(\?.*)?$/i.test(effectiveVideoUrl)
  );

  const handleOpenGuide = () => {
    if (!effectiveGuideUrl) return;
    if (/^https?:\/\//i.test(effectiveGuideUrl)) {
      window.open(effectiveGuideUrl, "_blank", "noopener,noreferrer");
      return;
    }
    onClose();
    navigate(effectiveGuideUrl, { state: { from: location.pathname } });
  };

  const footer = (
    <div className="flex items-center justify-between w-full">
      {effectiveGuideUrl ? (
        <button
          type="button"
          onClick={handleOpenGuide}
          className="text-sm font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1.5 bg-transparent border-none p-0 cursor-pointer"
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          View Detailed Guide →
        </button>
      ) : (
        <div />
      )}
      <div className="flex items-center gap-2">
        {extraFooterButtons}
        <Button onClick={onClose} variant="primary" size="sm">
          Got it
        </Button>
      </div>
    </div>
  );

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} title={effectiveTitle} footer={footer} maxWidth="xl">
        {/* Full-Width 16:9 Video / Thumbnail Area */}
        <div className="w-full aspect-video bg-[#0F172A]/5 rounded-xl flex items-center justify-center border border-[#E2E8F0] overflow-hidden relative group">
          {effectiveVideoUrl ? (
            <button
              type="button"
              onClick={() => setIsVideoFullView(true)}
              className="w-full h-full relative flex items-center justify-center cursor-pointer bg-slate-900"
              aria-label={`Play ${effectiveTitle} video`}
            >
              {effectiveThumbnailUrl ? (
                <img
                  src={effectiveThumbnailUrl}
                  alt={effectiveTitle}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex flex-col items-center justify-center text-white/80">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Video Tutorial
                  </span>
                  <span className="text-sm font-bold text-white mt-1">{effectiveTitle}</span>
                </div>
              )}

              {/* Centered Play Button Overlay */}
              <div className="absolute inset-0 bg-black/25 group-hover:bg-black/35 transition-colors flex items-center justify-center">
                <div className="w-16 h-16 rounded-full bg-white/95 group-hover:scale-105 transition-transform shadow-xl flex items-center justify-center text-[#1456f0]">
                  <Play className="w-7 h-7 fill-current ml-0.5" />
                </div>
              </div>
            </button>
          ) : effectiveThumbnailUrl ? (
            <img
              src={effectiveThumbnailUrl}
              alt={effectiveTitle}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="text-center p-6">
              <Play className="w-12 h-12 mx-auto mb-2 text-[#64748B] opacity-80" />
              <p className="font-semibold text-sm text-[#475569]" style={{ fontFamily: "DM Sans, sans-serif" }}>
                Video tutorial placeholder
              </p>
              <p className="text-xs text-[#64748B] mt-1" style={{ fontFamily: "Outfit, sans-serif" }}>
                Embedded video would appear here
              </p>
            </div>
          )}
        </div>
      </Modal>

      {/* Full-Page Theater Video Player */}
      {isOpen && isVideoFullView && effectiveVideoUrl &&
        createPortal(
          <div
            className="fixed inset-0 z-[10050] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
            onClick={() => setIsVideoFullView(false)}
          >
            <button
              type="button"
              onClick={() => setIsVideoFullView(false)}
              className="fixed top-4 right-4 z-[10051] p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
              aria-label="Close video player"
            >
              <X className="w-5 h-5" />
            </button>

            <div
              className="w-full max-w-6xl aspect-video rounded-xl overflow-hidden bg-black shadow-2xl border border-white/10"
              onClick={(e) => e.stopPropagation()}
            >
              {isDirectVideoFile ? (
                <video
                  src={effectiveVideoUrl}
                  controls
                  autoPlay
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <iframe
                  src={effectiveVideoUrl}
                  title={effectiveTitle}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

interface HowItWorksButtonProps {
  label: string;
  onClick: () => void;
}

export function HowItWorksButton({ label, onClick }: HowItWorksButtonProps) {
  const location = useLocation();
  if (location.pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 text-xs font-semibold text-[#1E293B] hover:text-[#0F172A] shadow-2xs active:scale-[0.98] transition-all cursor-pointer shrink-0"
      style={{ fontFamily: "Outfit, sans-serif" }}
    >
      <Play className="w-3 h-3 fill-current" />
      <span>{label}</span>
    </button>
  );
}
