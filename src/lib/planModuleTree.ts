/**
 * Plan Modules & Features tree (Module → Sub-module → Feature) with tri-state access.
 * Pure helpers (no storage / React) so they can be unit-tested.
 *
 * Raw state per node: "yes" | "no" | "inherit". Module rows are Yes/No only.
 * Effective value = explicit yes/no on the node, else the parent's effective value.
 * The legacy flat output (modules[] + moduleFeatures{}) is derived from effective values
 * so existing org-side gating keeps working.
 */

export type TriState = "yes" | "no" | "inherit";
export type ModuleAccessMap = Record<string, TriState>;

export interface ModuleTreeNode {
  key: string;
  label: string;
  level: 1 | 2 | 3 | 4; // 1 = module, 2 = sub-module/feature, 3 = category/feature, 4 = nested feature
  kind: "module" | "submodule" | "feature";
  children?: ModuleTreeNode[];
}

interface RegistryModule {
  id: string;
  name: string;
  features: string[];
}

interface SubmoduleGroupDef {
  id: string;
  label: string;
  features: string[];
  subgroups?: Array<{ id: string; label: string; features: string[] }>;
}

const DEFAULT_UNLOCKED_MODULES = [
  "overview",
  "clients",
  "process",
  "appointments",
  "services",
  "workflows",
  "settings",
];

/** Sub-module grouping for modules whose existing registry features map onto channels / settings. */
const SUBMODULE_GROUPS: Record<string, SubmoduleGroupDef[]> = {
  messaging: [
    { id: "whatsapp", label: "WhatsApp", features: ["Agent", "Templates"] },
    { id: "sms", label: "SMS", features: ["Agent", "Templates"] },
    { id: "email", label: "Email", features: ["Agent", "Templates"] },
    { id: "website", label: "Website", features: ["Channels", "Agent", "Templates"] },
    { id: "companion", label: "Companion", features: ["Settings", "New Group"] },
    { id: "team-chat", label: "Team Chat", features: ["New Group"] },
  ],
  settings: [
    { id: "organization", label: "Organization", features: [] },
    { id: "team", label: "Team", features: [] },
    { id: "sections-fields", label: "Sections / Fields", features: [] },
    {
      id: "integrations",
      label: "Integrations",
      features: [],
      subgroups: [
        {
          id: "telephony",
          label: "Telephony",
          features: [
            "Twilio",
            "Plivo",
            "VoiceLink",
            "Tata Tele",
            "Exotel",
            "Zadarma",
            "Other Provider",
            "Add number",
            "Buy number",
          ],
        },
        {
          id: "ehr",
          label: "EHR",
          features: ["Cliniko", "Healthie", "MantraCare", "Epic", "Athena Health"],
        },
        {
          id: "crm",
          label: "CRM / Data Source",
          features: [
            "Phorest",
            "Bitrix 24",
            "HubSpot",
            "Salesforce",
            "Custom API",
            "Custom Webhook",
          ],
        },
        {
          id: "mailbox",
          label: "Mailbox",
          features: ["Gmail", "Outlook", "Other (IMAP/SMTP)"],
        },
        {
          id: "sms",
          label: "SMS",
          features: ["Twilio SMS"],
        },
        {
          id: "marketing",
          label: "Marketing",
          features: ["Meta Lead Ads", "WhatsApp Business"],
        },
      ],
    },
    { id: "ai-voices-models", label: "AI Voices / Models", features: [] },
    { id: "ai-receptionist", label: "AI Receptionist", features: [] },
    { id: "audit-logs", label: "Audit Logs", features: [] },
    { id: "notifications", label: "Notifications", features: [] },
    { id: "billing", label: "Billing", features: [] },
  ],
};

/** Full catalog of modules & features for CMS targeting (includes default-enabled modules). */
export const FULL_CMS_MODULE_REGISTRY: RegistryModule[] = [
  { id: "overview", name: "Overview", features: [] },
  { id: "clients", name: "Contacts", features: ["Import via CSV", "Import via webhook"] },
  { id: "telephony", name: "Call", features: ["Schedule call", "Import via CSV", "Add number", "Buy number"] },
  { id: "messaging", name: "Chats", features: ["Agent", "Templates", "Channels", "Settings", "New Group"] },
  { id: "process", name: "Process", features: ["Import"] },
  { id: "tasks", name: "Task", features: ["Create task"] },
  { id: "appointments", name: "Appointment", features: [] },
  { id: "scribe", name: "AI Scribe", features: ["Notes Templates"] },
  { id: "services", name: "Product Service", features: [] },
  { id: "billing", name: "Invoice", features: [] },
  { id: "claims", name: "Insurance & Claims", features: [] },
  { id: "reports", name: "Reports", features: [] },
  { id: "workflows", name: "Workflow", features: [] },
  { id: "automations", name: "Automation", features: [] },
  { id: "knowledge", name: "Knowledge Base", features: [] },
  { id: "documents", name: "Webforms", features: [] },
  {
    id: "settings",
    name: "Settings",
    features: [
      "Cliniko",
      "Healthie",
      "MantraCare",
      "Epic",
      "Athena Health",
      "Phorest",
      "Bitrix 24",
      "HubSpot",
      "Salesforce",
      "Custom API",
      "Custom Webhook",
      "Twilio",
      "Plivo",
      "VoiceLink",
      "Tata Tele",
      "Exotel",
      "Zadarma",
      "Other Provider",
      "Gmail",
      "Outlook",
      "Other (IMAP/SMTP)",
      "Twilio SMS",
      "Meta Lead Ads",
      "WhatsApp Business",
      "Add number",
      "Buy number",
    ],
  },
  { id: "ai-assistant", name: "AI Assistant", features: [] },
];

export function buildModuleTree(
  registry: RegistryModule[],
  options?: { includeDefaultSettingsSubmodules?: boolean }
): ModuleTreeNode[] {
  const includeAllSettings = options?.includeDefaultSettingsSubmodules ?? false;
  return registry.map((mod) => {
    let groups = SUBMODULE_GROUPS[mod.id] || [];
    if (mod.id === "settings" && !includeAllSettings) {
      groups = groups.filter((g) =>
        ["integrations", "ai-voices-models", "ai-receptionist"].includes(g.id)
      );
    }
    const grouped = new Set([
      ...groups.flatMap((g) => g.features),
      ...groups.flatMap((g) => (g.subgroups || []).flatMap((sg) => sg.features)),
    ]);
    const children: ModuleTreeNode[] = [];

    for (const g of groups) {
      if (g.subgroups && g.subgroups.length > 0) {
        const subChildren: ModuleTreeNode[] = g.subgroups.map((sg) => {
          const sgFeats = sg.features.filter((f) => mod.features.includes(f));
          return {
            key: `${mod.id}.${g.id}.${sg.id}`,
            label: sg.label,
            level: 3 as const,
            kind: "submodule" as const,
            children:
              sgFeats.length > 0
                ? sgFeats.map((f) => ({
                    key: `${mod.id}.${g.id}.${sg.id}.${f}`,
                    label: f,
                    level: 4 as const,
                    kind: "feature" as const,
                  }))
                : undefined,
          };
        });
        children.push({
          key: `${mod.id}.${g.id}`,
          label: g.label,
          level: 2,
          kind: "submodule",
          children: subChildren,
        });
        continue;
      }

      const feats = g.features.filter((f) => mod.features.includes(f));
      if (g.features.length > 0 && feats.length === 0) continue;
      children.push({
        key: `${mod.id}.${g.id}`,
        label: g.label,
        level: 2,
        kind: "submodule",
        children:
          feats.length > 0
            ? feats.map((f) => ({
                key: `${mod.id}.${g.id}.${f}`,
                label: f,
                level: 3 as const,
                kind: "feature" as const,
              }))
            : undefined,
      });
    }
    for (const f of mod.features) {
      if (grouped.has(f)) continue;
      children.push({ key: `${mod.id}.${f}`, label: f, level: 2, kind: "feature" });
    }
    return { key: mod.id, label: mod.name, level: 1 as const, kind: "module" as const, children };
  });
}

export function getRawValue(access: ModuleAccessMap, node: ModuleTreeNode): TriState {
  const v = access[node.key];
  if (node.level === 1) return v === "yes" ? "yes" : "no"; // modules: Yes/No only
  return v === "yes" || v === "no" ? v : "inherit";
}

/** Effective on/off for every node in the tree. */
export function computeEffective(tree: ModuleTreeNode[], access: ModuleAccessMap): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  const walk = (node: ModuleTreeNode, parentEffective: boolean) => {
    const raw = getRawValue(access, node);
    const eff = raw === "inherit" ? parentEffective : raw === "yes";
    out[node.key] = eff;
    // A "No" module forces its subtree off visually, but children keep their own raw value;
    // effective value of children still follows explicit/inherit rules relative to parent.
    node.children?.forEach((c) => walk(c, eff));
  };
  tree.forEach((m) => walk(m, false));
  return out;
}

/** Whether a child can actually be on: requires every ancestor to be effectively on. */
export function computeEffectiveGated(tree: ModuleTreeNode[], access: ModuleAccessMap): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  const walk = (node: ModuleTreeNode, parentOn: boolean, parentEffective: boolean) => {
    const raw = getRawValue(access, node);
    const eff = raw === "inherit" ? parentEffective : raw === "yes";
    const on = parentOn && eff;
    out[node.key] = on;
    node.children?.forEach((c) => walk(c, on, eff));
  };
  tree.forEach((m) => walk(m, true, false));
  return out;
}

export interface LegacyModuleOutput {
  modules: string[];
  moduleFeatures: Record<string, string[]>;
}

function leaves(node: ModuleTreeNode): ModuleTreeNode[] {
  if (!node.children || node.children.length === 0) {
    return node.kind === "feature" || node.kind === "submodule" ? [node] : [];
  }
  return node.children.flatMap(leaves);
}

/** Derive the existing enabled-modules / enabled-features structure from effective values. */
export function toLegacyOutput(tree: ModuleTreeNode[], access: ModuleAccessMap): LegacyModuleOutput {
  const eff = computeEffectiveGated(tree, access);
  const modules: string[] = [...DEFAULT_UNLOCKED_MODULES];
  const moduleFeatures: Record<string, string[]> = {};
  for (const mod of tree) {
    if (!eff[mod.key]) continue;
    if (!modules.includes(mod.key)) modules.push(mod.key);
    moduleFeatures[mod.key] = leaves(mod)
      .filter((l) => eff[l.key])
      .map((l) => l.label);
  }
  return { modules, moduleFeatures };
}

/**
 * Convert an old flat plan (modules[] + moduleFeatures{}) into tri-state access.
 * Enabled module → yes; others → no. Features → yes/no as stored (when the module has an
 * explicit feature list); with no stored list features stay "inherit". Sub-modules → inherit.
 */
export function fromLegacy(
  tree: ModuleTreeNode[],
  modules: string[] | undefined,
  moduleFeatures: Record<string, string[]> | undefined
): ModuleAccessMap {
  const access: ModuleAccessMap = {};
  const enabled = new Set(modules || []);
  for (const mod of tree) {
    access[mod.key] = enabled.has(mod.key) ? "yes" : "no";
    const stored = moduleFeatures?.[mod.key];
    if (enabled.has(mod.key) && stored && stored.length > 0) {
      const set = new Set(stored);
      for (const l of leaves(mod)) access[l.key] = set.has(l.label) ? "yes" : "no";
    }
  }
  return access;
}

/** Enable / disable a module's whole subtree (children reset to inherit). */
export function setSubtree(tree: ModuleTreeNode[], access: ModuleAccessMap, moduleKey: string, on: boolean): ModuleAccessMap {
  const next = { ...access };
  const mod = tree.find((m) => m.key === moduleKey);
  if (!mod) return next;
  next[mod.key] = on ? "yes" : "no";
  const clear = (n: ModuleTreeNode) => {
    n.children?.forEach((c) => {
      delete next[c.key];
      clear(c);
    });
  };
  clear(mod);
  return next;
}

export function countEnabled(tree: ModuleTreeNode[], access: ModuleAccessMap, moduleKey: string): { on: number; total: number } {
  const eff = computeEffectiveGated(tree, access);
  const mod = tree.find((m) => m.key === moduleKey);
  if (!mod) return { on: 0, total: 0 };
  const ls = leaves(mod);
  return { on: ls.filter((l) => eff[l.key]).length, total: ls.length };
}
