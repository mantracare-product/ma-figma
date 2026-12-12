import React, { useState } from "react";
import {
  X,
  SlidersHorizontal,
  RotateCcw,
  Eye,
  EyeOff,
  Star,
  ChevronUp,
  ChevronDown,
  GripVertical,
  Check,
  Search,
  ChevronRight,
  FolderInput,
  Sparkles,
  LayoutDashboard,
  Users,
  Calendar,
  Phone,
  MessageCircle,
  Stethoscope,
  RefreshCw,
  FileText,
  Database,
  Receipt,
  ShieldCheck,
  Package,
  BarChart3,
  Building2,
  UserCog,
  CreditCard,
  Volume2,
  Hash,
  Layers,
  Link as LinkIcon,
  ScrollText,
  Lock,
  Zap,
  Activity,
  HeartPulse,
  GitBranch,
  Tag,
  FolderTree,
  CheckSquare,
  Globe,
  Bot,
  Briefcase,
  Mail,
  Inbox,
  Clock,
  Award,
  Shield,
  Heart,
  ShoppingCart,
  Folder,
  HelpCircle,
  Send,
  Bookmark,
  PieChart,
  TrendingUp,
  ClipboardList,
  CheckCircle,
  Headphones,
  Compass,
  BookOpen,
  BadgeCheck,
  Bell,
  Monitor,
  ExternalLink,
} from "lucide-react";
import { useSidebarMenu, NavSectionConfig, NavItemConfig } from "../../context/SidebarMenuContext";
import { toast } from "sonner";

// Icon resolution helper
const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Users,
  Phone,
  MessageCircle,
  RefreshCw,
  Calendar,
  Stethoscope,
  SlidersHorizontal,
  Zap,
  Database,
  FileText,
  Package,
  Receipt,
  ShieldCheck,
  BarChart3,
  Building2,
  UserCog,
  CreditCard,
  Volume2,
  Hash,
  Layers,
  Link: LinkIcon,
  ScrollText,
  Lock,
  Activity,
  HeartPulse,
  GitBranch,
  Tag,
  FolderTree,
  CheckSquare,
  Globe,
  Bot,
  Briefcase,
  Mail,
  Inbox,
  Clock,
  Sparkles,
  Star,
  Award,
  Shield,
  Heart,
  ShoppingCart,
  Folder,
  HelpCircle,
  Send,
  Bookmark,
  PieChart,
  TrendingUp,
  ClipboardList,
  CheckCircle,
  Headphones,
  Compass,
  BookOpen,
  BadgeCheck,
  Bell,
  Monitor,
  ExternalLink,
};

export function getSidebarIcon(iconName: string): React.ComponentType<{ className?: string }> {
  return ICON_MAP[iconName] || LayoutDashboard;
}

export default function ConfigureMenuModal() {
  const {
    config,
    activeAdminTemplate,
    isConfiguring,
    setIsConfiguring,
    resetToDefault,
    resetToAdminTemplate,
    toggleItemVisibility,
    toggleItemFeatured,
    reorderSectionItems,
    moveItem,
    toggleSectionDefaultExpanded,
  } = useSidebarMenu();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState<string>("all");

  if (!isConfiguring) return null;

  // Calculate statistics
  let totalItems = 0;
  let visibleCount = 0;
  let hiddenCount = 0;
  let featuredCount = 0;

  config.sections.forEach((sec) => {
    sec.items.forEach((item) => {
      totalItems++;
      if (item.visible) visibleCount++;
      else hiddenCount++;
      if (item.isFeatured) featuredCount++;
    });
  });

  const filteredSections = config.sections
    .filter((sec) => selectedSectionId === "all" || sec.id === selectedSectionId)
    .map((sec) => {
      const items = sec.items.filter((item) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          item.label.toLowerCase().includes(q) ||
          item.path.toLowerCase().includes(q) ||
          sec.title.toLowerCase().includes(q)
        );
      });
      return { ...sec, items };
    })
    .filter((sec) => sec.items.length > 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/50 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div
        className="bg-surface rounded-2xl shadow-2xl border border-line-alt w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        style={{ fontFamily: "Outfit, sans-serif" }}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-line-subtle-alt flex items-center justify-between bg-surface-subtle/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emphasis-soft-alt3 text-fg-on-emphasis flex items-center justify-center shadow-xs">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                Configure Sidebar Navigation
              </h2>
              <p className="text-xs text-fg-muted-alt">
                Reorder options, toggle visibility, and mark featured items for collapsible access
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                resetToDefault();
                toast.success("Sidebar navigation reset to default");
              }}
              className="px-3 py-1.5 rounded-lg border border-line-alt text-fg-tertiary-alt hover:bg-surface-muted-alt text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
              title="Reset to default menu configuration"
            >
              <RotateCcw className="w-3.5 h-3.5 text-fg-muted-alt" />
              <span>Reset to Default</span>
            </button>
            <button
              type="button"
              onClick={() => setIsConfiguring(false)}
              className="p-1.5 text-fg-subtle-alt hover:text-fg-secondary-alt hover:bg-surface-muted-alt rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Admin Scoped Baseline Banner */}
        {activeAdminTemplate && (
          <div className="px-6 py-2 bg-primary-50/70 border-b border-primary-100/80 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-primary-fg-900">Admin Template:</span>
              <span className="font-medium text-primary-fg-700">{activeAdminTemplate.name}</span>
              {config.isCustomizedByUser && (
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-warning-100 text-warning-fg-800">
                  Customized
                </span>
              )}
            </div>
            {config.isCustomizedByUser && (
              <button
                type="button"
                onClick={() => {
                  resetToAdminTemplate();
                  toast.success(`Reset to Admin Template (${activeAdminTemplate.name})`);
                }}
                className="text-[11px] font-bold text-primary-fg-600 hover:text-primary-fg-800 hover:underline cursor-pointer"
              >
                Restore Admin Scoped Template
              </button>
            )}
          </div>
        )}

        {/* Toolbar & Filter Bar */}
        <div className="px-6 py-3 border-b border-line-subtle-alt flex flex-wrap items-center justify-between gap-3 bg-surface">
          {/* Search bar */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle-alt" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search menu options..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-surface-subtle border border-line-alt rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
            />
          </div>

          {/* Section filter pills */}
          <div className="flex items-center gap-1 overflow-x-auto py-0.5">
            <button
              type="button"
              onClick={() => setSelectedSectionId("all")}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                selectedSectionId === "all"
                  ? "bg-emphasis-soft-alt3 text-fg-on-emphasis"
                  : "text-fg-tertiary-alt hover:bg-surface-muted-alt"
              }`}
            >
              All ({totalItems})
            </button>
            {config.sections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => setSelectedSectionId(sec.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  selectedSectionId === sec.id
                    ? "bg-emphasis-soft-alt3 text-fg-on-emphasis"
                    : "text-fg-tertiary-alt hover:bg-surface-muted-alt"
                }`}
              >
                {sec.title} ({sec.items.length})
              </button>
            ))}
          </div>

          {/* Stats Badges */}
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2 py-0.5 rounded-full bg-success-50 text-success-fg-700 font-medium border border-success-200/50">
              {visibleCount} visible
            </span>
            {hiddenCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-accent-rose-50 text-accent-rose-fg-700 font-medium border border-accent-rose-200/50">
                {hiddenCount} hidden
              </span>
            )}
            {featuredCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-warning-50 text-warning-fg-700 font-medium border border-warning-200/50 flex items-center gap-1">
                <Star className="w-3 h-3 fill-warning-fg-400 text-warning-fg-500" />
                {featuredCount} featured
              </span>
            )}
          </div>
        </div>

        {/* Modal Body: Sections & Options List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-canvas">
          {filteredSections.length === 0 ? (
            <div className="text-center py-12 bg-surface rounded-xl border border-line-alt">
              <Search className="w-8 h-8 text-fg-faint-alt mx-auto mb-2" />
              <p className="text-sm font-semibold text-fg-secondary-alt">No navigation options found</p>
              <p className="text-xs text-fg-subtle-alt mt-1">Try clearing your search query</p>
            </div>
          ) : (
            filteredSections.map((section) => (
              <div
                key={section.id}
                className="bg-surface rounded-xl border border-line-alt shadow-2xs overflow-hidden"
              >
                {/* Section Header */}
                <div className="px-4 py-3 bg-surface-subtle/80 border-b border-line-subtle-alt flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-fg-secondary-alt uppercase tracking-wider">
                      {section.title}
                    </span>
                    <span className="text-[11px] text-fg-subtle-alt font-medium">
                      ({section.items.filter((i) => i.visible).length}/{section.items.length} visible)
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        toggleSectionDefaultExpanded(section.id);
                        toast.success(
                          `${section.title} set to default ${
                            !section.defaultExpanded ? "expanded" : "collapsed"
                          }`
                        );
                      }}
                      className="text-xs text-fg-muted-alt hover:text-fg-alt flex items-center gap-1 transition-colors cursor-pointer"
                      title="Set whether this section starts open or closed"
                    >
                      <span>Default {section.defaultExpanded ? "Open" : "Collapsed"}</span>
                    </button>
                  </div>
                </div>

                {/* Section Items */}
                <div className="divide-y divide-line-subtle-alt">
                  {section.items.map((item, index) => {
                    const IconComp = getSidebarIcon(item.iconName);
                    const isFirst = index === 0;
                    const isLast = index === section.items.length - 1;

                    return (
                      <div
                        key={item.id}
                        className={`px-4 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                          item.visible ? "bg-surface hover:bg-surface-subtle/60" : "bg-surface-subtle/50 opacity-60"
                        }`}
                      >
                        {/* Left Side: Drag/Order Handle + Icon + Label */}
                        <div className="flex items-center gap-3 min-w-0">
                          {/* Up / Down Reordering Buttons */}
                          <div className="flex flex-col gap-0.5">
                            <button
                              type="button"
                              disabled={isFirst}
                              onClick={() => reorderSectionItems(section.id, index, index - 1)}
                              className={`p-0.5 rounded transition-colors ${
                                isFirst
                                  ? "text-fg-on-emphasis-muted-alt2 cursor-not-allowed"
                                  : "text-fg-subtle-alt hover:text-fg-secondary-alt hover:bg-surface-muted-alt cursor-pointer"
                              }`}
                              title="Move up"
                            >
                              <ChevronUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isLast}
                              onClick={() => reorderSectionItems(section.id, index, index + 1)}
                              className={`p-0.5 rounded transition-colors ${
                                isLast
                                  ? "text-fg-on-emphasis-muted-alt2 cursor-not-allowed"
                                  : "text-fg-subtle-alt hover:text-fg-secondary-alt hover:bg-surface-muted-alt cursor-pointer"
                              }`}
                              title="Move down"
                            >
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Item Icon */}
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                              item.visible
                                ? "bg-primary-50 text-brand-fg"
                                : "bg-surface-muted-alt text-fg-subtle-alt"
                            }`}
                          >
                            <IconComp className="w-4 h-4" />
                          </div>

                          {/* Item Title & Route */}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-fg-alt truncate">
                                {item.label}
                              </span>
                              {item.isFeatured && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-warning-50 text-warning-fg-700 border border-warning-200">
                                  <Star className="w-2.5 h-2.5 fill-warning-fg-400 text-warning-fg-500" />
                                  Featured
                                </span>
                              )}
                              {!item.visible && (
                                <span className="text-[10px] font-medium text-accent-rose-fg-500 bg-accent-rose-50 px-1.5 py-0.2 rounded">
                                  Hidden
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-fg-subtle-alt truncate block font-mono">
                              {item.path}
                            </span>
                          </div>
                        </div>

                        {/* Right Side: Move section dropdown, Feature toggle, Visibility toggle */}
                        <div className="flex items-center gap-2 shrink-0">
                          {/* Move to another section select */}
                          <div className="relative">
                            <select
                              value={section.id}
                              onChange={(e) => {
                                const targetSecId = e.target.value;
                                if (targetSecId !== section.id) {
                                  const targetSec = config.sections.find((s) => s.id === targetSecId);
                                  const targetIdx = targetSec ? targetSec.items.length : 0;
                                  moveItem(section.id, targetSecId, index, targetIdx);
                                  toast.success(`Moved ${item.label} to ${targetSec?.title || targetSecId}`);
                                }
                              }}
                              className="text-[11px] bg-surface-subtle hover:bg-surface-muted-alt border border-line-alt rounded-lg px-2 py-1 text-fg-tertiary-alt font-medium focus:outline-none cursor-pointer"
                              title="Move to section"
                            >
                              {config.sections.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.title}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Show while collapsed Toggle */}
                          <button
                            type="button"
                            onClick={() => {
                              toggleItemFeatured(section.id, item.id);
                              toast.success(
                                `${item.label} ${!item.isFeatured ? "set to show while collapsed" : "hidden while collapsed"}`
                              );
                            }}
                            className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                              item.isFeatured
                                ? "bg-warning-50 border-warning-200 text-warning-fg-600 hover:bg-warning-100"
                                : "bg-surface border-line-alt text-fg-subtle-alt hover:text-warning-fg-500 hover:bg-surface-subtle"
                            }`}
                            title={item.isFeatured ? "Hide while collapsed" : "Show while collapsed"}
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${
                                item.isFeatured ? "fill-warning-fg-400 text-warning-fg-500" : ""
                              }`}
                            />
                          </button>

                          {/* Visibility Toggle Button */}
                          <button
                            type="button"
                            onClick={() => {
                              toggleItemVisibility(section.id, item.id);
                              toast.success(
                                `${item.label} is now ${!item.visible ? "visible in sidebar" : "hidden from sidebar"}`
                              );
                            }}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer ${
                              item.visible
                                ? "bg-success-50 border-success-200 text-success-fg-700 hover:bg-success-100"
                                : "bg-accent-rose-50 border-accent-rose-200 text-accent-rose-fg-600 hover:bg-accent-rose-100"
                            }`}
                            title={item.visible ? "Hide from sidebar" : "Show in sidebar"}
                          >
                            {item.visible ? (
                              <>
                                <Eye className="w-3.5 h-3.5 text-success-fg-600" />
                                <span>Visible</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3.5 h-3.5 text-accent-rose-fg-500" />
                                <span>Hidden</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 border-t border-line-subtle-alt bg-surface flex items-center justify-between">
          <p className="text-xs text-fg-muted-alt">
            Changes apply in real-time and are saved automatically for your organization.
          </p>
          <button
            type="button"
            onClick={() => setIsConfiguring(false)}
            className="px-5 py-2 bg-emphasis-soft-alt3 hover:bg-scrim text-fg-on-emphasis text-xs font-semibold rounded-lg shadow-xs transition-all cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
