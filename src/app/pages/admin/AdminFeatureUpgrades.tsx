import React, { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  Download,
  Edit2,
  Eye,
  FileCode,
  FileText,
  Link2,
  Menu,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import PageHeader from "../../components/layout/PageHeader";
import PageTopBar from "../../components/layout/PageTopBar";
import TableComponent, { TableColumn, TableRowAction } from "../../components/ui/TableComponent";
import DrawerShell from "../../components/ui/DrawerShell";
import { Modal } from "../../components/ui/Modal";
import UpgradeFeatureDrawer from "../../components/billing/UpgradeFeatureDrawer";
import { AVAILABLE_PLAN_MODULES, getStoredPlans, type IndustryPlan } from "../../../lib/plansBillingStore";
import { buildModuleTree, type ModuleTreeNode } from "../../../lib/planModuleTree";
import {
  useFeatureUpgradeCms,
  FeatureUpgradeCmsEntry,
  FeatureUpgradeBenefitItem,
  FeatureUpgradeSection,
  FeatureUpgradeResourceType,
  FeatureDetailCategory,
  FEATURE_UPGRADE_PAGES,
  FEATURE_KEY_TARGETS,
  FEATURE_UPGRADE_MODULES,
  FEATURE_UPGRADE_INTEGRATIONS,
  getFeatureDetailStatus,
  SAMPLE_SECTIONS_CSV,
  SAMPLE_FEATURE_UPGRADES_CSV,
  parseSectionsFromCsv,
  parseFeatureUpgradesFromCsv,
} from "../../../lib/featureUpgradeCmsStore";

const CATEGORY_DISPLAY_LABELS: Record<FeatureDetailCategory, string> = {
  page: "Page",
  module: "Module",
  feature: "Feature",
  subfeature: "Sub-feature",
  integration: "Integration",
};
import { getEmbedVideoUrl } from "../../../lib/taskNurtureStore";

function downloadCsvFile(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

interface KeyPointDraft extends FeatureUpgradeBenefitItem {
  resourceSource: "upload" | "url";
}

interface SectionDraft {
  id: string;
  heading: string;
  description: string;
  keyPoints: KeyPointDraft[];
}

const SAMPLE_IMPORT_JSON = JSON.stringify(
  [
    {
      moduleId: "scribe",
      featureName: "AI Scribe",
      sectionHeading: "What AI Scribe does for clinicians",
      summary: "Convert ambient patient dialogue into structured SOAP notes and diagnostic suggestions.",
      sections: [
        {
          id: "sec-1",
          heading: "What AI Scribe does for clinicians",
          description:
            "Convert ambient patient dialogue into structured SOAP notes and diagnostic suggestions.",
          keyPoints: [
            {
              id: "kp-1",
              title: "Real-time ambient audio transcription",
              description: "Tuned for clinical terminology across specialties.",
              resourceType: "video",
              resourceValue: "https://youtu.be/211UG5b9swI",
            },
            {
              id: "kp-2",
              title: "One-click SOAP note generation",
              description: "Review and save notes directly to patient charts.",
              resourceType: "none",
            },
          ],
        },
      ],
      isActive: true,
    },
  ],
  null,
  2
);

function createEmptyKeyPoint(): KeyPointDraft {
  return {
    id: `kp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: "",
    description: "",
    resourceType: "none",
    resourceSource: "url",
    resourceValue: "",
    resourceName: "",
  };
}

function createEmptySection(): SectionDraft {
  return {
    id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    heading: "",
    description: "",
    keyPoints: [createEmptyKeyPoint()],
  };
}

export default function AdminFeatureUpgrades() {
  const { entries, addEntry, updateEntry, deleteEntry, importEntries } = useFeatureUpgradeCms();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft" | "empty">("all");
  const [typeFilter, setTypeFilter] = useState<"all" | FeatureDetailCategory>("all");
  const [linkedPlansModalItem, setLinkedPlansModalItem] = useState<{
    item: FeatureUpgradeCmsEntry;
    plans: IndustryPlan[];
  } | null>(null);

  const allPlans = useMemo(() => getStoredPlans(), []);

  const getLinkedPlansForItem = (item: FeatureUpgradeCmsEntry): IndustryPlan[] => {
    const key = item.featureKey || item.moduleId || "";
    const [modPrefix, featLabel] = key.includes(".") ? key.split(".", 2) : [key, item.featureName];
    return allPlans.filter((p) => {
      if (p.modules?.includes(item.moduleId) || p.modules?.includes(modPrefix)) return true;
      if (p.moduleFeatures) {
        const vals = Object.values(p.moduleFeatures).flat();
        if (vals.includes(item.featureName) || (featLabel && vals.includes(featLabel))) return true;
      }
      if (p.features?.includes(item.featureName)) return true;
      return false;
    });
  };

  // Editor Drawer state
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<FeatureUpgradeCmsEntry | null>(null);
  const [openKeyPointId, setOpenKeyPointId] = useState<string | null>(null);

  // Form fields
  const [targetType, setTargetType] = useState<FeatureDetailCategory>("module");
  const [moduleId, setModuleId] = useState<string>("scribe");
  const [featureKey, setFeatureKey] = useState<string>("scribe");
  const [featureName, setFeatureName] = useState<string>("");
  const [cmsTargetExpanded, setCmsTargetExpanded] = useState<Record<string, boolean>>({});
  const [isTargetDropdownOpen, setIsTargetDropdownOpen] = useState<boolean>(false);
  const [headerTitle, setHeaderTitle] = useState<string>("");
  const [headerDescription, setHeaderDescription] = useState<string>("");
  const [headerImageUrl, setHeaderImageUrl] = useState<string>("");
  const [rating, setRating] = useState<string>("4.8");
  const [isRecommended, setIsRecommended] = useState<boolean>(false);
  const [includedInPlan, setIncludedInPlan] = useState<boolean>(false);
  const [sections, setSections] = useState<SectionDraft[]>([createEmptySection()]);
  const [isActive, setIsActive] = useState<boolean>(true);

  // Live Preview Drawer state
  const [previewItem, setPreviewItem] = useState<FeatureUpgradeCmsEntry | null>(null);
  const [previewMode, setPreviewMode] = useState<"normal" | "upgrade">("normal");

  // Page-level Import Modal state
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [importActiveSetting, setImportActiveSetting] = useState<"from_file" | "active" | "inactive">("from_file");

  // Drawer-level Section Import state (above Section 1)
  const [isSectionImportOpen, setIsSectionImportOpen] = useState(false);
  const [sectionImportCsvText, setSectionImportCsvText] = useState("");
  const [sectionImportMode, setSectionImportMode] = useState<"replace" | "append">("replace");

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((item) => {
      const itemType =
        item.targetType ||
        (FEATURE_UPGRADE_INTEGRATIONS.some((i) => i.id === item.moduleId) ? "integration" : "module");
      if (typeFilter !== "all" && itemType !== typeFilter) return false;
      const computedStatus = getFeatureDetailStatus(item);
      if (statusFilter !== "all" && computedStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        item.featureName.toLowerCase().includes(q) ||
        item.moduleId.toLowerCase().includes(q) ||
        (item.routeKey || "").toLowerCase().includes(q) ||
        (item.featureKey || "").toLowerCase().includes(q) ||
        item.sectionHeading.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    });
  }, [entries, typeFilter, statusFilter, searchQuery]);

  const cmsTargetTree = useMemo(() => buildModuleTree(AVAILABLE_PLAN_MODULES), []);

  const assignedFeatureOwners = useMemo(() => {
    const map = new Map<string, FeatureUpgradeCmsEntry>();
    for (const entry of entries) {
      if (editingItem && entry.id === editingItem.id) continue;
      if (entry.featureKey && entry.featureKey !== "__unassigned__") {
        map.set(entry.featureKey, entry);
      }
    }
    return map;
  }, [entries, editingItem]);

  const findNodeLabelByKey = (nodes: ModuleTreeNode[], key: string): string | null => {
    for (const node of nodes) {
      if (node.key === key) return node.label;
      if (node.children) {
        const found = findNodeLabelByKey(node.children, key);
        if (found) return found;
      }
    }
    return null;
  };

  const selectedTargetLabel = useMemo(() => {
    if (!featureKey) return "Select a feature";
    return findNodeLabelByKey(cmsTargetTree, featureKey) || featureName || featureKey;
  }, [cmsTargetTree, featureKey, featureName]);

  const handleSelectCmsTarget = (node: ModuleTreeNode) => {
    if (assignedFeatureOwners.has(node.key)) {
      toast.error(`"${node.label}" already has a CMS page assigned.`);
      return;
    }
    setFeatureKey(node.key);
    const rootModule = node.key.split(".")[0];
    const isIntegrationNode =
      node.key.startsWith("settings.integrations.") ||
      FEATURE_UPGRADE_INTEGRATIONS.some((i) => i.id === node.key);

    if (isIntegrationNode) {
      setTargetType("integration");
      const integrationLeaf = node.key.split(".").pop() || node.key;
      setModuleId(integrationLeaf);
    } else if (node.kind === "module") {
      setTargetType("module");
      setModuleId(node.key);
    } else {
      setTargetType("feature");
      setModuleId(rootModule);
    }

    setFeatureName(node.label);
    if (!headerTitle.trim() || headerTitle === featureName) {
      setHeaderTitle(node.label);
    }
    setIsTargetDropdownOpen(false);
  };

  const handleOpenAdd = () => {
    setEditingItem(null);
    setOpenKeyPointId(null);
    setTargetType("module");
    setModuleId("scribe");
    setFeatureKey("");
    setCmsTargetExpanded({});
    setIsTargetDropdownOpen(false);
    setFeatureName("");
    setHeaderTitle("");
    setHeaderDescription("");
    setHeaderImageUrl("");
    setRating("4.8");
    setIsRecommended(false);
    setIncludedInPlan(false);
    setSections([createEmptySection()]);
    setIsActive(true);
    setIsDrawerOpen(true);
  };

  const handleOpenEdit = (item: FeatureUpgradeCmsEntry) => {
    setEditingItem(item);
    setOpenKeyPointId(null);
    const resolvedType =
      item.targetType ||
      (FEATURE_UPGRADE_INTEGRATIONS.some((i) => i.id === item.moduleId) ? "integration" : "module");
    setTargetType(resolvedType);
    setModuleId(item.moduleId);
    setFeatureKey(item.featureKey && item.featureKey !== "__unassigned__" ? item.featureKey : item.moduleId || "");
    setCmsTargetExpanded({});
    setIsTargetDropdownOpen(false);
    setFeatureName(item.featureName);
    setHeaderTitle(item.headerTitle || item.featureName);
    setHeaderDescription(item.headerDescription || item.summary || "");
    setHeaderImageUrl(item.headerImageUrl || "");
    setRating(item.rating || "4.8");
    setIsRecommended(Boolean(item.isRecommended));
    setIncludedInPlan(Boolean(item.includedInPlan));
    setIsActive(item.isActive);

    const toKeyPointDraft = (b: FeatureUpgradeBenefitItem): KeyPointDraft => ({
      ...b,
      description: b.description || "",
      resourceSource:
        b.resourceValue && /^https?:\/\//i.test(b.resourceValue) ? "url" : "upload",
    });

    if (item.sections && item.sections.length > 0) {
      setSections(
        item.sections.map((sec) => ({
          id: sec.id,
          heading: sec.heading,
          description: sec.description,
          keyPoints:
            sec.keyPoints && sec.keyPoints.length > 0
              ? sec.keyPoints.map(toKeyPointDraft)
              : [createEmptyKeyPoint()],
        }))
      );
    } else {
      const fallbackPoints: KeyPointDraft[] =
        item.benefitItems && item.benefitItems.length > 0
          ? item.benefitItems.map(toKeyPointDraft)
          : (item.bullets || []).map((text, idx) => ({
              id: `kp-${item.id}-${idx}`,
              title: text,
              description: "",
              resourceType: "none",
              resourceSource: "url",
            }));

      setSections([
        {
          id: `sec-${item.id}`,
          heading: item.sectionHeading || "",
          description: item.summary || "",
          keyPoints: fallbackPoints.length > 0 ? fallbackPoints : [createEmptyKeyPoint()],
        },
      ]);
    }

    setIsDrawerOpen(true);
  };

  const handleUpdateSection = (secId: string, patch: Partial<SectionDraft>) => {
    setSections((prev) => prev.map((s) => (s.id === secId ? { ...s, ...patch } : s)));
  };

  const handleAddSection = () => {
    setSections((prev) => [...prev, createEmptySection()]);
  };

  const handleRemoveSection = (secId: string) => {
    setSections((prev) => (prev.length > 1 ? prev.filter((s) => s.id !== secId) : prev));
  };

  const handleAddKeyPoint = (secId: string) => {
    const newKp = createEmptyKeyPoint();
    setSections((prev) =>
      prev.map((s) => (s.id === secId ? { ...s, keyPoints: [...s.keyPoints, newKp] } : s))
    );
  };

  const handleUpdateKeyPoint = (secId: string, kpId: string, patch: Partial<KeyPointDraft>) => {
    setSections((prev) =>
      prev.map((s) =>
        s.id === secId
          ? {
              ...s,
              keyPoints: s.keyPoints.map((kp) => (kp.id === kpId ? { ...kp, ...patch } : kp)),
            }
          : s
      )
    );
  };

  const handleDeleteKeyPoint = (secId: string, kpId: string) => {
    setSections((prev) =>
      prev.map((s) =>
        s.id === secId
          ? { ...s, keyPoints: s.keyPoints.filter((kp) => kp.id !== kpId) }
          : s
      )
    );
    if (openKeyPointId === kpId) setOpenKeyPointId(null);
  };

  const handleKeyPointFileUpload = (secId: string, kpId: string, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      handleUpdateKeyPoint(secId, kpId, {
        resourceValue: String(reader.result || ""),
        resourceName: file.name,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    if (featureKey && featureKey !== "__unassigned__" && assignedFeatureOwners.has(featureKey)) {
      toast.error("This feature already has a CMS page assigned. One feature can have one page only.");
      return;
    }

    const resolvedFeatureName =
      featureName.trim() || headerTitle.trim() || editingItem?.featureName || "Feature";

    const firstSection = sections[0];
    if (!firstSection?.heading.trim()) {
      toast.error("Please enter a section heading");
      return;
    }
    if (!firstSection?.description.trim()) {
      toast.error("Please enter a section description");
      return;
    }

    const cleanSections: FeatureUpgradeSection[] = sections
      .filter((s) => s.heading.trim() || s.description.trim() || s.keyPoints.some((k) => k.title.trim()))
      .map((sec) => ({
        id: sec.id,
        heading: sec.heading.trim(),
        description: sec.description.trim(),
        keyPoints: sec.keyPoints
          .filter((kp) => kp.title.trim())
          .map(({ resourceSource: _src, ...rest }) => ({
            ...rest,
            title: rest.title.trim(),
            description: rest.description?.trim() || undefined,
            resourceValue: rest.resourceValue?.trim() || undefined,
            resourceName: rest.resourceName?.trim() || undefined,
          })),
      }));

    const allPoints = cleanSections.flatMap((s) => s.keyPoints);

    const payload = {
      targetType,
      moduleId,
      featureKey: featureKey || "__unassigned__",
      featureName: resolvedFeatureName,
      headerTitle: headerTitle.trim() || resolvedFeatureName,
      headerDescription: headerDescription.trim() || cleanSections[0]?.description || "",
      headerImageUrl: headerImageUrl.trim() || undefined,
      rating: rating.trim() || undefined,
      isRecommended,
      includedInPlan,
      sectionHeading: cleanSections[0]?.heading || "",
      summary: cleanSections[0]?.description || "",
      bullets: allPoints.map((p) => p.title),
      benefitItems: allPoints,
      sections: cleanSections,
      isActive,
    };

    if (editingItem) {
      updateEntry(editingItem.id, payload);
      toast.success(`Updated upgrade content for "${payload.featureName}"`);
    } else {
      addEntry(payload);
      toast.success(`Created upgrade content for "${payload.featureName}"`);
    }
    setIsDrawerOpen(false);
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setImportText(String(reader.result || ""));
    };
    reader.readAsText(file);
  };

  const handleRunImport = () => {
    const raw = importText.trim();
    if (!raw) {
      toast.error("Paste CSV/JSON or upload a file first");
      return;
    }
    try {
      let list: Array<Partial<FeatureUpgradeCmsEntry>> = [];
      if (raw.startsWith("[") || raw.startsWith("{")) {
        const parsed = JSON.parse(raw);
        list = Array.isArray(parsed) ? parsed : [parsed];
      } else {
        list = parseFeatureUpgradesFromCsv(raw);
      }

      if (importActiveSetting !== "from_file") {
        const forced = importActiveSetting === "active";
        list = list.map((item) => ({ ...item, isActive: forced }));
      }

      const count = importEntries(list, importMode);
      if (count === 0) {
        toast.error("No valid feature upgrade entries found. Check your CSV columns or JSON.");
        return;
      }
      toast.success(`Imported ${count} feature upgrade ${count === 1 ? "entry" : "entries"}`);
      setIsImportOpen(false);
      setImportText("");
    } catch {
      toast.error("Invalid import format. Please check your CSV or JSON syntax.");
    }
  };

  const handleSectionImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setSectionImportCsvText(String(reader.result || ""));
    };
    reader.readAsText(file);
  };

  const handleRunSectionImport = () => {
    if (!sectionImportCsvText.trim()) {
      toast.error("Paste CSV or upload a .csv file first");
      return;
    }
    const parsedSections = parseSectionsFromCsv(sectionImportCsvText);
    if (parsedSections.length === 0) {
      toast.error("No valid sections found. Ensure header has section_heading,point_title.");
      return;
    }
    const drafted: SectionDraft[] = parsedSections.map((sec) => ({
      id: sec.id,
      heading: sec.heading,
      description: sec.description,
      keyPoints:
        sec.keyPoints.length > 0
          ? sec.keyPoints.map((kp) => ({
              ...kp,
              description: kp.description || "",
              resourceSource:
                kp.resourceValue && /^https?:\/\//i.test(kp.resourceValue) ? "url" : "upload",
            }))
          : [createEmptyKeyPoint()],
    }));

    setSections((prev) => (sectionImportMode === "replace" ? drafted : [...prev, ...drafted]));
    toast.success(`Imported ${drafted.length} ${drafted.length === 1 ? "section" : "sections"}`);
    setIsSectionImportOpen(false);
    setSectionImportCsvText("");
  };

  const columns: TableColumn<FeatureUpgradeCmsEntry>[] = [
    {
      id: "featureName",
      header: "NAME",
      align: "left",
      width: "22%",
      render: (item) => (
        <span className="font-semibold text-fg">{item.featureName}</span>
      ),
    },
    {
      id: "category",
      header: "TYPE",
      align: "left",
      width: "12%",
      render: (item) => {
        const resolved: FeatureDetailCategory =
          item.targetType ||
          (FEATURE_UPGRADE_INTEGRATIONS.some((i) => i.id === item.moduleId)
            ? "integration"
            : "module");
        return (
          <span className="text-fg-secondary font-medium">
            {CATEGORY_DISPLAY_LABELS[resolved]}
          </span>
        );
      },
    },
    {
      id: "routeOrFeatureKey",
      header: "ROUTE OR FEATURE KEY",
      align: "left",
      width: "26%",
      render: (item) => (
        <span className="text-xs font-mono text-fg-tertiary truncate block max-w-[280px]">
          {item.routeKey || item.featureKey || item.moduleId}
        </span>
      ),
    },
    {
      id: "linkedPlans",
      header: "LINKED PLANS",
      align: "left",
      width: "14%",
      render: (item) => {
        const linked = getLinkedPlansForItem(item);
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLinkedPlansModalItem({ item, plans: linked });
            }}
            className="text-xs font-semibold text-brand-fg hover:underline tabular-nums bg-transparent border-0 p-0 cursor-pointer"
          >
            {linked.length} {linked.length === 1 ? "plan" : "plans"}
          </button>
        );
      },
    },
    {
      id: "status",
      header: "STATUS",
      align: "left",
      width: "13%",
      render: (item) => {
        const status = getFeatureDetailStatus(item);
        const cls =
          status === "published"
            ? "bg-success-50 text-success-fg-700"
            : status === "empty"
              ? "bg-warning-50 text-warning-fg-700"
              : "bg-surface-muted text-fg-tertiary";
        const label =
          status === "published" ? "Published" : status === "empty" ? "Empty" : "Draft";
        return (
          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${cls}`}>
            {label}
          </span>
        );
      },
    },
    {
      id: "updatedAt",
      header: "UPDATED",
      align: "right",
      width: "13%",
      render: (item) => (
        <span className="text-fg-muted font-mono tabular-nums">{item.updatedAt}</span>
      ),
    },
  ];

  const rowActions: TableRowAction<FeatureUpgradeCmsEntry>[] = [
    {
      label: "Preview Drawer",
      icon: <Eye className="w-3.5 h-3.5" />,
      onClick: (item) => setPreviewItem(item),
    },
    {
      label: "Edit Content",
      icon: <Edit2 className="w-3.5 h-3.5" />,
      onClick: (item) => handleOpenEdit(item),
    },
    {
      label: "Delete",
      icon: <Trash2 className="w-3.5 h-3.5" />,
      onClick: (item) => {
        deleteEntry(item.id);
        toast.success(`Removed "${item.featureName}"`);
      },
    },
  ];

  return (
    <div className="min-h-screen bg-canvas pb-16">
      <div className="w-full px-6 pt-5 space-y-5">
        <PageHeader
          title="Feature Details"
          subtitle="Configure sections, key points, and per-point photo, video, URL, or HTML resources for modules and integrations."
        />

        <PageTopBar
          leftElement={
            <div className="flex items-center gap-2">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as "all" | FeatureDetailCategory)}
                className="h-[36px] px-3 bg-surface border border-line-alt rounded-xl text-xs font-semibold text-fg-secondary-alt outline-none cursor-pointer shadow-2xs hover:border-line-strong-alt transition-colors"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <option value="all">All Types</option>
                <option value="page">Page</option>
                <option value="feature">Feature</option>
                <option value="module">Module</option>
                <option value="subfeature">Sub-feature</option>
                <option value="integration">Integration</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as "all" | "published" | "draft" | "empty")}
                className="h-[36px] px-3 bg-surface border border-line-alt rounded-xl text-xs font-semibold text-fg-secondary-alt outline-none cursor-pointer shadow-2xs hover:border-line-strong-alt transition-colors"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <option value="all">All Status</option>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="empty">Empty</option>
              </select>
            </div>
          }
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search feature details..."
          onClearAllFilters={() => {
            setTypeFilter("all");
            setStatusFilter("all");
            setSearchQuery("");
          }}
          onImport={() => setIsImportOpen(true)}
          primaryAction={{
            label: "Add Feature Detail",
            icon: <Plus className="w-3.5 h-3.5" />,
            onClick: handleOpenAdd,
          }}
        />

        <TableComponent<FeatureUpgradeCmsEntry>
          data={filteredItems}
          columns={columns}
          rowActions={rowActions}
          onRowClick={(item) => handleOpenEdit(item)}
          getRowId={(item) => item.id}
          enableSelection={false}
          defaultRowsPerPage={20}
          emptyMessage="No feature detail entries found."
          tableId="admin-feature-upgrades-cms-table"
        />
      </div>

      {/* ── Clean Task-Drawer Style Editor ── */}
      <DrawerShell
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        title={editingItem ? `Edit ${editingItem.featureName}` : "Add Feature Detail"}
        subtitle="Configure sections, headings, descriptions, and key points with resources"
        icon={<Sparkles className="w-4 h-4 text-brand-fg" />}
        width="max-w-2xl"
        headerRight={
          <button
            type="button"
            onClick={() =>
              setPreviewItem({
                id: editingItem?.id || "draft-preview",
                targetType,
                moduleId: moduleId || featureKey || "preview",
                featureKey: featureKey || undefined,
                featureName: featureName.trim() || headerTitle.trim() || "Feature Preview",
                headerTitle: headerTitle.trim() || featureName.trim() || "Feature Preview",
                headerDescription:
                  headerDescription.trim() || sections[0]?.description?.trim() || "",
                headerImageUrl: headerImageUrl.trim() || undefined,
                rating,
                summary: headerDescription.trim() || sections[0]?.description?.trim() || "",
                sectionHeading: sections[0]?.heading || "",
                sections,
                isRecommended,
                includedInPlan,
                isActive,
                updatedAt: new Date().toISOString(),
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-fg-secondary text-xs font-semibold cursor-pointer shadow-2xs"
          >
            <Eye className="w-3.5 h-3.5" />
            Preview
          </button>
        }
        footer={
          <div className="flex items-center justify-between w-full">
            <button
              type="button"
              onClick={() => setIsDrawerOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-fg-tertiary hover:text-fg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-full bg-brand hover:bg-primary-800-alt text-fg-on-emphasis text-xs font-semibold shadow-xs cursor-pointer"
            >
              {editingItem ? "Save Changes" : "Save Feature Content"}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* ── Target Feature (Dropdown with Nested Tree) ── */}
          <div className="border border-line rounded-xl bg-surface p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-fg-muted">
                Target Feature
              </span>
              {featureKey && (
                <button
                  type="button"
                  onClick={() => setFeatureKey("")}
                  className="text-[11px] font-semibold text-fg-muted hover:text-fg-soft px-2 py-0.5 rounded-lg hover:bg-surface-muted transition-colors cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setIsTargetDropdownOpen((prev) => !prev)}
                className="w-full h-10 px-3 rounded-xl border border-line bg-surface hover:border-line-strong flex items-center justify-between gap-2 text-xs font-medium text-fg-soft transition-colors cursor-pointer"
              >
                <span className={`truncate ${featureKey ? "text-fg font-semibold" : "text-fg-subtle"}`}>
                  {selectedTargetLabel}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-fg-subtle shrink-0 transition-transform duration-150 ${
                    isTargetDropdownOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {isTargetDropdownOpen && (
                <div className="mt-1.5 border border-line rounded-xl bg-surface shadow-sm overflow-hidden max-h-[260px] overflow-y-auto divide-y divide-line-subtle">
                  {(() => {
                    const renderTargetNodes = (nodes: ModuleTreeNode[]): React.ReactNode =>
                      nodes.map((node) => {
                        const hasChildren = Boolean(node.children && node.children.length > 0);
                        const isExpanded = Boolean(cmsTargetExpanded[node.key]);
                        const isSelected = featureKey === node.key;
                        const isTakenByOther = assignedFeatureOwners.has(node.key);
                        const paddingLeft =
                          node.level === 1
                            ? 12
                            : node.level === 2
                            ? 28
                            : node.level === 3
                            ? 44
                            : 60;

                        return (
                          <React.Fragment key={node.key}>
                            <div
                              onClick={() => {
                                if (!isTakenByOther) handleSelectCmsTarget(node);
                              }}
                              className={`flex items-center justify-between pr-3 py-2 text-xs transition-colors ${
                                isTakenByOther
                                  ? "bg-surface-subtle/50 text-fg-subtle cursor-not-allowed"
                                  : isSelected
                                  ? "bg-primary-50/80 text-brand-fg font-semibold cursor-pointer"
                                  : node.level === 1
                                  ? "bg-surface-subtle/60 hover:bg-surface-muted/70 text-fg font-semibold cursor-pointer"
                                  : "bg-surface hover:bg-surface-subtle text-fg-secondary cursor-pointer"
                              }`}
                              style={{ paddingLeft: `${paddingLeft}px` }}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                {hasChildren ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setCmsTargetExpanded((prev) => ({
                                        ...prev,
                                        [node.key]: !prev[node.key],
                                      }));
                                    }}
                                    className="w-5 h-5 rounded-md flex items-center justify-center text-fg-subtle hover:text-fg-secondary hover:bg-surface-strong/60 shrink-0 cursor-pointer"
                                    aria-label={isExpanded ? "Collapse" : "Expand"}
                                  >
                                    <ChevronDown
                                      className={`w-3.5 h-3.5 transition-transform ${
                                        isExpanded ? "rotate-0" : "-rotate-90"
                                      }`}
                                    />
                                  </button>
                                ) : (
                                  <span className="w-5 shrink-0" />
                                )}
                                {node.level > 1 && (
                                  <span className="text-fg-faint select-none text-[11px]">└</span>
                                )}
                                <span className="truncate">{node.label}</span>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {isTakenByOther && (
                                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-surface-muted text-fg-muted">
                                    Assigned
                                  </span>
                                )}
                                {isSelected && (
                                  <Check className="w-3.5 h-3.5 text-brand-fg shrink-0" />
                                )}
                              </div>
                            </div>
                            {hasChildren && isExpanded && renderTargetNodes(node.children!)}
                          </React.Fragment>
                        );
                      });

                    return renderTargetNodes(cmsTargetTree);
                  })()}
                </div>
              )}
            </div>
          </div>

          {/* ── Drawer Header & Marketplace Tags Configuration ── */}
          <div className="border border-line rounded-xl bg-surface p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-fg-muted">
                Drawer Header & Marketplace Tags
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-xs font-semibold text-fg-soft">
                  Header Title
                </label>
                <input
                  type="text"
                  value={headerTitle}
                  onChange={(e) => setHeaderTitle(e.target.value)}
                  placeholder="e.g., Cliniko"
                  className="w-full h-10 px-3 rounded-xl border border-line bg-surface text-xs font-medium text-fg-soft outline-none focus:border-brand"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-fg-soft">
                  Rating
                </label>
                <input
                  type="text"
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                  placeholder="e.g., 4.9"
                  className="w-full h-10 px-3 rounded-xl border border-line bg-surface text-xs font-medium text-fg-soft outline-none focus:border-brand"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg-soft">
                Header Description
              </label>
              <textarea
                rows={2}
                value={headerDescription}
                onChange={(e) => setHeaderDescription(e.target.value)}
                placeholder="Short description shown in the drawer header..."
                className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-xs font-medium text-fg-soft outline-none focus:border-brand resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-800">
                Header Image URL <span className="text-[11px] font-normal text-slate-400">(optional, shown in a circle)</span>
              </label>
              <input
                type="url"
                value={headerImageUrl}
                onChange={(e) => setHeaderImageUrl(e.target.value)}
                placeholder="https://example.com/logo.png"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 outline-none focus:border-[#1456f0]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-line bg-surface-subtle/70 cursor-pointer">
                <span className="text-xs font-medium text-fg-secondary">Mark as Recommended</span>
                <input
                  type="checkbox"
                  checked={isRecommended}
                  onChange={(e) => setIsRecommended(e.target.checked)}
                  className="w-4 h-4 accent-brand cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-line bg-surface-subtle/70 cursor-pointer">
                <span className="text-xs font-medium text-fg-secondary">Show &quot;Included in your plan&quot;</span>
                <input
                  type="checkbox"
                  checked={includedInPlan}
                  onChange={(e) => setIncludedInPlan(e.target.checked)}
                  className="w-4 h-4 accent-brand cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* ── Import Sections Bar (Above Section 1) ── */}
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-fg-muted">
              Sections ({sections.length})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => downloadCsvFile("sample-sections-import.csv", SAMPLE_SECTIONS_CSV)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-[11px] font-semibold text-fg-tertiary cursor-pointer transition-colors"
              >
                <Download className="w-3 h-3" />
                <span>Sample CSV</span>
              </button>
              <button
                type="button"
                onClick={() => setIsSectionImportOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-[11px] font-semibold text-brand-fg cursor-pointer transition-colors"
              >
                <Upload className="w-3 h-3" />
                <span>Import Sections</span>
              </button>
            </div>
          </div>

          {isSectionImportOpen && (
            <div className="border border-primary-200 rounded-xl bg-primary-50/40 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-[11px] font-semibold text-fg-secondary cursor-pointer">
                    <Upload className="w-3 h-3" />
                    <span>Upload .csv</span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleSectionImportFile(f);
                      }}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setSectionImportCsvText(SAMPLE_SECTIONS_CSV)}
                    className="text-[11px] font-semibold text-brand-fg hover:underline cursor-pointer"
                  >
                    Load sample CSV
                  </button>
                </div>

                <div className="flex items-center gap-3 text-[11px] text-fg-tertiary">
                  <label className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="secImportMode"
                      checked={sectionImportMode === "replace"}
                      onChange={() => setSectionImportMode("replace")}
                    />
                    <span>Replace</span>
                  </label>
                  <label className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="secImportMode"
                      checked={sectionImportMode === "append"}
                      onChange={() => setSectionImportMode("append")}
                    />
                    <span>Append</span>
                  </label>
                </div>
              </div>

              <textarea
                rows={4}
                value={sectionImportCsvText}
                onChange={(e) => setSectionImportCsvText(e.target.value)}
                placeholder="section_heading,section_description,point_title,point_description,resource_type,resource_value,resource_name"
                className="w-full rounded-xl border border-line bg-surface p-2.5 text-[11px] font-mono text-fg-soft outline-none focus:border-brand resize-y"
              />

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsSectionImportOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-line bg-surface text-[11px] font-semibold text-fg-tertiary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleRunSectionImport}
                  className="px-3.5 py-1.5 rounded-lg bg-brand hover:bg-primary-800-alt text-fg-on-emphasis text-[11px] font-semibold cursor-pointer"
                >
                  Apply CSV Sections
                </button>
              </div>
            </div>
          )}

          {/* Segregated Sections */}
          {sections.map((section, secIdx) => (
            <div
              key={section.id}
              className="border border-line rounded-xl bg-surface p-4 space-y-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-fg">Section {secIdx + 1}</span>
                {sections.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveSection(section.id)}
                    className="p-1 text-fg-subtle hover:text-danger-fg-600 cursor-pointer"
                    aria-label="Remove section"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-fg-soft">
                  Section Heading <span className="text-accent-rose-fg-500">*</span>
                </label>
                <input
                  type="text"
                  value={section.heading}
                  onChange={(e) => handleUpdateSection(section.id, { heading: e.target.value })}
                  placeholder="e.g., What AI Scribe does for clinicians"
                  className="w-full h-10 px-3 rounded-xl border border-line bg-surface text-xs font-medium text-fg-soft outline-none focus:border-brand"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-fg-soft">
                  Section Description <span className="text-accent-rose-fg-500">*</span>
                </label>
                <textarea
                  rows={3}
                  value={section.description}
                  onChange={(e) => handleUpdateSection(section.id, { description: e.target.value })}
                  placeholder="Explain how this section helps your team..."
                  className="w-full px-3 py-2.5 rounded-xl border border-line bg-surface text-xs font-medium text-fg-soft outline-none focus:border-brand resize-y"
                />
              </div>

              {/* Key Points with Hamburger Resource Menu */}
              <div className="space-y-2 pt-1">
                <label className="block text-xs font-semibold text-fg-soft">Key points</label>

                <div className="space-y-2">
                  {section.keyPoints.map((kp, kpIdx) => {
                    const isMenuOpen = openKeyPointId === kp.id;
                    const embedUrl =
                      kp.resourceType === "video" && kp.resourceValue
                        ? getEmbedVideoUrl(kp.resourceValue)
                        : null;

                    return (
                      <div
                        key={kp.id}
                        className="rounded-xl border border-line bg-surface overflow-hidden"
                      >
                        <div className="flex items-center gap-2 px-3 py-2">
                          <input
                            type="text"
                            value={kp.title}
                            onChange={(e) =>
                              handleUpdateKeyPoint(section.id, kp.id, { title: e.target.value })
                            }
                            placeholder={`Key point ${kpIdx + 1} title...`}
                            className="flex-1 min-w-0 text-xs font-medium text-fg-soft bg-transparent outline-none"
                          />
                          {(kp.description || kp.resourceType !== "none") && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-surface-muted text-fg-tertiary shrink-0">
                              {kp.resourceType !== "none"
                                ? kp.resourceType === "image"
                                  ? "Photo"
                                  : kp.resourceType.toUpperCase()
                                : "Desc"}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setOpenKeyPointId(isMenuOpen ? null : kp.id)}
                            title="Description & Resources (Photo, Video, URL, HTML)"
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
                              isMenuOpen
                                ? "bg-primary-50 text-brand-fg"
                                : "text-fg-subtle hover:text-fg-secondary hover:bg-surface-muted"
                            }`}
                          >
                            <Menu className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteKeyPoint(section.id, kp.id)}
                            className="p-1 text-fg-subtle hover:text-danger-fg-600 cursor-pointer shrink-0"
                            aria-label="Remove key point"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {isMenuOpen && (
                          <div className="px-3 pb-3 pt-2.5 border-t border-line-subtle bg-surface-subtle/60 space-y-2.5">
                            <textarea
                              rows={2}
                              value={kp.description || ""}
                              onChange={(e) =>
                                handleUpdateKeyPoint(section.id, kp.id, {
                                  description: e.target.value,
                                })
                              }
                              placeholder="Description (optional)..."
                              className="w-full px-2.5 py-2 rounded-xl border border-line bg-surface text-xs text-fg-secondary outline-none focus:border-brand resize-y"
                            />

                            {/* Resource Selector */}
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-fg-subtle mr-1">
                                Resource:
                              </span>
                              {(["none", "image", "video", "url", "html", "file"] as const).map(
                                (rType: FeatureUpgradeResourceType) => (
                                  <button
                                    key={rType}
                                    type="button"
                                    onClick={() =>
                                      handleUpdateKeyPoint(section.id, kp.id, {
                                        resourceType: rType,
                                        resourceValue:
                                          rType === kp.resourceType ? kp.resourceValue : "",
                                        resourceSource: rType === "url" ? "url" : kp.resourceSource,
                                      })
                                    }
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-all cursor-pointer ${
                                      kp.resourceType === rType
                                        ? "bg-emphasis-soft-alt3 text-fg-on-emphasis border-emphasis-soft-alt3"
                                        : "bg-surface text-fg-tertiary border-line hover:bg-surface-muted"
                                    }`}
                                  >
                                    {rType === "none"
                                      ? "None"
                                      : rType === "image"
                                        ? "Photo"
                                        : rType === "html"
                                          ? "HTML Block"
                                          : rType.charAt(0).toUpperCase() + rType.slice(1)}
                                  </button>
                                )
                              )}
                            </div>

                            {kp.resourceType !== "none" && (
                              <div className="p-3 bg-surface rounded-xl border border-line space-y-2">
                                {kp.resourceType === "html" ? (
                                  <div className="space-y-1.5">
                                    <label className="text-[10px] font-bold uppercase tracking-wider text-fg-muted flex items-center gap-1">
                                      <FileCode className="w-3.5 h-3.5" />
                                      <span>HTML Block</span>
                                    </label>
                                    <textarea
                                      rows={3}
                                      value={kp.resourceValue || ""}
                                      onChange={(e) =>
                                        handleUpdateKeyPoint(section.id, kp.id, {
                                          resourceValue: e.target.value,
                                        })
                                      }
                                      placeholder="<div>Custom HTML block...</div>"
                                      className="w-full text-xs font-mono p-2.5 bg-emphasis text-success-fg-400 border border-emphasis-muted rounded-xl outline-none"
                                    />
                                  </div>
                                ) : (
                                  <div className="space-y-2">
                                    {kp.resourceType !== "url" && (
                                      <div className="flex items-center gap-1 p-0.5 bg-surface-muted border border-line rounded-lg w-fit text-xs font-semibold">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleUpdateKeyPoint(section.id, kp.id, {
                                              resourceSource: "url",
                                            })
                                          }
                                          className={`px-2.5 py-1 rounded-md text-[11px] cursor-pointer ${
                                            kp.resourceSource === "url"
                                              ? "bg-surface text-fg shadow-2xs"
                                              : "text-fg-tertiary"
                                          }`}
                                        >
                                          Online URL
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleUpdateKeyPoint(section.id, kp.id, {
                                              resourceSource: "upload",
                                            })
                                          }
                                          className={`px-2.5 py-1 rounded-md text-[11px] cursor-pointer ${
                                            kp.resourceSource === "upload"
                                              ? "bg-surface text-fg shadow-2xs"
                                              : "text-fg-tertiary"
                                          }`}
                                        >
                                          Upload File
                                        </button>
                                      </div>
                                    )}

                                    {kp.resourceSource === "upload" && kp.resourceType !== "url" ? (
                                      <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-dashed border-line-strong bg-surface-subtle hover:bg-surface-muted cursor-pointer text-xs text-fg-tertiary">
                                        <span className="flex items-center gap-2 truncate">
                                          <Upload className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                                          <span className="truncate">
                                            {kp.resourceName || "Choose file from device..."}
                                          </span>
                                        </span>
                                        <input
                                          type="file"
                                          accept={
                                            kp.resourceType === "image"
                                              ? "image/*"
                                              : kp.resourceType === "video"
                                                ? "video/*"
                                                : undefined
                                          }
                                          onChange={(e) => {
                                            const f = e.target.files?.[0];
                                            if (f) handleKeyPointFileUpload(section.id, kp.id, f);
                                          }}
                                          className="hidden"
                                        />
                                      </label>
                                    ) : (
                                      <div className="flex items-center gap-2">
                                        <Link2 className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
                                        <input
                                          type="url"
                                          value={kp.resourceValue || ""}
                                          onChange={(e) =>
                                            handleUpdateKeyPoint(section.id, kp.id, {
                                              resourceValue: e.target.value,
                                            })
                                          }
                                          placeholder={
                                            kp.resourceType === "video"
                                              ? "https://youtu.be/... or https://.../video.mp4"
                                              : kp.resourceType === "image"
                                                ? "https://.../photo.png"
                                                : "https://..."
                                          }
                                          className="flex-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-fg-soft outline-none focus:border-brand"
                                        />
                                      </div>
                                    )}

                                    {kp.resourceType === "image" && kp.resourceValue && (
                                      <img
                                        src={kp.resourceValue}
                                        alt={kp.title || "Preview"}
                                        className="w-full max-h-40 object-contain rounded-lg border border-line bg-surface-subtle"
                                      />
                                    )}
                                    {kp.resourceType === "video" &&
                                      kp.resourceValue &&
                                      (embedUrl ? (
                                        <iframe
                                          src={embedUrl}
                                          title={kp.title || "Video preview"}
                                          className="w-full aspect-video rounded-lg border border-line"
                                          allowFullScreen
                                        />
                                      ) : (
                                        <video
                                          src={kp.resourceValue}
                                          controls
                                          className="w-full aspect-video rounded-lg border border-line bg-scrim"
                                        />
                                      ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => handleAddKeyPoint(section.id)}
                    className="text-xs font-semibold text-fg-muted hover:text-fg-secondary hover:underline flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add key point
                  </button>
                </div>
              </div>
            </div>
          ))}

          {/* Add Section Button (DESIGN.md subtle greyish text button) */}
          <div className="flex justify-end pt-1 pb-2">
            <button
              type="button"
              onClick={handleAddSection}
              className="text-xs font-semibold text-fg-muted hover:text-fg-secondary hover:underline flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add section
            </button>
          </div>
        </div>
      </DrawerShell>

      {/* ── Page-Level Import Side Drawer (CSV & JSON) ── */}
      <DrawerShell
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        title="Import Feature Upgrades (CSV / JSON)"
        subtitle="Import multiple features, page toggles, sections, and key points with resources in one file."
        icon={<Upload className="w-4 h-4 text-brand-fg" />}
        width="max-w-2xl"
        footer={
          <div className="flex items-center justify-between w-full">
            <button
              type="button"
              onClick={() => setIsImportOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-fg-tertiary hover:text-fg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleRunImport}
              className="px-5 py-2 rounded-full bg-brand hover:bg-primary-800-alt text-fg-on-emphasis text-xs font-semibold shadow-xs cursor-pointer"
            >
              Import
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="border border-line rounded-xl bg-surface p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-fg-secondary cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload .csv / .json</span>
                  <input
                    type="file"
                    accept=".csv,.json,text/csv,application/json"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleImportFile(f);
                    }}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={() =>
                    downloadCsvFile("sample-feature-upgrades-import.csv", SAMPLE_FEATURE_UPGRADES_CSV)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-secondary cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Sample CSV</span>
                </button>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setImportText(SAMPLE_FEATURE_UPGRADES_CSV)}
                  className="text-xs font-semibold text-brand-fg hover:underline cursor-pointer"
                >
                  Load sample CSV
                </button>
                <button
                  type="button"
                  onClick={() => setImportText(SAMPLE_IMPORT_JSON)}
                  className="text-xs font-semibold text-fg-muted hover:underline cursor-pointer"
                >
                  Load sample JSON
                </button>
              </div>
            </div>

            <textarea
              rows={10}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="Paste CSV (module_id,feature_name,is_active,section_heading,section_description,point_title,point_description,resource_type,resource_value,resource_name) or JSON..."
              className="w-full rounded-xl border border-line bg-surface-subtle p-3 text-xs font-mono text-fg-soft outline-none focus:border-brand resize-y"
            />
          </div>

          {/* Page Settings & Toggle Controls */}
          <div className="border border-line rounded-xl bg-surface p-4 space-y-3">
            <h4 className="text-xs font-bold text-fg">Import Settings &amp; Page Toggles</h4>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-fg-secondary">Drawer Active Toggle:</span>
                <select
                  value={importActiveSetting}
                  onChange={(e) =>
                    setImportActiveSetting(e.target.value as "from_file" | "active" | "inactive")
                  }
                  className="h-8 px-2.5 rounded-lg border border-line bg-surface text-xs font-medium text-fg-soft outline-none"
                >
                  <option value="from_file">Use is_active from file</option>
                  <option value="active">Enable all imported (Active)</option>
                  <option value="inactive">Disable all imported (Inactive)</option>
                </select>
              </div>

              <div className="flex items-center gap-3 text-xs text-fg-tertiary">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === "merge"}
                    onChange={() => setImportMode("merge")}
                  />
                  <span>Merge by module</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === "replace"}
                    onChange={() => setImportMode("replace")}
                  />
                  <span>Replace all</span>
                </label>
              </div>
            </div>
          </div>
        </div>
      </DrawerShell>

      {/* Linked Plans Modal */}
      <Modal
        isOpen={Boolean(linkedPlansModalItem)}
        onClose={() => setLinkedPlansModalItem(null)}
        title={
          linkedPlansModalItem
            ? `Linked Plans · ${linkedPlansModalItem.item.featureName}`
            : "Linked Plans"
        }
        maxWidth="md"
        footer={
          <div className="flex justify-end w-full">
            <button
              type="button"
              onClick={() => setLinkedPlansModalItem(null)}
              className="h-9 px-4 rounded-xl bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        }
      >
        {linkedPlansModalItem && (
          <div className="space-y-2.5">
            {linkedPlansModalItem.plans.length === 0 ? (
              <p className="text-xs text-fg-muted m-0">
                No plans currently include this entry.
              </p>
            ) : (
              linkedPlansModalItem.plans.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-line bg-surface-subtle/70"
                >
                  <div>
                    <div className="text-xs font-semibold text-fg">{p.name}</div>
                    <div className="text-[11px] text-fg-muted">
                      {p.industry} · {p.category} · {p.tier}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                      p.active ? "bg-success-50 text-success-fg-700" : "bg-surface-strong text-fg-tertiary"
                    }`}
                  >
                    {p.active ? "Active" : "Inactive"}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </Modal>

      {/* Live Preview using actual UpgradeFeatureDrawer */}
      <UpgradeFeatureDrawer
        gate={
          previewItem
            ? {
                allowed: false,
                moduleId: previewItem.moduleId,
                moduleName: previewItem.featureName,
                targetCategory: "EHR",
                targetTier: "Starter",
              }
            : null
        }
        entryOverride={previewItem}
        featureLabel={previewItem?.featureName}
        showUpgradeBanner={previewMode === "upgrade"}
        previewMode={previewMode}
        onPreviewModeChange={setPreviewMode}
        onClose={() => {
          setPreviewItem(null);
          setPreviewMode("normal");
        }}
        onExplorePlans={() => {
          toast.info("Explore plans clicked (Admin Preview)");
          setPreviewItem(null);
        }}
      />
    </div>
  );
}
