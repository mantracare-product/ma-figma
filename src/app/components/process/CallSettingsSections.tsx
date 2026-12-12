import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { ChevronDown, ChevronUp, Info, Play } from "lucide-react";
import { Tooltip } from "../ui/Tooltip";
import { toast } from "sonner";
import { getActiveAIModels, AI_MODELS_STORE_EVENT, AIModelConfig } from "../../../lib/aiModelsStore";
import { getStoredVoices, VoiceConfigItem, VOICE_STORE_EVENT } from "../../../lib/useVoiceStore";
import PremiumSelect from "../ui/PremiumSelect";
import { COUNTRY_CODE_OPTIONS } from "../fields/FieldInputRenderer";

const COUNTRY_ALIASES: Record<string, string> = { USA: "US", US: "US", UK: "GB", UAE: "AE" };

/** Flag emoji for a voice's country (accepts a country name or a common short form). */
function getCountryFlag(country: string): string {
  const c = (country || "").trim();
  const iso = COUNTRY_ALIASES[c.toUpperCase()];
  const match = COUNTRY_CODE_OPTIONS.find(
    (o) => (iso && o.iso === iso) || o.name.toLowerCase() === c.toLowerCase() || o.iso === c.toUpperCase()
  );
  return match?.flag || "🌐";
}

const TONE_OPTIONS = ["Professional", "Friendly", "Empathetic", "Casual", "Persuasive", "Authoritative"].map((v) => ({ value: v, label: v }));
const STYLE_OPTIONS = ["Balanced", "Concise", "Detailed", "Warm", "Expressive"].map((v) => ({ value: v, label: v }));

/**
 * Shared call settings accordions used by the Trigger Call drawer and the Call Agent drawer:
 * Calling Hours, Call Duration, (Record Calls), Detect Voicemail, AI Model & Voice Settings, Call Retries Settings.
 */
export interface CallSettingsValue {
  callingHoursStart: string;
  callingHoursEnd: string;
  callDurationMinutes: number;
  hangupWindowMinutes: number;
  recordCalls?: boolean;
  detectVoicemail: boolean;
  aiModel: string;
  aiVoice: string;
  aiVoiceSpeed: number;
  aiTone: string;
  aiStyle: string;
  retryRulesEnabled: boolean;
  retryAttempts: number;
  retryDelay: number;
}

export interface CallSettingsSectionsProps {
  value: CallSettingsValue;
  onChange: (patch: Partial<CallSettingsValue>) => void;
  showRecordCalls?: boolean;
  showDetectVoicemail?: boolean;
  /** Tailwind class for the toggles' "on" colour. */
  toggleOnClass?: string;
}

export default function CallSettingsSections({
  value,
  onChange,
  showRecordCalls = false,
  showDetectVoicemail = true,
  toggleOnClass = "peer-checked:bg-primary-600",
}: CallSettingsSectionsProps) {
  const navigate = useNavigate();
  const [callingHoursDropdownOpen, setCallingHoursDropdownOpen] = useState(false);
  const [callDurationDropdownOpen, setCallDurationDropdownOpen] = useState(false);
  const [recordCallsDropdownOpen, setRecordCallsDropdownOpen] = useState(false);
  const [detectVoicemailDropdownOpen, setDetectVoicemailDropdownOpen] = useState(false);
  const [aiModelDropdownOpen, setAiModelDropdownOpen] = useState(false);
  const [retryRulesDropdownOpen, setRetryRulesDropdownOpen] = useState(false);

  const [activeAIModels, setActiveAIModels] = useState<AIModelConfig[]>(getActiveAIModels);
  const [configuredVoices, setConfiguredVoices] = useState<VoiceConfigItem[]>(getStoredVoices);
  const activeConfiguredVoices = useMemo(
    () => configuredVoices.filter((v) => (v.status === true || (v as any).status === "active") && v.clientEnabled !== false),
    [configuredVoices]
  );

  useEffect(() => {
    const handleVoiceUpdate = () => setConfiguredVoices(getStoredVoices());
    const handleModelUpdate = () => setActiveAIModels(getActiveAIModels());
    window.addEventListener(VOICE_STORE_EVENT, handleVoiceUpdate);
    window.addEventListener(AI_MODELS_STORE_EVENT, handleModelUpdate);
    window.addEventListener("storage", handleVoiceUpdate);
    window.addEventListener("storage", handleModelUpdate);
    return () => {
      window.removeEventListener(VOICE_STORE_EVENT, handleVoiceUpdate);
      window.removeEventListener(AI_MODELS_STORE_EVENT, handleModelUpdate);
      window.removeEventListener("storage", handleVoiceUpdate);
      window.removeEventListener("storage", handleModelUpdate);
    };
  }, []);

  const callingHoursStart = value.callingHoursStart;
  const setCallingHoursStart = (v: string) => onChange({ callingHoursStart: v });
  const callingHoursEnd = value.callingHoursEnd;
  const setCallingHoursEnd = (v: string) => onChange({ callingHoursEnd: v });
  const callDurationMinutes = value.callDurationMinutes;
  const setCallDurationMinutes = (v: number) => onChange({ callDurationMinutes: v });
  const hangupWindowMinutes = value.hangupWindowMinutes;
  const setHangupWindowMinutes = (v: number) => onChange({ hangupWindowMinutes: v });
  const recordCalls = Boolean(value.recordCalls);
  const setRecordCalls = (v: boolean) => onChange({ recordCalls: v });
  const detectVoicemail = value.detectVoicemail;
  const setDetectVoicemail = (v: boolean) => onChange({ detectVoicemail: v });
  const selectedAIModel = value.aiModel;
  const setSelectedAIModel = (v: string) => onChange({ aiModel: v });
  const stageVoice = value.aiVoice;
  const setStageVoice = (v: string) => onChange({ aiVoice: v });
  const stageVoiceSpeed = value.aiVoiceSpeed;
  const setStageVoiceSpeed = (v: number) => onChange({ aiVoiceSpeed: v });
  const stageTone = value.aiTone;
  const setStageTone = (v: string) => onChange({ aiTone: v });
  const stageStyle = value.aiStyle;
  const setStageStyle = (v: string) => onChange({ aiStyle: v });
  const retryRulesEnabled = value.retryRulesEnabled;
  const setRetryRulesEnabled = (v: boolean) => onChange({ retryRulesEnabled: v });
  const retryAttempts = value.retryAttempts;
  const setRetryAttempts = (v: number) => onChange({ retryAttempts: v });
  const retryDelay = value.retryDelay;
  const setRetryDelay = (v: number) => onChange({ retryDelay: v });

  return (
    <>
        {/* ── Calling Hours ── */}
        <div className="border border-line rounded-lg bg-surface">
          <button
            type="button"
            onClick={() => setCallingHoursDropdownOpen(!callingHoursDropdownOpen)}
            className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${
              callingHoursDropdownOpen ? "rounded-t-lg" : "rounded-lg"
            }`}
          >
            <span className="text-sm font-bold text-fg">Calling Hours</span>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-fg-muted">
                {callingHoursStart} – {callingHoursEnd}
              </span>
              {callingHoursDropdownOpen ? (
                <ChevronUp className="w-4 h-4 text-fg-subtle" />
              ) : (
                <ChevronDown className="w-4 h-4 text-fg-subtle" />
              )}
            </div>
          </button>

          {callingHoursDropdownOpen && (
            <div className="px-4 py-4 border-t border-line-subtle">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="flex items-center gap-1.5 text-[13px] font-medium text-fg-secondary mb-1.5">
                    <span>From</span>
                    <Tooltip content="Earliest daily time outbound calls can be placed" position="top">
                      <Info className="w-3.5 h-3.5 text-fg-subtle hover:text-fg-muted cursor-help" />
                    </Tooltip>
                  </label>
                  <input
                    type="time"
                    value={callingHoursStart}
                    onChange={(e) => setCallingHoursStart(e.target.value)}
                    className="w-full h-10 px-3 py-2 text-sm bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 text-fg"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-[13px] font-medium text-fg-secondary mb-1.5">
                    <span>To</span>
                    <Tooltip content="Latest daily time outbound calls can be placed" position="top">
                      <Info className="w-3.5 h-3.5 text-fg-subtle hover:text-fg-muted cursor-help" />
                    </Tooltip>
                  </label>
                  <input
                    type="time"
                    value={callingHoursEnd}
                    onChange={(e) => setCallingHoursEnd(e.target.value)}
                    className="w-full h-10 px-3 py-2 text-sm bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 text-fg"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Call Duration ── */}
        <div className="border border-line rounded-lg bg-surface">
          <button
            type="button"
            onClick={() => setCallDurationDropdownOpen(!callDurationDropdownOpen)}
            className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${
              callDurationDropdownOpen ? "rounded-t-lg" : "rounded-lg"
            }`}
          >
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-fg">Call Duration</span>
              <Tooltip content="Set the maximum call length and when the AI should start wrapping up the conversation." position="top">
                <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
              </Tooltip>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-fg-muted">
                {callDurationMinutes} min
              </span>
              {callDurationDropdownOpen ? (
                <ChevronUp className="w-4 h-4 text-fg-subtle" />
              ) : (
                <ChevronDown className="w-4 h-4 text-fg-subtle" />
              )}
            </div>
          </button>

          {callDurationDropdownOpen && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="flex items-center gap-1.5 text-[13px] font-medium text-fg-secondary mb-1.5">
                    <span>Call duration (min)</span>
                    <Tooltip content="Maximum call duration allowed before the call automatically wraps up." position="top">
                      <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                    </Tooltip>
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={callDurationMinutes}
                    onChange={(e) => {
                      const val = Math.max(1, parseInt(e.target.value) || 1);
                      setCallDurationMinutes(val);
                      if (hangupWindowMinutes >= val) {
                        setHangupWindowMinutes(Math.max(1, val - 1));
                      }
                    }}
                    className="w-full h-10 px-3 py-2 text-sm bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 text-fg"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-[13px] font-medium text-fg-secondary mb-1.5">
                    <span>Hangup window</span>
                    <Tooltip content="During the last X minutes of total call duration, the AI proactively wraps up gracefully." position="top">
                      <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                    </Tooltip>
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-fg-muted whitespace-nowrap">Last</span>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, callDurationMinutes - 1)}
                      value={hangupWindowMinutes}
                      onChange={(e) => {
                        const val = Math.max(1, parseInt(e.target.value) || 1);
                        if (val >= callDurationMinutes) {
                          toast.error(`Hangup window must be less than call duration (${callDurationMinutes} min)`);
                          return;
                        }
                        setHangupWindowMinutes(val);
                      }}
                      className="flex-1 h-10 px-3 py-2 text-sm bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 text-fg"
                    />
                    <span className="text-xs text-fg-muted whitespace-nowrap">
                      {hangupWindowMinutes === 1 ? "min" : "mins"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {showRecordCalls && (<>
        {/* ── Record Calls ── */}
        <div className="border border-line rounded-lg bg-surface">
          <button
            type="button"
            onClick={() => setRecordCallsDropdownOpen(!recordCallsDropdownOpen)}
            className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${
              recordCallsDropdownOpen ? "rounded-t-lg" : "rounded-lg"
            }`}
          >
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-fg">Record Calls</span>
              <Tooltip content="Enable automated audio recording and AI transcription for calls in this stage." position="top">
                <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
              </Tooltip>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-fg-muted">
                {recordCalls ? "On" : "Off"}
              </span>
              {recordCallsDropdownOpen ? (
                <ChevronUp className="w-4 h-4 text-fg-subtle" />
              ) : (
                <ChevronDown className="w-4 h-4 text-fg-subtle" />
              )}
            </div>
          </button>

          {recordCallsDropdownOpen && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-3">
              <div className="flex items-center justify-between h-10 px-3 rounded-lg border border-line bg-surface-subtle/50">
                <label className="flex items-center gap-1.5 text-[13px] font-medium text-fg-secondary cursor-pointer">
                  <span>Enable call recording</span>
                  <Tooltip content="Audio recordings and transcripts are saved securely with the contact record. Ensure compliance with local call recording laws." position="top">
                    <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                  </Tooltip>
                </label>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={recordCalls}
                    onChange={(e) => setRecordCalls(e.target.checked)}
                  />
                  <div className={`w-9 h-5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all ${toggleOnClass} cursor-pointer`} />
                </label>
              </div>
            </div>
          )}
        </div>
        </>)}

        {showDetectVoicemail && (<>
        {/* ── Detect Voicemail ── */}
        <div className="border border-line rounded-lg bg-surface">
          <button
            type="button"
            onClick={() => setDetectVoicemailDropdownOpen(!detectVoicemailDropdownOpen)}
            className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${
              detectVoicemailDropdownOpen ? "rounded-t-lg" : "rounded-lg"
            }`}
          >
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-fg">Detect Voicemail</span>
              <Tooltip content="Detect answering machines or voicemail inboxes and take appropriate actions." position="top">
                <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
              </Tooltip>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-fg-muted">
                {detectVoicemail ? "On" : "Off"}
              </span>
              {detectVoicemailDropdownOpen ? (
                <ChevronUp className="w-4 h-4 text-fg-subtle" />
              ) : (
                <ChevronDown className="w-4 h-4 text-fg-subtle" />
              )}
            </div>
          </button>

          {detectVoicemailDropdownOpen && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-3">
              <div className="flex items-center justify-between h-10 px-3 rounded-lg border border-line bg-surface-subtle/50">
                <label className="flex items-center gap-1.5 text-[13px] font-medium text-fg-secondary cursor-pointer">
                  <span>Enable voicemail detection</span>
                  <Tooltip content="Allows AI to detect answering machine greetings and disconnect or leave a voice note." position="top">
                    <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                  </Tooltip>
                </label>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={detectVoicemail}
                    onChange={(e) => setDetectVoicemail(e.target.checked)}
                  />
                  <div className={`w-9 h-5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all ${toggleOnClass} cursor-pointer`} />
                </label>
              </div>
            </div>
          )}
        </div>
        </>)}

        {/* ── AI Model & Voice Settings ── */}
        <div className="border border-line rounded-lg bg-surface">
          <button
            type="button"
            onClick={() => setAiModelDropdownOpen(!aiModelDropdownOpen)}
            className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${
              aiModelDropdownOpen ? "rounded-t-lg" : "rounded-lg"
            }`}
          >
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-fg">AI Model & Voice Settings</span>
              <Tooltip content="Fine-tune the AI agent's LLM model, voice profile, speed, tone, and conversational style." position="top">
                <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
              </Tooltip>
            </div>
            {aiModelDropdownOpen ? (
              <ChevronUp className="w-4 h-4 text-fg-subtle" />
            ) : (
              <ChevronDown className="w-4 h-4 text-fg-subtle" />
            )}
          </button>

          {aiModelDropdownOpen && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-4">
              {/* 1. AI Model */}
              <div>
                <label className="flex items-center gap-1.5 text-[13px] font-medium text-fg-secondary mb-1.5">
                  <span>AI model</span>
                  <Tooltip content="Select the underlying LLM that powers conversational logic." position="top">
                    <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                  </Tooltip>
                </label>
                <select
                  value={selectedAIModel}
                  onChange={(e) => {
                    if (e.target.value === "__view_more_models__") {
                      navigate("/settings?tab=voice-config&sub=models");
                      return;
                    }
                    setSelectedAIModel(e.target.value);
                  }}
                  className="w-full h-10 px-3 py-2 bg-surface border border-line rounded-lg text-sm text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-colors cursor-pointer"
                >
                  {activeAIModels.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name} ({m.provider})
                    </option>
                  ))}
                  <option disabled value="">──────────</option>
                  <option value="__view_more_models__" className="text-primary-fg-600 font-semibold">
                    Choose from library →
                  </option>
                </select>
              </div>

              {/* 2. Voice Engine */}
              <div>
                <label className="flex items-center gap-1.5 text-[13px] font-medium text-fg-secondary mb-1.5">
                  <span>Voice engine</span>
                  <Tooltip content="Select synthesized voice profile and test audio preview." position="top">
                    <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                  </Tooltip>
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <PremiumSelect
                      ariaLabel="Voice"
                      value={stageVoice}
                      placeholder="Select voice..."
                      options={[
                        ...activeConfiguredVoices.map((v) => ({
                          value: v.name,
                          label: `${getCountryFlag(v.country)} ${v.name} (${v.gender})`,
                        })),
                        { value: "__view_more_voices__", label: "Choose from library →" },
                      ]}
                      onChange={(val) => {
                        if (val === "__view_more_voices__") {
                          navigate("/settings?tab=voice-config&sub=voices");
                          return;
                        }
                        setStageVoice(val);
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      toast.success(`Playing preview for ${stageVoice || "Nova"}...`);
                      if ("speechSynthesis" in window) {
                        window.speechSynthesis.cancel();
                        const utterance = new SpeechSynthesisUtterance("Hello! This is how your AI voice sounds.");
                        utterance.rate = stageVoiceSpeed;
                        window.speechSynthesis.speak(utterance);
                      }
                    }}
                    className="h-10 inline-flex items-center gap-1.5 px-3 border border-line hover:bg-surface-subtle rounded-lg text-xs font-semibold text-fg-secondary transition-colors cursor-pointer shrink-0"
                  >
                    <Play className="w-3 h-3 text-fg-muted" />
                    <span>Test</span>
                  </button>
                </div>
              </div>

              {/* 3. Speech Speed */}
              <div className="space-y-2 border border-line rounded-lg bg-surface px-4 py-4">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-[13px] font-medium text-fg-secondary">
                    <span>Speech speed</span>
                    <Tooltip content="Adjust the cadence and pacing of AI speech output." position="top">
                      <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                    </Tooltip>
                  </label>
                  <span className="text-xs font-medium text-fg-muted">
                    {stageVoiceSpeed.toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="1.5"
                  step="0.1"
                  value={stageVoiceSpeed}
                  onChange={(e) => setStageVoiceSpeed(parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-surface-strong rounded-lg appearance-none cursor-pointer accent-primary-600"
                />
                <div className="flex items-center justify-between text-[10px] font-medium text-fg-subtle">
                  <span>Slow (0.5x)</span>
                  <span>Natural (1.0x)</span>
                  <span>Fast (1.5x)</span>
                </div>
              </div>

              {/* 4. Tone & 5. Style */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="flex items-center gap-1.5 text-[13px] font-medium text-fg-secondary mb-1.5">
                    <span>Tone</span>
                    <Tooltip content="Set the emotional tone and demeanor of the AI agent during conversations." position="top">
                      <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                    </Tooltip>
                  </label>
                  <PremiumSelect ariaLabel="Tone" value={stageTone} options={TONE_OPTIONS} onChange={setStageTone} />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-[13px] font-medium text-fg-secondary mb-1.5">
                    <span>Style</span>
                    <Tooltip content="Define how verbose or concise the AI's verbal responses should be." position="top">
                      <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                    </Tooltip>
                  </label>
                  <PremiumSelect ariaLabel="Style" value={stageStyle} options={STYLE_OPTIONS} onChange={setStageStyle} />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Call Retries Settings ── */}
        <div className="border border-line rounded-lg bg-surface">
          <button
            type="button"
            onClick={() => setRetryRulesDropdownOpen(!retryRulesDropdownOpen)}
            className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${
              retryRulesDropdownOpen ? "rounded-t-lg" : "rounded-lg"
            }`}
          >
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-fg">Call Retries Settings</span>
              <Tooltip content="Automatically retry calling if the call fails." position="top">
                <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
              </Tooltip>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-fg-muted">
                {retryRulesEnabled ? "On" : "Off"}
              </span>
              {retryRulesDropdownOpen ? (
                <ChevronUp className="w-4 h-4 text-fg-subtle" />
              ) : (
                <ChevronDown className="w-4 h-4 text-fg-subtle" />
              )}
            </div>
          </button>

          {retryRulesDropdownOpen && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-4">
              <div className="flex items-center justify-between h-10 px-3 rounded-lg border border-line bg-surface-subtle/50">
                <label className="flex items-center gap-1.5 text-[13px] font-medium text-fg-secondary cursor-pointer">
                  <span>Enable retry rules</span>
                  <Tooltip content="If call fails, automatically retry calling based on rules configured below." position="top">
                    <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                  </Tooltip>
                </label>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={retryRulesEnabled}
                    onChange={(e) => setRetryRulesEnabled(e.target.checked)}
                  />
                  <div className={`w-9 h-5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all ${toggleOnClass} cursor-pointer`} />
                </label>
              </div>

              {retryRulesEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[13px] font-medium text-fg-secondary mb-1.5">
                      Retry attempts
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={retryAttempts}
                      onChange={(e) => setRetryAttempts(parseInt(e.target.value) || 1)}
                      className="w-full h-10 px-3 py-2 bg-surface border border-line rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 text-fg"
                    />
                  </div>

                  <div>
                    <label className="block text-[13px] font-medium text-fg-secondary mb-1.5">
                      Delay between retries (min)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={retryDelay}
                      onChange={(e) => setRetryDelay(parseInt(e.target.value) || 1)}
                      className="w-full h-10 px-3 py-2 bg-surface border border-line rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 text-fg"
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
    </>
  );
}
