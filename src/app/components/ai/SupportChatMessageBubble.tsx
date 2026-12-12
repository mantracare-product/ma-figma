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
        <span className="px-3 py-1 rounded-full bg-surface-strong/70 text-fg-tertiary text-[11px] font-medium">
          {text}
        </span>
      ) : (
        <>
          {senderLabel && (
            <span className="text-[10px] font-semibold text-fg-muted mb-0.5 px-1">
              {senderLabel}
            </span>
          )}
          <div
            className={`text-xs px-3.5 py-2.5 rounded-2xl max-w-[88%] leading-relaxed ${
              isOutgoing
                ? "bg-emphasis-soft-alt5 text-fg-on-emphasis rounded-tr-xs shadow-xs"
                : "bg-surface dark:bg-emphasis-soft-alt4 border border-line/90 dark:border-emphasis-muted-alt2 text-fg-soft dark:text-fg-on-emphasis-muted-alt rounded-tl-xs shadow-xs whitespace-pre-line"
            }`}
          >
            {text}
          </div>
          {offerTicketAction && onOfferTicketClick && (
            <button
              type="button"
              onClick={onOfferTicketClick}
              className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand hover:bg-primary-800-alt text-fg-on-emphasis text-[11px] font-semibold cursor-pointer"
            >
              <Hand className="w-3 h-3" />
              <span>Raise a support ticket</span>
            </button>
          )}
          <span className="text-[10px] text-fg-subtle mt-1 px-1 tabular-nums">{timestamp}</span>
        </>
      )}
    </div>
  );
}
