import React, { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import maLogo from "@/imports/ma_logo-1.png";
import mantraPracticeLogo from "@/imports/MantraPractice-logo.webp";
import { MiraMascot } from "@/app/components/MiraMascot";
import WordRevealHeading from "./WordRevealHeading";
import "./authShell.css";

export type EntryBrandSource = "mantra_assist" | "mantra_practice" | string;

export function getStoredEntrySource(): EntryBrandSource {
  try {
    return localStorage.getItem("signup_entry_source") || "mantra_assist";
  } catch {
    return "mantra_assist";
  }
}

export interface AuthStepItem {
  id: string;
  label: string;
  hint: string;
  clickable?: boolean;
}

export function getAuthFlowSteps(): AuthStepItem[] {
  return [
    { id: "organization", label: "Organization", hint: "Tell us about your clinic", clickable: true },
    { id: "location", label: "Location", hint: "Where patients find you", clickable: true },
    { id: "services", label: "Services", hint: "What your team provides", clickable: true },
    { id: "knowledge_base", label: "Knowledge base", hint: "Documents your AI learns from", clickable: true },
  ];
}

export interface AuthShellProps {
  children: React.ReactNode;
  cardFooter?: React.ReactNode;
  title?: string;
  entrySource?: EntryBrandSource;
  showMiraAndHeading?: boolean;
  showLogo?: boolean;
  showFooter?: boolean;
  showCard?: boolean;
  maxWidth?: string;
  steps?: AuthStepItem[];
  currentStepIndex?: number;
  onStepClick?: (stepId: string, index: number) => void;
}

export const AuthShell: React.FC<AuthShellProps> = ({
  children,
  cardFooter,
  title = "",
  entrySource,
  showMiraAndHeading = true,
  showLogo = true,
  showFooter = true,
  showCard = true,
  maxWidth,
  steps,
  currentStepIndex,
  onStepClick,
}) => {
  const resolvedSource = entrySource || getStoredEntrySource();
  const isMantraPractice = resolvedSource === "mantra_practice";

  const prevTitleRef = useRef(title);
  const [revealKey, setRevealKey] = useState(0);

  useEffect(() => {
    if (prevTitleRef.current !== title) {
      prevTitleRef.current = title;
      setRevealKey((k) => k + 1);
    }
  }, [title]);

  const wordCount = title.trim() ? title.trim().split(/\s+/).length : 0;
  const fieldsDelayMs = wordCount * 55 + 120;
  const keyframeName = revealKey % 2 === 0 ? "rise-a" : "rise-b";

  const hasStepper = Boolean(steps && steps.length > 0 && currentStepIndex !== undefined);
  const activeStepItem =
    hasStepper && steps && currentStepIndex !== undefined ? steps[currentStepIndex] : null;

  return (
    <div className="ma-auth-shell">
      <div className="ma-auth-column" style={maxWidth ? { maxWidth } : undefined}>
        {showLogo && (
          <div className="ma-auth-logo-wrap">
            <img
              src={isMantraPractice ? mantraPracticeLogo : maLogo}
              alt={isMantraPractice ? "MantraPractice" : "MantraAssist"}
              className="ma-auth-logo-img"
            />
            {isMantraPractice && (
              <span className="ma-auth-powered">Powered by MantraAssist</span>
            )}
          </div>
        )}

        {showMiraAndHeading && (
          <div className="ma-mira-row">
            <MiraMascot size={52} animation="idle" />
            <WordRevealHeading title={title} />
          </div>
        )}

        <div className="ma-auth-stage">
          {showCard ? (
            <>
              {hasStepper && activeStepItem && steps && currentStepIndex !== undefined && (
                <div className="ma-auth-mobile-step">
                  Step {currentStepIndex + 1} of {steps.length} · {activeStepItem.label}
                </div>
              )}

              <div className="ma-auth-card-wrapper">
                {hasStepper && steps && currentStepIndex !== undefined && (
                  <nav className="ma-auth-stepper" aria-label="Setup steps">
                    <ol className="ma-auth-stepper-list">
                      {steps.map((s, idx) => {
                        const isDone = idx < currentStepIndex;
                        const isCurrent = idx === currentStepIndex;
                        const isUpcoming = idx > currentStepIndex;
                        const isLast = idx === steps.length - 1;
                        const canClick = Boolean(isDone && s.clickable && onStepClick);

                        return (
                          <li
                            key={s.id}
                            className="ma-auth-stepper-item"
                            aria-current={isCurrent ? "step" : undefined}
                          >
                            <span className="sr-only">
                              {isDone ? "completed" : isUpcoming ? "upcoming" : "current"}
                            </span>

                            <div className="ma-auth-stepper-rail">
                              <span
                                className={`ma-auth-stepper-marker ${
                                  isDone
                                    ? "is-done"
                                    : isCurrent
                                      ? "is-current"
                                      : "is-upcoming"
                                }`}
                              >
                                {isDone ? (
                                  <Check className="w-3 h-3 text-fg-on-emphasis" strokeWidth={2.5} />
                                ) : isCurrent ? (
                                  <span className="ma-auth-stepper-dot" />
                                ) : null}
                              </span>
                              {!isLast && (
                                <span
                                  className={`ma-auth-stepper-line ${
                                    isDone ? "is-done" : "is-upcoming"
                                  }`}
                                />
                              )}
                            </div>

                            <div className="ma-auth-stepper-text">
                              {canClick ? (
                                <button
                                  type="button"
                                  onClick={() => onStepClick?.(s.id, idx)}
                                  className="ma-auth-stepper-label is-done is-clickable"
                                >
                                  {s.label}
                                </button>
                              ) : (
                                <span
                                  className={`ma-auth-stepper-label ${
                                    isDone
                                      ? "is-done"
                                      : isCurrent
                                        ? "is-current"
                                        : "is-upcoming"
                                  }`}
                                >
                                  {s.label}
                                </span>
                              )}
                              {isCurrent && s.hint && (
                                <span className="ma-auth-stepper-hint">{s.hint}</span>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </nav>
                )}

                <div className="ma-auth-card">
                  <div className="ma-auth-card-body">
                    <div
                      key={currentStepIndex !== undefined ? `step-${currentStepIndex}` : "step-static"}
                      className="ma-auth-step-content"
                    >
                      {children}
                    </div>
                  </div>
                  {cardFooter && (
                    <div className="ma-auth-card-footer">{cardFooter}</div>
                  )}
                </div>
              </div>
            </>
          ) : (
            children
          )}
        </div>
      </div>

      {showFooter && (
        <footer className="ma-auth-footer">
          <button type="button">English</button>
          <span>·</span>
          <button type="button">Accessibility</button>
          <span>·</span>
          <button type="button">Privacy</button>
        </footer>
      )}
    </div>
  );
};

export default AuthShell;
