import React from "react";
import { Hand } from "lucide-react";

export interface SupportChatMessageBubbleProps {
  text: string;
  timestamp: string;
  isSystem?: boolean;
  isOutgoing?: boolean;
  senderLabel?: string;
  offerTicketAction?: boolean;
  onOfferTicketClick?: () => void;
}

export default function SupportChatMessageBubble({
  text,
  timestamp,
  isSystem = false,
  isOutgoing = false,
  senderLabel,
  offerTicketAction = false,
  onOfferTicketClick,
}: SupportChatMessageBubbleProps) {
  return (
    <div
      className={`flex flex-col ${
        isSystem ? "items-center" : isOutgoing ? "items-end" : "items-start"
      }`}
    >
      {isSystem ? (
        <span className="px-3 py-1 rounded-full bg-slate-200/70 text-slate-600 text-[11px] font-medium">
          {text}
        </span>
      ) : (
        <>
          {senderLabel && (
            <span className="text-[10px] font-semibold text-slate-500 mb-0.5 px-1">
              {senderLabel}
            </span>
          )}
          <div
            className={`text-xs px-3.5 py-2.5 rounded-2xl max-w-[88%] leading-relaxed ${
              isOutgoing
                ? "bg-[#182230] text-white rounded-tr-xs shadow-xs"
                : "bg-white dark:bg-zinc-800 border border-slate-200/90 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 rounded-tl-xs shadow-xs whitespace-pre-line"
            }`}
          >
            {text}
          </div>
          {offerTicketAction && onOfferTicketClick && (
            <button
              type="button"
              onClick={onOfferTicketClick}
              className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1456f0] hover:bg-[#1046c8] text-white text-[11px] font-semibold cursor-pointer"
            >
              <Hand className="w-3 h-3" />
              <span>Raise a support ticket</span>
            </button>
          )}
          <span className="text-[10px] text-slate-400 mt-1 px-1 tabular-nums">{timestamp}</span>
        </>
      )}
    </div>
  );
}
