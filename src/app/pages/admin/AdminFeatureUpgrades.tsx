import React, { useMemo, useState } from "react";
import {
  Box,
  Check,
  ChevronDown,
  Copy,
  Download,
  Edit2,
  Eye,
  FileCode,
  FileText,
  FolderTree,
  Layers,
  Link2,
  Lock,
  Menu,
  MoreHorizontal,
  Plug,
  Plus,
  Puzzle,
  Sparkles,
  Tag,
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
import { Switch } from "../../components/ui/switch";
import PremiumSelect from "../../components/ui/PremiumSelect";
import UpgradeFeatureDrawer from "../../components/billing/UpgradeFeatureDrawer";
import { AVAILABLE_PLAN_MODULES, getStoredPlans, type IndustryPlan } from "../../../lib/plansBillingStore";
import { buildModuleTree, DEFAULT_PLAN_NODE_KEYS, type ModuleTreeNode } from "../../../lib/planModuleTree";
import {
  useFeatureUpgradeCms,
  useFeatureCategories,
  useFeatureCatalogNodes,
  FeatureUpgradeCmsEntry,
  FeatureUpgradeBenefitItem,
  FeatureUpgradeSection,
  FeatureUpgradeResourceType,
  FeatureDetailCategory,
  FeatureCategoryItem,
  FeatureCatalogNode,
  CatalogNodeKind,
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
  const { categories: featureCategories, upsertCategory, removeCategory } = useFeatureCategories();
  const { nodeOverrides, upsertCatalogNode, removeCatalogNode } = useFeatureCatalogNodes();

  const [activeMode, setActiveMode] = useState<"catalog" | "details" | "categories">("details");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft" | "empty">("all");
  const [typeFilter, setTypeFilter] = useState<"all" | FeatureDetailCategory>("all");
  const [catalogAccessFilter, setCatalogAccessFilter] = useState<"all" | "default" | "gated">("all");
  const [catalogExpanded, setCatalogExpanded] = useState<Record<string, boolean>>({
    clients: true,
    telephony: true,
    messaging: true,
  });
  const [detailsExpanded, setDetailsExpanded] = useState<Record<string, boolean>>({
    clients: true,
    telephony: true,
    messaging: true,
  });
  const [openCatalogMenuKey, setOpenCatalogMenuKey] = useState<string | null>(null);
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
  const [marketingName, setMarketingName] = useState<string>("");
  const [featureCategoryId, setFeatureCategoryId] = useState<string>("");
  const [cmsTargetExpanded, setCmsTargetExpanded] = useState<Record<string, boolean>>({});
  const [isTargetDropdownOpen, setIsTargetDropdownOpen] = useState<boolean>(false);

  // Add/Edit Catalog Node Drawer state
  const [isNodeDrawerOpen, setIsNodeDrawerOpen] = useState(false);
  const [editingNodeKey, setEditingNodeKey] = useState<string | null>(null);
  const [nodeParentKey, setNodeParentKey] = useState<string | null>(null);
  const [nodeName, setNodeName] = useState("");
  const [nodeKeyDraft, setNodeKeyDraft] = useState("");
  const [nodeKind, setNodeKind] = useState<"module" | "feature" | "integration">("module");
  const [nodeMarketingName, setNodeMarketingName] = useState("");
  const [nodeFeatureCategoryId, setNodeFeatureCategoryId] = useState("");
  const [nodeLinkedModule, setNodeLinkedModule] = useState("");
  const [nodeFeatureSwitch, setNodeFeatureSwitch] = useState("");
  const [nodeIsGated, setNodeIsGated] = useState(true);
  const [nodeIsActive, setNodeIsActive] = useState(true);

  // Feature Category Drawer state
  const [isCategoryDrawerOpen, setIsCategoryDrawerOpen] = useState(false);
  const [editingCategoryItem, setEditingCategoryItem] = useState<FeatureCategoryItem | null>(null);
  const [catName, setCatName] = useState("");
  const [catDescription, setCatDescription] = useState("");
  const [catIsActive, setCatIsActive] = useState(true);
  const [catLinkedKeys, setCatLinkedKeys] = useState<string[]>([]);
  const [catFeatureSearch, setCatFeatureSearch] = useState("");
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

  // Enrich base module tree with custom catalog nodes & overrides
  const catalogTree = useMemo(() => {
    const baseTree = buildModuleTree(AVAILABLE_PLAN_MODULES);
    const customNodes = Object.values(nodeOverrides).filter((n) => n.isCustom);

    const attachCustomChildren = (node: ModuleTreeNode): ModuleTreeNode => {
      const children = (node.children || []).map(attachCustomChildren);
      const extra = customNodes
        .filter((c) => c.parentKey === node.key)
        .map(
          (c): ModuleTreeNode => ({
            key: c.key,
            label: c.name,
            level: Math.min(4, node.level + 1) as 1 | 2 | 3 | 4,
            kind: c.kind === "integration" ? "feature" : c.kind === "submodule" ? "submodule" : c.kind === "module" ? "module" : "feature",
            isDefault: c.isDefault,
            children: [],
          })
        );
      return {
        ...node,
        children: [...children, ...extra].map(attachCustomChildren),
      };
    };

    const topCustom = customNodes
      .filter((c) => !c.parentKey)
      .map(
        (c): ModuleTreeNode =>
          attachCustomChildren({
            key: c.key,
            label: c.name,
            level: 1,
            kind: c.kind === "integration" ? "feature" : c.kind === "submodule" ? "submodule" : c.kind === "module" ? "module" : "feature",
            isDefault: c.isDefault,
            children: [],
          })
      );

    return [...baseTree.map(attachCustomChildren), ...topCustom];
  }, [nodeOverrides]);

  const flatCatalogNodes = useMemo(() => {
    const list: Array<{ node: ModuleTreeNode; meta: FeatureCatalogNode }> = [];
    const walk = (nodes: ModuleTreeNode[], parentKey?: string) => {
      for (const n of nodes) {
        const override = nodeOverrides[n.key];
        const isIntegration =
          n.key.startsWith("settings.integrations.") ||
          override?.kind === "integration";
        const defaultKind: CatalogNodeKind = isIntegration
          ? "integration"
          : n.kind === "submodule"
          ? "submodule"
          : n.kind === "module"
          ? "module"
          : "feature";
        const meta: FeatureCatalogNode = {
          key: n.key,
          name: override?.name || n.label,
          marketingName: override?.marketingName,
          featureCategoryId: override?.featureCategoryId,
          featureCategoryName:
            override?.featureCategoryName ||
            featureCategories.find((c) => c.id === override?.featureCategoryId)?.name,
          kind: override?.kind || defaultKind,
          parentKey: override?.parentKey ?? parentKey,
          linkedModule: override?.linkedModule,
          featureSwitch: override?.featureSwitch,
          isDefault: override?.isDefault ?? Boolean(n.isDefault || DEFAULT_PLAN_NODE_KEYS.has(n.key)),
          isGated: override?.isGated ?? !(n.isDefault || DEFAULT_PLAN_NODE_KEYS.has(n.key)),
          isActive: override?.isActive ?? true,
          isCustom: override?.isCustom,
          updatedAt: override?.updatedAt || "",
        };
        list.push({ node: n, meta });
        if (n.children?.length) walk(n.children, n.key);
      }
    };
    walk(catalogTree);
    return list;
  }, [catalogTree, nodeOverrides, featureCategories]);

  const catalogMetaByKey = useMemo(() => {
    const map = new Map<string, FeatureCatalogNode>();
    for (const item of flatCatalogNodes) map.set(item.node.key, item.meta);
    return map;
  }, [flatCatalogNodes]);

  const entryByFeatureKey = useMemo(() => {
    const map = new Map<string, FeatureUpgradeCmsEntry>();
    for (const e of entries) {
      if (e.featureKey && e.featureKey !== "__unassigned__") {
        map.set(e.featureKey, e);
      } else if (e.moduleId) {
        map.set(e.moduleId, e);
      }
    }
    return map;
  }, [entries]);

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
    setMarketingName("");
    setFeatureCategoryId("");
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
    const resolvedKey = item.featureKey && item.featureKey !== "__unassigned__" ? item.featureKey : item.moduleId || "";
    setFeatureKey(resolvedKey);
    const catMeta = catalogMetaByKey.get(resolvedKey);
    setCmsTargetExpanded({});
    setIsTargetDropdownOpen(false);
    setFeatureName(item.featureName);
    setMarketingName(item.marketingName || catMeta?.marketingName || "");
    setFeatureCategoryId(item.featureCategoryId || catMeta?.featureCategoryId || "");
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

    const selectedCatObj = featureCategories.find((c) => c.id === featureCategoryId);
    const payload = {
      targetType,
      moduleId,
      featureKey: featureKey || "__unassigned__",
      featureName: resolvedFeatureName,
      marketingName: marketingName.trim() || undefined,
      featureCategoryId: featureCategoryId || undefined,
      featureCategoryName: selectedCatObj?.name || undefined,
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

    if (featureKey && featureKey !== "__unassigned__") {
      const existingMeta = catalogMetaByKey.get(featureKey);
      if (existingMeta) {
        upsertCatalogNode({
          ...existingMeta,
          marketingName: marketingName.trim() || existingMeta.marketingName,
          featureCategoryId: featureCategoryId || existingMeta.featureCategoryId,
          featureCategoryName: selectedCatObj?.name || existingMeta.featureCategoryName,
        });
      }
    }

    if (editingItem) {
      updateEntry(editingItem.id, payload);
      toast.success(`Updated upgrade content for "${payload.featureName}"`);
    } else {
      addEntry(payload);
      toast.success(`Created upgrade content for "${payload.featureName}"`);
    }
    setIsDrawerOpen(false);
  };

  // Open Detail Drawer directly for any Catalog / Details tree node
  const handleOpenDetailForNode = (node: ModuleTreeNode) => {
    const existing = entryByFeatureKey.get(node.key);
    if (existing) {
      handleOpenEdit(existing);
      return;
    }
    const meta = catalogMetaByKey.get(node.key);
    const rootMod = node.key.split(".")[0];
    const isInt = meta?.kind === "integration" || node.key.startsWith("settings.integrations.");
    setEditingItem(null);
    setOpenKeyPointId(null);
    setTargetType(isInt ? "integration" : node.kind === "module" ? "module" : node.kind === "submodule" ? "subfeature" : "feature");
    setModuleId(isInt ? node.key.split(".").pop() || rootMod : rootMod);
    setFeatureKey(node.key);
    setCmsTargetExpanded({});
    setIsTargetDropdownOpen(false);
    setFeatureName(meta?.name || node.label);
    setMarketingName(meta?.marketingName || "");
    setFeatureCategoryId(meta?.featureCategoryId || "");
    setHeaderTitle(meta?.marketingName || meta?.name || node.label);
    setHeaderDescription("");
    setHeaderImageUrl("");
    setRating("4.8");
    setIsRecommended(false);
    setIncludedInPlan(false);
    setSections([createEmptySection()]);
    setIsActive(meta?.isActive ?? true);
    setIsDrawerOpen(true);
  };

  // Catalog Node Drawer Handlers
  const slugifyNodeKey = (name: string, parentKey: string | null) => {
    const slug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (!slug) return "";
    return parentKey ? `${parentKey}.${slug}` : slug;
  };

  const handleOpenAddNode = (parentKey: string | null = null) => {
    setEditingNodeKey(null);
    setNodeParentKey(parentKey);
    setNodeName("");
    setNodeKeyDraft("");
    setNodeKind(parentKey ? "feature" : "module");
    setNodeMarketingName("");
    setNodeFeatureCategoryId("");
    setNodeLinkedModule("");
    setNodeFeatureSwitch("");
    setNodeIsGated(true);
    setNodeIsActive(true);
    setIsNodeDrawerOpen(true);
  };

  const handleOpenEditNode = (meta: FeatureCatalogNode) => {
    setEditingNodeKey(meta.key);
    setNodeParentKey(meta.parentKey || null);
    setNodeName(meta.name);
    setNodeKeyDraft(meta.key);
    setNodeKind(meta.kind === "integration" ? "integration" : meta.kind === "module" || meta.kind === "submodule" ? "module" : "feature");
    setNodeMarketingName(meta.marketingName || "");
    setNodeFeatureCategoryId(meta.featureCategoryId || "");
    setNodeLinkedModule(meta.linkedModule || "");
    setNodeFeatureSwitch(meta.featureSwitch || "");
    setNodeIsGated(meta.isGated);
    setNodeIsActive(meta.isActive);
    setIsNodeDrawerOpen(true);
  };

  const handleSaveCatalogNode = () => {
    if (!nodeName.trim()) {
      toast.error("Please enter a node name");
      return;
    }
    const finalKey = editingNodeKey || slugifyNodeKey(nodeName, nodeParentKey);
    if (!finalKey) {
      toast.error("Please enter a valid name to generate key");
      return;
    }
    const selectedCat = featureCategories.find((c) => c.id === nodeFeatureCategoryId);
    const existing = editingNodeKey ? catalogMetaByKey.get(editingNodeKey) : undefined;
    upsertCatalogNode({
      key: finalKey,
      name: nodeName.trim(),
      marketingName: nodeMarketingName.trim() || undefined,
      featureCategoryId: nodeFeatureCategoryId || undefined,
      featureCategoryName: selectedCat?.name || undefined,
      kind: existing?.kind === "submodule" && nodeKind === "module" ? "submodule" : nodeKind,
      parentKey: editingNodeKey ? existing?.parentKey : nodeParentKey || undefined,
      linkedModule: nodeLinkedModule || undefined,
      featureSwitch: nodeFeatureSwitch || undefined,
      isDefault: !nodeIsGated,
      isGated: nodeIsGated,
      isActive: nodeIsActive,
      isCustom: existing ? existing.isCustom : true,
      updatedAt: new Date().toISOString(),
    });
    toast.success(editingNodeKey ? `Updated "${nodeName.trim()}"` : `Added "${nodeName.trim()}" to catalog`);
    setIsNodeDrawerOpen(false);
  };

  // Feature Category Drawer Handlers
  const handleOpenAddCategory = () => {
    setEditingCategoryItem(null);
    setCatName("");
    setCatDescription("");
    setCatIsActive(true);
    setCatLinkedKeys([]);
    setCatFeatureSearch("");
    setIsCategoryDrawerOpen(true);
  };

  const handleOpenEditCategory = (cat: FeatureCategoryItem) => {
    setEditingCategoryItem(cat);
    setCatName(cat.name);
    setCatDescription(cat.description || "");
    setCatIsActive(cat.isActive);
    const linkedFromNodes = flatCatalogNodes
      .filter((x) => x.meta.featureCategoryId === cat.id)
      .map((x) => x.meta.key);
    setCatLinkedKeys(Array.from(new Set([...(cat.linkedFeatureKeys || []), ...linkedFromNodes])));
    setCatFeatureSearch("");
    setIsCategoryDrawerOpen(true);
  };

  const handleSaveCategory = () => {
    if (!catName.trim()) {
      toast.error("Please enter a category name");
      return;
    }
    const id = editingCategoryItem?.id || `fcat-${Date.now()}`;
    const item: FeatureCategoryItem = {
      id,
      name: catName.trim(),
      description: catDescription.trim() || undefined,
      isActive: catIsActive,
      linkedFeatureKeys: catLinkedKeys,
      createdAt: editingCategoryItem?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    upsertCategory(item);
    // Sync linked features onto catalog nodes
    for (const key of catLinkedKeys) {
      const meta = catalogMetaByKey.get(key);
      if (meta && meta.featureCategoryId !== id) {
        upsertCatalogNode({
          ...meta,
          featureCategoryId: id,
          featureCategoryName: item.name,
        });
      }
    }
    toast.success(editingCategoryItem ? `Updated category "${item.name}"` : `Created category "${item.name}"`);
    setIsCategoryDrawerOpen(false);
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

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return featureCategories;
    return featureCategories.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.description || "").toLowerCase().includes(q)
    );
  }, [featureCategories, searchQuery]);

  const categoryColumns: TableColumn<FeatureCategoryItem>[] = [
    {
      id: "name",
      header: "CATEGORY",
      align: "left",
      width: "24%",
      render: (cat) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-semibold text-fg">{cat.name}</span>
          {cat.description && (
            <span className="text-[11px] text-fg-muted line-clamp-1">{cat.description}</span>
          )}
        </div>
      ),
    },
    {
      id: "linkedFeatures",
      header: "LINKED FEATURES",
      align: "left",
      width: "44%",
      render: (cat) => {
        const linkedFromNodes = flatCatalogNodes
          .filter((x) => x.meta.featureCategoryId === cat.id)
          .map((x) => x.meta.name);
        const linkedFromList = (cat.linkedFeatureKeys || []).map(
          (k) => catalogMetaByKey.get(k)?.name || k
        );
        const allLinked = Array.from(new Set([...linkedFromNodes, ...linkedFromList]));
        if (allLinked.length === 0) {
          return <span className="text-xs text-fg-muted">No features linked</span>;
        }
        return (
          <div className="flex items-center gap-1.5 flex-wrap">
            {allLinked.slice(0, 4).map((lbl) => (
              <span
                key={lbl}
                className="inline-flex items-center px-2 py-0.5 rounded-full bg-surface-muted border border-line text-[11px] font-medium text-fg-secondary"
              >
                {lbl}
              </span>
            ))}
            {allLinked.length > 4 && (
              <span className="text-[11px] font-semibold text-fg-muted">
                +{allLinked.length - 4} more
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: "status",
      header: "STATUS",
      align: "left",
      width: "14%",
      render: (cat) => (
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
            cat.isActive
              ? "bg-success-50 text-success-fg-700"
              : "bg-surface-strong text-fg-tertiary"
          }`}
        >
          {cat.isActive ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      id: "updatedAt",
      header: "UPDATED",
      align: "left",
      width: "18%",
      render: (cat) => (
        <span className="text-xs text-fg-muted font-mono tabular-nums">
          {cat.updatedAt ? cat.updatedAt.slice(0, 10) : "—"}
        </span>
      ),
    },
  ];

  const categoryRowActions: TableRowAction<FeatureCategoryItem>[] = [
    {
      label: "Edit & Link Features",
      icon: <Edit2 className="w-3.5 h-3.5" />,
      onClick: (cat) => handleOpenEditCategory(cat),
    },
    {
      label: "Toggle Active",
      icon: <Check className="w-3.5 h-3.5" />,
      onClick: (cat) => {
        upsertCategory({ ...cat, isActive: !cat.isActive });
        toast.success(`"${cat.name}" is now ${!cat.isActive ? "Active" : "Inactive"}`);
      },
    },
    {
      label: "Delete",
      icon: <Trash2 className="w-3.5 h-3.5" />,
      isDanger: true,
      onClick: (cat) => {
        removeCategory(cat.id);
        toast.success(`Deleted category "${cat.name}"`);
      },
    },
  ];

  const nodeMatchesFilter = (node: ModuleTreeNode, mode: "catalog" | "details"): boolean => {
    const meta = catalogMetaByKey.get(node.key);
    const q = searchQuery.trim().toLowerCase();
    const matchesSelf = (() => {
      if (typeFilter !== "all") {
        const k = meta?.kind || node.kind;
        const mapped: FeatureDetailCategory =
          k === "integration" ? "integration" : k === "submodule" ? "subfeature" : k === "module" ? "module" : "feature";
        if (mapped !== typeFilter) return false;
      }
      if (mode === "catalog" && catalogAccessFilter !== "all") {
        const isDef = Boolean(meta?.isDefault);
        if (catalogAccessFilter === "default" && !isDef) return false;
        if (catalogAccessFilter === "gated" && isDef) return false;
      }
      if (mode === "details" && statusFilter !== "all") {
        const entry = entryByFeatureKey.get(node.key);
        const st = entry ? getFeatureDetailStatus(entry) : "empty";
        if (st !== statusFilter) return false;
      }
      if (!q) return true;
      return (
        (meta?.name || node.label).toLowerCase().includes(q) ||
        node.key.toLowerCase().includes(q) ||
        (meta?.marketingName || "").toLowerCase().includes(q) ||
        (meta?.featureCategoryName || "").toLowerCase().includes(q)
      );
    })();
    if (matchesSelf) return true;
    return Boolean(node.children?.some((c) => nodeMatchesFilter(c, mode)));
  };

  const renderTreeRows = (nodes: ModuleTreeNode[], mode: "catalog" | "details", depth = 0): React.ReactNode => {
    return nodes
      .filter((n) => nodeMatchesFilter(n, mode))
      .map((node) => {
        const meta = catalogMetaByKey.get(node.key)!;
        const hasChildren = Boolean(node.children && node.children.length > 0);
        const expandedMap = mode === "catalog" ? catalogExpanded : detailsExpanded;
        const setExpandedMap = mode === "catalog" ? setCatalogExpanded : setDetailsExpanded;
        const isOpen = Boolean(expandedMap[node.key]) || Boolean(searchQuery.trim());
        const entry = entryByFeatureKey.get(node.key);
        const detailStatus = entry ? getFeatureDetailStatus(entry) : "empty";
        const linkedPlans = entry
          ? getLinkedPlansForItem(entry)
          : allPlans.filter((p) => {
              const root = node.key.split(".")[0];
              return Boolean(p.modules?.includes(root) || p.moduleAccess?.[node.key] === "yes");
            });
        const paddingLeft = 16 + depth * 28;
        const kindLabel =
          meta.kind === "integration"
            ? "Integration"
            : meta.kind === "submodule"
            ? "Sub-module"
            : meta.kind === "module"
            ? "Module"
            : "Feature";
        const NodeIcon =
          meta.kind === "integration"
            ? Plug
            : meta.kind === "module" || meta.kind === "submodule"
            ? Box
            : Puzzle;

        return (
          <React.Fragment key={`${mode}-${node.key}`}>
            <div
              onClick={() => {
                if (mode === "details") handleOpenDetailForNode(node);
              }}
              className={`flex items-center justify-between gap-4 py-2.5 pr-4 border-t border-line-subtle transition-colors ${
                mode === "details"
                  ? "hover:bg-surface-subtle/80 cursor-pointer"
                  : "hover:bg-surface-subtle/50"
              } ${!meta.isActive ? "opacity-60" : ""}`}
              style={{ paddingLeft: `${paddingLeft}px` }}
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                {hasChildren ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpandedMap((prev) => ({ ...prev, [node.key]: !prev[node.key] }));
                    }}
                    className="mt-1 w-5 h-5 rounded-md flex items-center justify-center text-fg-subtle hover:text-fg hover:bg-surface-muted shrink-0 cursor-pointer"
                    aria-label={isOpen ? "Collapse" : "Expand"}
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${isOpen ? "rotate-0" : "-rotate-90"}`}
                    />
                  </button>
                ) : (
                  <span className="w-5 shrink-0" />
                )}

                <NodeIcon className="w-4 h-4 text-fg-muted mt-0.5 shrink-0" />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs sm:text-[13px] font-semibold text-fg truncate">
                      {meta.name}
                    </span>
                    <span className="text-[11px] text-fg-muted">
                      {kindLabel}
                      {hasChildren ? ` · ${node.children!.length} ${node.children!.length === 1 ? "child" : "children"}` : ""}
                    </span>
                    {meta.isDefault && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-success-50 text-success-fg-700 text-[10px] font-semibold">
                        <Check className="w-2.5 h-2.5" />
                        Default
                      </span>
                    )}
                    {meta.featureCategoryName && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary-50/70 text-brand-fg text-[10px] font-semibold">
                        <Tag className="w-2.5 h-2.5" />
                        {meta.featureCategoryName}
                      </span>
                    )}
                    {meta.marketingName && (
                      <span className="text-[11px] text-fg-secondary italic truncate">
                        “{meta.marketingName}”
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <span className="text-[11px] font-mono text-fg-muted">{node.key}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigator.clipboard?.writeText(node.key);
                        toast.success(`Copied "${node.key}"`);
                      }}
                      className="text-fg-subtle hover:text-fg-secondary cursor-pointer"
                      title="Copy key"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    {meta.linkedModule && (
                      <span className="text-[11px] text-fg-muted">
                        Linked to module {meta.linkedModule}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {mode === "catalog" ? (
                <div className="flex items-center gap-2.5 shrink-0 relative">
                  <Switch
                    checked={meta.isActive}
                    onCheckedChange={(checked) => {
                      upsertCatalogNode({ ...meta, isActive: checked });
                      toast.success(`${meta.name} ${checked ? "enabled" : "disabled"}`);
                    }}
                  />
                  {(meta.kind === "module" || meta.kind === "submodule") && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenAddNode(node.key);
                      }}
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-fg-muted hover:text-fg hover:bg-surface-muted cursor-pointer"
                      title={`Add child under ${meta.name}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenCatalogMenuKey(openCatalogMenuKey === node.key ? null : node.key);
                    }}
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-fg-muted hover:text-fg hover:bg-surface-muted cursor-pointer"
                    title="Actions"
                  >
                    <MoreHorizontal className="w-3.5 h-3.5" />
                  </button>
                  {openCatalogMenuKey === node.key && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 top-8 w-44 rounded-xl border border-line bg-surface shadow-lg z-30 py-1 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setOpenCatalogMenuKey(null);
                          handleOpenEditNode(meta);
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-surface-subtle flex items-center gap-2 text-fg-secondary cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        Edit Node
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenCatalogMenuKey(null);
                          handleOpenDetailForNode(node);
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-surface-subtle flex items-center gap-2 text-fg-secondary cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Feature Details
                      </button>
                      {meta.isCustom && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpenCatalogMenuKey(null);
                            removeCatalogNode(node.key);
                            toast.success(`Removed "${meta.name}"`);
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-surface-subtle flex items-center gap-2 text-danger-fg-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (entry) {
                        setLinkedPlansModalItem({ item: entry, plans: linkedPlans });
                      }
                    }}
                    className="text-[11px] font-semibold text-brand-fg hover:underline tabular-nums cursor-pointer"
                  >
                    {linkedPlans.length} {linkedPlans.length === 1 ? "plan" : "plans"}
                  </button>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      detailStatus === "published"
                        ? "bg-success-50 text-success-fg-700"
                        : detailStatus === "draft"
                        ? "bg-warning-bg-alt text-warning-fg-700"
                        : "bg-surface-muted text-fg-muted"
                    }`}
                  >
                    {detailStatus === "published" ? "Published" : detailStatus === "draft" ? "Draft" : "Empty"}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenDetailForNode(node);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-[11px] font-semibold text-fg-secondary cursor-pointer"
                  >
                    <Edit2 className="w-3 h-3" />
                    {entry ? "Edit" : "Add Details"}
                  </button>
                </div>
              )}
            </div>
            {hasChildren && isOpen && renderTreeRows(node.children!, mode, depth + 1)}
          </React.Fragment>
        );
      });
  };

  return (
    <div className="min-h-screen bg-canvas pb-16" onClick={() => openCatalogMenuKey && setOpenCatalogMenuKey(null)}>
      <div className="w-full px-6 pt-5 space-y-5">
        <PageHeader
          title="Feature Details & Catalog"
          subtitle="Manage the module/feature catalog hierarchy, rich feature details, and feature categories."
        />

        <PageTopBar
          modes={[
            { id: "catalog", label: "Catalog", icon: <FolderTree className="w-3.5 h-3.5" /> },
            { id: "details", label: "Details", icon: <Sparkles className="w-3.5 h-3.5" /> },
            { id: "categories", label: "Feature Categories", icon: <Tag className="w-3.5 h-3.5" />, badge: featureCategories.length },
          ]}
          activeMode={activeMode}
          onModeChange={(m) => setActiveMode(m as "catalog" | "details" | "categories")}
          leftElement={
            activeMode === "categories" ? undefined : (
              <div className="flex items-center gap-2">
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as "all" | FeatureDetailCategory)}
                  className="h-[36px] px-3 bg-surface border border-line-alt rounded-xl text-xs font-semibold text-fg-secondary-alt outline-none cursor-pointer shadow-2xs hover:border-line-strong-alt transition-colors"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <option value="all">All types</option>
                  <option value="module">Module</option>
                  <option value="subfeature">Sub-module</option>
                  <option value="feature">Feature</option>
                  <option value="integration">Integration</option>
                </select>
                {activeMode === "catalog" ? (
                  <select
                    value={catalogAccessFilter}
                    onChange={(e) => setCatalogAccessFilter(e.target.value as "all" | "default" | "gated")}
                    className="h-[36px] px-3 bg-surface border border-line-alt rounded-xl text-xs font-semibold text-fg-secondary-alt outline-none cursor-pointer shadow-2xs hover:border-line-strong-alt transition-colors"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <option value="all">All access</option>
                    <option value="default">Default</option>
                    <option value="gated">Gated</option>
                  </select>
                ) : (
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
                )}
              </div>
            )
          }
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder={
            activeMode === "catalog"
              ? "Search by name or key..."
              : activeMode === "categories"
              ? "Search feature categories..."
              : "Search feature details..."
          }
          onClearAllFilters={() => {
            setTypeFilter("all");
            setStatusFilter("all");
            setCatalogAccessFilter("all");
            setSearchQuery("");
          }}
          onImport={activeMode === "details" ? () => setIsImportOpen(true) : undefined}
          primaryAction={
            activeMode === "catalog"
              ? {
                  label: "Add module",
                  icon: <Plus className="w-3.5 h-3.5" />,
                  onClick: () => handleOpenAddNode(null),
                }
              : activeMode === "categories"
              ? {
                  label: "Add Category",
                  icon: <Plus className="w-3.5 h-3.5" />,
                  onClick: handleOpenAddCategory,
                }
              : {
                  label: "Add Feature Detail",
                  icon: <Plus className="w-3.5 h-3.5" />,
                  onClick: handleOpenAdd,
                }
          }
        />

        {activeMode === "catalog" && (
          <div className="border border-line rounded-xl bg-surface overflow-hidden shadow-2xs">
            {renderTreeRows(catalogTree, "catalog")}
          </div>
        )}

        {activeMode === "details" && (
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
        )}

        {activeMode === "categories" && (
          <TableComponent<FeatureCategoryItem>
            data={filteredCategories}
            columns={categoryColumns}
            rowActions={categoryRowActions}
            onRowClick={(cat) => handleOpenEditCategory(cat)}
            getRowId={(cat) => cat.id}
            enableSelection={false}
            defaultRowsPerPage={20}
            emptyMessage="No feature categories found."
            tableId="admin-feature-categories-table"
          />
        )}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-fg-soft">
                  Marketing Name
                </label>
                <input
                  type="text"
                  value={marketingName}
                  onChange={(e) => setMarketingName(e.target.value)}
                  placeholder="e.g., Smart AI Receptionist"
                  className="w-full h-10 px-3 rounded-xl border border-line bg-surface text-xs font-medium text-fg-soft outline-none focus:border-brand"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-fg-soft">
                  Feature Category
                </label>
                <PremiumSelect
                  ariaLabel="Feature Category"
                  value={featureCategoryId}
                  options={[
                    { value: "", label: "Select category..." },
                    ...featureCategories.map((c) => ({ value: c.id, label: c.name })),
                  ]}
                  onChange={(val) => setFeatureCategoryId(val)}
                />
              </div>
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
              <label className="block text-xs font-semibold text-fg-soft">
                Header Image URL <span className="text-[11px] font-normal text-fg-subtle">(optional, shown in a circle)</span>
              </label>
              <input
                type="url"
                value={headerImageUrl}
                onChange={(e) => setHeaderImageUrl(e.target.value)}
                placeholder="https://example.com/logo.png"
                className="w-full h-10 px-3 rounded-xl border border-line bg-surface text-xs font-medium text-fg-soft outline-none focus:border-brand"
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

      {/* ── Add / Edit Catalog Node Drawer (Task-Drawer Style) ── */}
      <DrawerShell
        isOpen={isNodeDrawerOpen}
        onClose={() => setIsNodeDrawerOpen(false)}
        title={editingNodeKey ? `Edit ${nodeName || "node"}` : "Add node"}
        subtitle={nodeParentKey ? `Under ${nodeParentKey}` : "Top level"}
        icon={<FolderTree className="w-4 h-4 text-brand-fg" />}
        width="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <button
              type="button"
              onClick={() => setIsNodeDrawerOpen(false)}
              className="px-4 py-2 rounded-full border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-secondary cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveCatalogNode}
              className="px-5 py-2 rounded-full bg-brand hover:bg-primary-800-alt text-fg-on-emphasis text-xs font-semibold shadow-xs cursor-pointer"
            >
              {editingNodeKey ? "Save changes" : "Add node"}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="border border-line rounded-xl bg-surface p-4 space-y-3.5">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg-soft">
                Name <span className="text-danger-fg-600">*</span>
              </label>
              <input
                type="text"
                value={nodeName}
                onChange={(e) => setNodeName(e.target.value)}
                placeholder="Contacts"
                className="w-full h-10 px-3 rounded-xl border border-line bg-surface text-xs font-medium text-fg outline-none focus:border-brand"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg-soft">Key</label>
              <div className="w-full h-10 px-3 rounded-xl border border-line bg-surface-subtle flex items-center gap-2 text-xs font-mono text-fg-muted">
                <Lock className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
                <span className="truncate">
                  {editingNodeKey || slugifyNodeKey(nodeName, nodeParentKey) || "Type a name to see the key"}
                </span>
              </div>
              <p className="text-[11px] text-fg-muted">
                Made from the name. It can&apos;t change after you add the node, because the app uses it.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg-soft">Marketing Name</label>
              <input
                type="text"
                value={nodeMarketingName}
                onChange={(e) => setNodeMarketingName(e.target.value)}
                placeholder="e.g., Smart Contacts & Patient CRM"
                className="w-full h-10 px-3 rounded-xl border border-line bg-surface text-xs font-medium text-fg outline-none focus:border-brand"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg-soft">Feature Category</label>
              <PremiumSelect
                ariaLabel="Feature Category"
                value={nodeFeatureCategoryId}
                options={[
                  { value: "", label: "Select category..." },
                  ...featureCategories.map((c) => ({ value: c.id, label: c.name })),
                ]}
                onChange={(val) => setNodeFeatureCategoryId(val)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg-soft">Type</label>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { id: "module", label: "Module", icon: Box },
                  { id: "feature", label: "Feature", icon: Puzzle },
                  { id: "integration", label: "Integration", icon: Plug },
                ] as const).map((t) => {
                  const Icon = t.icon;
                  const active = nodeKind === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setNodeKind(t.id)}
                      className={`h-9 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        active
                          ? "border-brand bg-primary-50/70 text-brand-fg"
                          : "border-line bg-surface text-fg-secondary hover:bg-surface-subtle"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg-soft">Linked module</label>
              <PremiumSelect
                ariaLabel="Linked module"
                value={nodeLinkedModule}
                options={[
                  { value: "", label: "No link" },
                  { value: "Dashboard", label: "Dashboard" },
                  { value: "Contacts", label: "Contacts" },
                  { value: "Calls", label: "Calls" },
                  { value: "Chats", label: "Chats" },
                  { value: "DocumentTemplates", label: "DocumentTemplates" },
                  { value: "Appointments", label: "Appointments" },
                  { value: "Billing", label: "Billing" },
                ]}
                onChange={(val) => setNodeLinkedModule(val)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg-soft">Feature switch</label>
              <PremiumSelect
                ariaLabel="Feature switch"
                value={nodeFeatureSwitch}
                options={[
                  { value: "", label: "No switch" },
                  { value: "enable_ai_scribe", label: "enable_ai_scribe" },
                  { value: "enable_telephony", label: "enable_telephony" },
                  { value: "enable_whatsapp", label: "enable_whatsapp" },
                  { value: "enable_rcm_claims", label: "enable_rcm_claims" },
                ]}
                onChange={(val) => setNodeFeatureSwitch(val)}
              />
            </div>
          </div>

          <div className="border border-line rounded-xl bg-surface p-4 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-fg">Gated</p>
                <p className="text-[11px] text-fg-muted">
                  Gated features are set in each plan: shown or hidden, included or locked.
                </p>
              </div>
              <Switch checked={nodeIsGated} onCheckedChange={setNodeIsGated} />
            </div>
            <div className="border-t border-line-subtle pt-3 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-fg">Active</p>
                <p className="text-[11px] text-fg-muted">
                  Inactive nodes, and everything under them, are hidden from users.
                </p>
              </div>
              <Switch checked={nodeIsActive} onCheckedChange={setNodeIsActive} />
            </div>
          </div>
        </div>
      </DrawerShell>

      {/* ── Create / Edit Feature Category Drawer (Task-Drawer Style) ── */}
      <DrawerShell
        isOpen={isCategoryDrawerOpen}
        onClose={() => setIsCategoryDrawerOpen(false)}
        title={editingCategoryItem ? `Edit ${editingCategoryItem.name}` : "Add Feature Category"}
        subtitle="Group modules and features into categories and link them together"
        icon={<Tag className="w-4 h-4 text-brand-fg" />}
        width="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <button
              type="button"
              onClick={() => setIsCategoryDrawerOpen(false)}
              className="px-4 py-2 rounded-full border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-secondary cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveCategory}
              className="px-5 py-2 rounded-full bg-brand hover:bg-primary-800-alt text-fg-on-emphasis text-xs font-semibold shadow-xs cursor-pointer"
            >
              {editingCategoryItem ? "Save Category" : "Create Category"}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="border border-line rounded-xl bg-surface p-4 space-y-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg-soft">
                Category Name <span className="text-danger-fg-600">*</span>
              </label>
              <input
                type="text"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g., AI & Automation"
                className="w-full h-10 px-3 rounded-xl border border-line bg-surface text-xs font-medium text-fg outline-none focus:border-brand"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg-soft">Description</label>
              <textarea
                rows={2}
                value={catDescription}
                onChange={(e) => setCatDescription(e.target.value)}
                placeholder="What features belong in this category..."
                className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-xs font-medium text-fg outline-none focus:border-brand resize-none"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <div>
                <p className="text-xs font-semibold text-fg">Active</p>
                <p className="text-[11px] text-fg-muted">Allow features to be assigned to this category</p>
              </div>
              <Switch checked={catIsActive} onCheckedChange={setCatIsActive} />
            </div>
          </div>

          <div className="border border-line rounded-xl bg-surface p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-fg-muted">
                Link Features ({catLinkedKeys.length})
              </span>
            </div>
            <input
              type="text"
              value={catFeatureSearch}
              onChange={(e) => setCatFeatureSearch(e.target.value)}
              placeholder="Search modules or features..."
              className="w-full h-9 px-3 rounded-xl border border-line bg-surface text-xs outline-none focus:border-brand"
            />
            <div className="max-h-64 overflow-y-auto divide-y divide-line-subtle border border-line rounded-xl">
              {flatCatalogNodes
                .filter(({ meta }) => {
                  const q = catFeatureSearch.trim().toLowerCase();
                  if (!q) return true;
                  return meta.name.toLowerCase().includes(q) || meta.key.toLowerCase().includes(q);
                })
                .map(({ meta }) => {
                  const checked = catLinkedKeys.includes(meta.key);
                  return (
                    <label
                      key={meta.key}
                      className="flex items-center justify-between px-3 py-2 text-xs hover:bg-surface-subtle cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setCatLinkedKeys((prev) =>
                              checked ? prev.filter((k) => k !== meta.key) : [...prev, meta.key]
                            )
                          }
                          className="rounded border-line-strong"
                        />
                        <span className="font-medium text-fg truncate">{meta.name}</span>
                        <span className="text-[10px] font-mono text-fg-muted truncate">{meta.key}</span>
                      </div>
                    </label>
                  );
                })}
            </div>
          </div>
        </div>
      </DrawerShell>
    </div>
  );
}
