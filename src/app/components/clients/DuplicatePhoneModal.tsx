import React, { useState, useEffect } from "react";
import { Info, X } from "lucide-react";
import type { Client } from "../../../lib/clientsStore";

interface DuplicatePhoneModalProps {
  isOpen: boolean;
  matches: Client[];
  relation?: string;
  onRelationChange?: (relation: string) => void;
  onClose: () => void;
  onSelectExisting?: (client: Client) => void;
  onConfirmAddNew: (linkedTo?: Client) => void;
}

export default function DuplicatePhoneModal({
  isOpen,
  matches,
  onClose,
  onConfirmAddNew,
}: DuplicatePhoneModalProps) {
  const [selectedMatchId, setSelectedMatchId] = useState<string>("");

  useEffect(() => {
    if (isOpen && matches.length > 0) {
      setSelectedMatchId(matches[0].id);
    }
  }, [isOpen, matches]);

  if (!isOpen) return null;

  const selectedMatch = matches.find((m) => m.id === selectedMatchId) || matches[0];

  return (
    <div
      className="fixed inset-0 z-[1200] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl p-6 sm:p-7 space-y-5 animate-in zoom-in-95 duration-150"
        style={{ fontFamily: "Outfit, sans-serif" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900 leading-snug">
              Contact already exists on this phone
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
              {matches.length === 1
                ? "An existing contact shares this phone number. You can link this new contact to it or use a different phone number."
                : `${matches.length} contacts share this phone number. Select one to link this new contact to it, or use a different phone number.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Existing Contact(s) Summary Box */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2 max-h-44 overflow-y-auto">
          {matches.map((match) => {
            const isSelected = match.id === selectedMatch?.id;
            return (
              <button
                key={match.id}
                type="button"
                onClick={() => setSelectedMatchId(match.id)}
                className={`w-full text-left flex items-center gap-3 p-2 rounded-xl transition-colors cursor-pointer ${
                  matches.length > 1 && isSelected
                    ? "bg-white border border-slate-300 shadow-2xs"
                    : "hover:bg-white/70"
                }`}
              >
                <Info className="w-4 h-4 text-slate-400 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 truncate">{match.name}</span>
                    <span className="text-[10px] font-mono text-slate-500 bg-white px-1.5 py-0.5 rounded border border-slate-200">
                      {match.id}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {match.phone} {match.email ? `· ${match.email}` : ""}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Stacked Vertical CTAs: Link to this contact, Use another number, Cancel */}
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={() => onConfirmAddNew(selectedMatch)}
            className="w-full h-11 px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
          >
            {selectedMatch
              ? `Link to ${selectedMatch.name} & Create Contact`
              : "Link to this contact"}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#1456f0] text-xs sm:text-sm font-bold transition-colors cursor-pointer"
          >
            Use another phone number
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 text-xs sm:text-sm font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer text-center"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
