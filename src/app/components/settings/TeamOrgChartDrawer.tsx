import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  Building2,
  Check,
  Layers,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  User as UserIcon,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";

export interface OrgChartDepartment {
  id: string;
  name: string;
  description?: string;
}

export interface OrgChartUser {
  id: string | number;
  name: string;
  email?: string;
  role?: string;
  permissionName?: string;
  status?: string | boolean;
  invitationStatus?: "pending" | "accepted";
  departments: string[];
}

export interface TeamOrgChartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  organizationName: string;
  organizationSubtitle?: string;
  departments: OrgChartDepartment[];
  users: OrgChartUser[];
  onToggleUserDepartment?: (userId: string | number, departmentName: string, assigned: boolean) => void;
  onAddUser?: (departmentName?: string) => void;
  onUserClick?: (user: OrgChartUser) => void;
}

const ORG_NODE_W = 280;
const ORG_NODE_H = 84;
const DEPT_NODE_W = 230;
const DEPT_NODE_H = 92;
const USER_NODE_W = 210;
const USER_NODE_H = 82;

export default function TeamOrgChartDrawer({
  isOpen,
  onClose,
  organizationName,
  organizationSubtitle,
  departments,
  users,
  onToggleUserDepartment,
  onAddUser,
  onUserClick,
}: TeamOrgChartDrawerProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [connectingFromDept, setConnectingFromDept] = useState<{
    nodeId: string;
    deptName: string;
    startX: number;
    startY: number;
  } | null>(null);
  const [dragCursor, setDragCursor] = useState<{ x: number; y: number } | null>(null);
  const [nodeOffsets, setNodeOffsets] = useState<Record<string, { x: number; y: number }>>({});
  const [draggingNode, setDraggingNode] = useState<{
    nodeId: string;
    startMouseX: number;
    startMouseY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const justDraggedRef = useRef(false);
  const canvasRef = useRef<HTMLDivElement>(null);
  const graphContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setHoveredNodeId(null);
      setHoveredEdgeId(null);
      setSelectedDeptId(null);
      setSelectedUserId(null);
      setConnectingFromDept(null);
      setDragCursor(null);
      setNodeOffsets({});
      setDraggingNode(null);
    }
  }, [isOpen]);

  // Global window listeners for smooth node dragging & connection wire dragging
  useEffect(() => {
    if (!draggingNode && !connectingFromDept) return;

    const handleWindowMove = (e: MouseEvent) => {
      if (draggingNode) {
        const dx = (e.clientX - draggingNode.startMouseX) / zoom;
        const dy = (e.clientY - draggingNode.startMouseY) / zoom;
        const hasMoved = Math.abs(dx) > 3 || Math.abs(dy) > 3;
        if (hasMoved && !draggingNode.moved) {
          setDraggingNode((prev) => (prev ? { ...prev, moved: true } : null));
        }
        setNodeOffsets((prev) => ({
          ...prev,
          [draggingNode.nodeId]: {
            x: draggingNode.origX + dx,
            y: draggingNode.origY + dy,
          },
        }));
      } else if (connectingFromDept && graphContainerRef.current) {
        const rect = graphContainerRef.current.getBoundingClientRect();
        setDragCursor({
          x: (e.clientX - rect.left) / zoom,
          y: (e.clientY - rect.top) / zoom,
        });
      }
    };

    const handleWindowUp = () => {
      if (draggingNode?.moved) {
        justDraggedRef.current = true;
        setTimeout(() => {
          justDraggedRef.current = false;
        }, 50);
      }
      setDraggingNode(null);
      setConnectingFromDept(null);
      setDragCursor(null);
    };

    window.addEventListener("mousemove", handleWindowMove);
    window.addEventListener("mouseup", handleWindowUp);
    return () => {
      window.removeEventListener("mousemove", handleWindowMove);
      window.removeEventListener("mouseup", handleWindowUp);
    };
  }, [draggingNode, connectingFromDept, zoom]);

  // Deduplicate users by normalized id/email/name so the same user is NEVER shown twice
  const uniqueUsers = useMemo(() => {
    const map = new Map<string, OrgChartUser>();
    users.forEach((u) => {
      const key = String(u.id || u.email || u.name).trim().toLowerCase();
      if (!key) return;
      const existing = map.get(key);
      if (existing) {
        const mergedDepts = Array.from(new Set([...existing.departments, ...u.departments]));
        map.set(key, { ...existing, departments: mergedDepts });
      } else {
        map.set(key, {
          ...u,
          departments: Array.from(new Set(u.departments.filter(Boolean))),
        });
      }
    });
    return Array.from(map.values());
  }, [users]);

  // Compute deterministic 3-tier layout (Organization -> Departments -> Unique Users)
  const layout = useMemo(() => {
    const deptGap = 44;
    const userGap = 32;
    const padX = 80;
    const orgY = 56;
    const deptY = 230;
    const userY = 430;

    // Order users by their primary department index so edges look clean and untangled
    const deptIndexByName = new Map<string, number>();
    departments.forEach((d, i) => deptIndexByName.set(d.name.trim().toLowerCase(), i));

    const orderedUsers = [...uniqueUsers].sort((a, b) => {
      const idxA =
        a.departments.length > 0
          ? Math.min(...a.departments.map((dn) => deptIndexByName.get(dn.trim().toLowerCase()) ?? 999))
          : 999;
      const idxB =
        b.departments.length > 0
          ? Math.min(...b.departments.map((dn) => deptIndexByName.get(dn.trim().toLowerCase()) ?? 999))
          : 999;
      if (idxA !== idxB) return idxA - idxB;
      return a.name.localeCompare(b.name);
    });

    const totalDeptW =
      departments.length > 0
        ? departments.length * DEPT_NODE_W + (departments.length - 1) * deptGap
        : DEPT_NODE_W;
    const totalUserW =
      orderedUsers.length > 0
        ? orderedUsers.length * USER_NODE_W + (orderedUsers.length - 1) * userGap
        : USER_NODE_W;

    const canvasW = Math.max(960, totalDeptW + padX * 2, totalUserW + padX * 2);
    const canvasH = orderedUsers.length > 0 ? userY + USER_NODE_H + 80 : deptY + DEPT_NODE_H + 80;

    const orgOffset = nodeOffsets["org-root"] || { x: 0, y: 0 };
    const orgNode = {
      id: "org-root",
      x: canvasW / 2 - ORG_NODE_W / 2 + orgOffset.x,
      y: orgY + orgOffset.y,
      w: ORG_NODE_W,
      h: ORG_NODE_H,
    };

    const deptStartX = (canvasW - totalDeptW) / 2;
    const deptNodes = departments.map((dept, i) => {
      const nodeId = `dept-${dept.id}`;
      const offset = nodeOffsets[nodeId] || { x: 0, y: 0 };
      const memberCount = orderedUsers.filter((u) =>
        u.departments.some((dn) => dn.trim().toLowerCase() === dept.name.trim().toLowerCase())
      ).length;
      return {
        nodeId,
        dept,
        memberCount,
        x: deptStartX + i * (DEPT_NODE_W + deptGap) + offset.x,
        y: deptY + offset.y,
        w: DEPT_NODE_W,
        h: DEPT_NODE_H,
      };
    });

    const userStartX = (canvasW - totalUserW) / 2;
    const userNodes = orderedUsers.map((user, i) => {
      const nodeId = `user-${String(user.id || user.email || i)}`;
      const offset = nodeOffsets[nodeId] || { x: 0, y: 0 };
      const linkedDeptNodes = deptNodes.filter((dn) =>
        user.departments.some((uDept) => uDept.trim().toLowerCase() === dn.dept.name.trim().toLowerCase())
      );
      return {
        nodeId,
        user,
        linkedDeptIds: linkedDeptNodes.map((d) => d.nodeId),
        x: userStartX + i * (USER_NODE_W + userGap) + offset.x,
        y: userY + offset.y,
        w: USER_NODE_W,
        h: USER_NODE_H,
      };
    });

    // Build edges: Org -> Dept, and Dept -> Unique User
    const orgEdges = deptNodes.map((dn) => ({
      id: `edge-org-${dn.nodeId}`,
      fromId: orgNode.id,
      toId: dn.nodeId,
      x1: orgNode.x + orgNode.w / 2,
      y1: orgNode.y + orgNode.h,
      x2: dn.x + dn.w / 2,
      y2: dn.y,
    }));

    const userEdges: Array<{
      id: string;
      fromId: string;
      toId: string;
      deptName: string;
      userId: string | number;
      userName: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
    }> = [];

    userNodes.forEach((un) => {
      un.linkedDeptIds.forEach((deptNodeId) => {
        const dn = deptNodes.find((d) => d.nodeId === deptNodeId);
        if (!dn) return;
        userEdges.push({
          id: `edge-${dn.nodeId}-${un.nodeId}`,
          fromId: dn.nodeId,
          toId: un.nodeId,
          deptName: dn.dept.name,
          userId: un.user.id,
          userName: un.user.name,
          x1: dn.x + dn.w / 2,
          y1: dn.y + dn.h,
          x2: un.x + un.w / 2,
          y2: un.y,
        });
      });
    });

    return { canvasW, canvasH, orgNode, deptNodes, userNodes, orgEdges, userEdges };
  }, [departments, uniqueUsers, nodeOffsets]);

  const handleFitToView = () => {
    if (!canvasRef.current) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = (rect.width - 48) / layout.canvasW;
    const scaleY = (rect.height - 48) / layout.canvasH;
    const nextZoom = Math.min(1, Math.max(0.45, Number(Math.min(scaleX, scaleY).toFixed(2))));
    setZoom(nextZoom);
    setPan({ x: 0, y: 0 });
  };

  if (!isOpen) return null;

  const content = (
    <AnimatePresence>
      <div className="fixed inset-0 z-[9998] flex justify-end overflow-hidden">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 bg-emphasis/40 backdrop-blur-xs"
        />

        {/* Drawer Panel (Same width & style as Automation Drawer) */}
        <motion.div
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="relative h-screen bg-surface shadow-2xl flex flex-col z-50 border-l border-line/80 outline-none w-[88vw] min-w-[85vw] max-w-[1550px] overflow-visible"
          style={{ fontFamily: "DM Sans, sans-serif" }}
        >
          {/* Floating Outside-Left Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 -left-10 w-10 h-10 rounded-l-full bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis shadow-lg flex items-center justify-center transition-colors cursor-pointer z-50"
            title="Close (Esc)"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Pearl-White Header */}
          <div className="flex-shrink-0 px-6 py-4 border-b border-line-subtle bg-surface-subtle-alt flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-primary-50 text-brand-fg flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-[17px] font-bold text-fg truncate leading-snug">
                  Organization &amp; Team Flowchart
                </h2>
                <p className="text-xs text-fg-subtle truncate mt-0.5">
                  {organizationName} · {departments.length} Department{departments.length === 1 ? "" : "s"} ·{" "}
                  {uniqueUsers.length} Unique User{uniqueUsers.length === 1 ? "" : "s"}
                </p>
              </div>
            </div>

            {/* Zoom & Fit Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex items-center rounded-full border border-line bg-surface p-0.5 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
                  className="w-7 h-7 rounded-full hover:bg-surface-muted text-fg-tertiary flex items-center justify-center cursor-pointer transition-colors"
                  title="Zoom out"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-2.5 text-xs font-semibold text-fg-secondary tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
                  className="w-7 h-7 rounded-full hover:bg-surface-muted text-fg-tertiary flex items-center justify-center cursor-pointer transition-colors"
                  title="Zoom in"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleFitToView}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-secondary shadow-2xs cursor-pointer transition-colors"
                title="Fit to screen"
              >
                <Maximize2 className="w-3.5 h-3.5 text-fg-muted" />
                <span>Fit</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                  setNodeOffsets({});
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-secondary shadow-2xs cursor-pointer transition-colors"
                title="Reset view"
              >
                <RotateCcw className="w-3.5 h-3.5 text-fg-muted" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Interactive Flow Canvas (Matching Automation Flow Canvas) */}
          <div
            ref={canvasRef}
            onMouseDown={(e) => {
              if ((e.target as HTMLElement).closest("[data-flow-node], [data-flow-edge], [data-flow-popover]")) return;
              setSelectedDeptId(null);
              setSelectedUserId(null);
              setIsPanning(true);
              panStartRef.current = {
                x: e.clientX,
                y: e.clientY,
                panX: pan.x,
                panY: pan.y,
              };
            }}
            onMouseMove={(e) => {
              if (connectingFromDept && graphContainerRef.current) {
                const rect = graphContainerRef.current.getBoundingClientRect();
                setDragCursor({
                  x: (e.clientX - rect.left) / zoom,
                  y: (e.clientY - rect.top) / zoom,
                });
                return;
              }
              if (!isPanning || !panStartRef.current) return;
              setPan({
                x: panStartRef.current.panX + (e.clientX - panStartRef.current.x),
                y: panStartRef.current.panY + (e.clientY - panStartRef.current.y),
              });
            }}
            onMouseUp={() => {
              if (connectingFromDept) {
                setConnectingFromDept(null);
                setDragCursor(null);
              }
              setIsPanning(false);
              panStartRef.current = null;
            }}
            onMouseLeave={() => {
              if (connectingFromDept) {
                setConnectingFromDept(null);
                setDragCursor(null);
              }
              setIsPanning(false);
              panStartRef.current = null;
            }}
            className={`flex-1 overflow-auto relative bg-surface-subtle-alt3 ${
              connectingFromDept ? "cursor-crosshair" : isPanning ? "cursor-grabbing" : "cursor-grab"
            }`}
            style={{
              backgroundImage: "radial-gradient(#cbd5e1 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
          >
            {onToggleUserDepartment && (
              <div className="sticky top-3 left-4 z-20 inline-flex items-center gap-2 ml-4 mt-3 px-3 py-1.5 rounded-full bg-surface/95 border border-line shadow-xs text-[11px] font-medium text-fg-tertiary pointer-events-none">
                <span className="w-2 h-2 rounded-full bg-brand" />
                <span>Drag from a department&apos;s + port to a user, or click any node/line to assign or unassign</span>
              </div>
            )}
            <div
              className="min-w-full min-h-full flex items-start justify-center p-6"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px)`,
              }}
            >
              <div
                ref={graphContainerRef}
                className="relative origin-top transition-transform duration-150"
                style={{
                  width: layout.canvasW,
                  height: layout.canvasH,
                  transform: `scale(${zoom})`,
                }}
              >
                {/* SVG Connector Layer */}
                <svg
                  width={layout.canvasW}
                  height={layout.canvasH}
                  className="absolute inset-0"
                  style={{ pointerEvents: "none" }}
                >
                  <defs>
                    <marker
                      id="org-arrow"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="5"
                      markerHeight="5"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#94a3b8" />
                    </marker>
                    <marker
                      id="org-arrow-active"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="5"
                      markerHeight="5"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#1456f0" />
                    </marker>
                  </defs>

                  {/* Organization -> Department Edges */}
                  {layout.orgEdges.map((edge) => {
                    const isActive =
                      hoveredNodeId === edge.fromId || hoveredNodeId === edge.toId;
                    const midY = (edge.y1 + edge.y2) / 2;
                    const d = `M ${edge.x1} ${edge.y1} C ${edge.x1} ${midY}, ${edge.x2} ${midY}, ${edge.x2} ${edge.y2}`;
                    return (
                      <path
                        key={edge.id}
                        d={d}
                        fill="none"
                        stroke={isActive ? "#1456f0" : "#cbd5e1"}
                        strokeWidth={isActive ? 2.4 : 1.75}
                        markerEnd={isActive ? "url(#org-arrow-active)" : "url(#org-arrow)"}
                        className="transition-colors duration-150"
                      />
                    );
                  })}

                  {/* Department -> Unique User Edges (Clickable '-' to unassign, matching Automation thread color) */}
                  {layout.userEdges.map((edge) => {
                    const isHoveredEdge = hoveredEdgeId === edge.id;
                    const isActive =
                      isHoveredEdge ||
                      hoveredNodeId === edge.fromId ||
                      hoveredNodeId === edge.toId;
                    const midY = (edge.y1 + edge.y2) / 2;
                    const d = `M ${edge.x1} ${edge.y1} C ${edge.x1} ${midY}, ${edge.x2} ${midY}, ${edge.x2} ${edge.y2}`;
                    const midX = (edge.x1 + edge.x2) / 2;
                    return (
                      <g
                        key={edge.id}
                        data-flow-edge
                        style={{ pointerEvents: onToggleUserDepartment ? "auto" : "none" }}
                        onMouseEnter={() => setHoveredEdgeId(edge.id)}
                        onMouseLeave={() => setHoveredEdgeId(null)}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!onToggleUserDepartment) return;
                          onToggleUserDepartment(edge.userId, edge.deptName, false);
                          toast.success(`Unassigned ${edge.userName} from ${edge.deptName}`);
                        }}
                        className={onToggleUserDepartment ? "cursor-pointer" : ""}
                      >
                        <path d={d} fill="none" stroke="transparent" strokeWidth={14} />
                        <path
                          d={d}
                          fill="none"
                          stroke={isActive ? "#1456f0" : "#cbd5e1"}
                          strokeWidth={isActive ? 2.4 : 1.75}
                          markerEnd={isActive ? "url(#org-arrow-active)" : "url(#org-arrow)"}
                          className="transition-colors duration-150"
                        />
                        {isHoveredEdge && onToggleUserDepartment && (
                          <g transform={`translate(${midX}, ${midY})`}>
                            <circle r={9} fill="#ffffff" stroke="#1456f0" strokeWidth={1.75} />
                            <path
                              d="M -3.5 0 L 3.5 0"
                              stroke="#1456f0"
                              strokeWidth={1.8}
                              strokeLinecap="round"
                            />
                          </g>
                        )}
                      </g>
                    );
                  })}

                  {/* Live Drag-to-Connect Preview Wire */}
                  {connectingFromDept && dragCursor && (
                    <path
                      d={`M ${connectingFromDept.startX} ${connectingFromDept.startY} C ${connectingFromDept.startX} ${(connectingFromDept.startY + dragCursor.y) / 2}, ${dragCursor.x} ${(connectingFromDept.startY + dragCursor.y) / 2}, ${dragCursor.x} ${dragCursor.y}`}
                      fill="none"
                      stroke="#1456f0"
                      strokeWidth={2.4}
                      strokeDasharray="6 4"
                    />
                  )}
                </svg>

                {/* Tier 1: Organization Root Node */}
                <div
                  data-flow-node
                  onMouseEnter={() => setHoveredNodeId(layout.orgNode.id)}
                  onMouseLeave={() => setHoveredNodeId(null)}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    const off = nodeOffsets[layout.orgNode.id] || { x: 0, y: 0 };
                    setDraggingNode({
                      nodeId: layout.orgNode.id,
                      startMouseX: e.clientX,
                      startMouseY: e.clientY,
                      origX: off.x,
                      origY: off.y,
                      moved: false,
                    });
                  }}
                  style={{
                    left: layout.orgNode.x,
                    top: layout.orgNode.y,
                    width: layout.orgNode.w,
                    height: layout.orgNode.h,
                  }}
                  className={`absolute rounded-2xl bg-surface border px-4 py-3 shadow-sm flex items-center gap-3.5 transition-shadow select-none cursor-grab active:cursor-grabbing ${
                    hoveredNodeId === layout.orgNode.id
                      ? "border-brand ring-2 ring-primary-500/15 shadow-md"
                      : "border-line hover:border-line-strong"
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-emphasis-soft-alt3 text-fg-on-emphasis flex items-center justify-center shrink-0 shadow-xs">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-brand-fg">
                      Organization
                    </span>
                    <p className="text-sm font-bold text-fg truncate mt-0.5">
                      {organizationName}
                    </p>
                    {organizationSubtitle && (
                      <p className="text-[11px] text-fg-subtle truncate">{organizationSubtitle}</p>
                    )}
                  </div>
                </div>

                {/* Tier 2: Department Nodes */}
                {layout.deptNodes.map((dn) => {
                  const isHighlighted =
                    hoveredNodeId === dn.nodeId ||
                    hoveredNodeId === layout.orgNode.id ||
                    layout.userEdges.some(
                      (e) => e.fromId === dn.nodeId && e.toId === hoveredNodeId
                    );
                  const isDeptOpen = selectedDeptId === dn.nodeId;
                  return (
                    <div
                      key={dn.nodeId}
                      data-flow-node
                      onMouseEnter={() => setHoveredNodeId(dn.nodeId)}
                      onMouseLeave={() => setHoveredNodeId(null)}
                      onMouseDown={(e) => {
                        if ((e.target as HTMLElement).closest("[data-flow-popover], [data-flow-port]")) return;
                        e.stopPropagation();
                        const off = nodeOffsets[dn.nodeId] || { x: 0, y: 0 };
                        setDraggingNode({
                          nodeId: dn.nodeId,
                          startMouseX: e.clientX,
                          startMouseY: e.clientY,
                          origX: off.x,
                          origY: off.y,
                          moved: false,
                        });
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (justDraggedRef.current || !onToggleUserDepartment) return;
                        setSelectedUserId(null);
                        setSelectedDeptId((prev) => (prev === dn.nodeId ? null : dn.nodeId));
                      }}
                      style={{
                        left: dn.x,
                        top: dn.y,
                        width: dn.w,
                        height: dn.h,
                      }}
                      className={`absolute rounded-2xl bg-surface border px-4 py-3 shadow-sm flex flex-col justify-between transition-shadow select-none cursor-grab active:cursor-grabbing ${
                        isHighlighted || isDeptOpen
                          ? "border-brand ring-2 ring-primary-500/15 shadow-md"
                          : "border-line hover:border-line-strong"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-primary-50 text-brand-fg flex items-center justify-center shrink-0">
                          <Layers className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-fg-subtle">
                            Department
                          </span>
                          <p className="text-xs font-bold text-fg truncate">
                            {dn.dept.name}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-line-subtle">
                        <span className="text-[11px] text-fg-subtle truncate">
                          {dn.dept.description || "Team department"}
                        </span>
                        <span className="text-[11px] font-semibold text-brand-fg shrink-0">
                          {dn.memberCount} {dn.memberCount === 1 ? "user" : "users"}
                        </span>
                      </div>

                      {/* Bottom Drag-to-Connect & Quick-Assign Port */}
                      {onToggleUserDepartment && (
                        <button
                          type="button"
                          data-flow-port
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            setSelectedDeptId(null);
                            setSelectedUserId(null);
                            setConnectingFromDept({
                              nodeId: dn.nodeId,
                              deptName: dn.dept.name,
                              startX: dn.x + dn.w / 2,
                              startY: dn.y + dn.h,
                            });
                            setDragCursor({
                              x: dn.x + dn.w / 2,
                              y: dn.y + dn.h + 24,
                            });
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedUserId(null);
                            setSelectedDeptId((prev) => (prev === dn.nodeId ? null : dn.nodeId));
                          }}
                          title={`Click to assign users or drag to a user in ${dn.dept.name}`}
                          className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-surface border-2 border-brand text-brand-fg hover:bg-brand hover:text-fg-on-emphasis flex items-center justify-center shadow-xs transition-colors cursor-pointer z-10"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      )}

                      {/* Quick-Assign Users Popover */}
                      {isDeptOpen && onToggleUserDepartment && (
                        <div
                          data-flow-popover
                          onClick={(e) => e.stopPropagation()}
                          className="absolute top-full left-0 mt-3 w-64 rounded-2xl bg-surface border border-line shadow-xl p-3 z-30"
                        >
                          <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-line-subtle">
                            <span className="text-[11px] font-bold text-fg-soft truncate">
                              Assign Users to {dn.dept.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedDeptId(null)}
                              className="text-fg-subtle hover:text-fg-secondary cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="max-h-48 overflow-y-auto space-y-1">
                            {uniqueUsers.map((u) => {
                              const isAssigned = u.departments.some(
                                (d) => d.trim().toLowerCase() === dn.dept.name.trim().toLowerCase()
                              );
                              return (
                                <button
                                  key={String(u.id || u.email || u.name)}
                                  type="button"
                                  onClick={() => {
                                    onToggleUserDepartment(u.id, dn.dept.name, !isAssigned);
                                    toast.success(
                                      isAssigned
                                        ? `Unassigned ${u.name} from ${dn.dept.name}`
                                        : `Assigned ${u.name} to ${dn.dept.name}`
                                    );
                                  }}
                                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                                    isAssigned
                                      ? "bg-primary-50/80 text-fg font-semibold"
                                      : "hover:bg-surface-subtle text-fg-tertiary"
                                  }`}
                                >
                                  <span className="truncate">{u.name}</span>
                                  <span
                                    className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                      isAssigned
                                        ? "bg-brand border-brand text-fg-on-emphasis"
                                        : "border-line-strong bg-surface"
                                    }`}
                                  >
                                    {isAssigned && <Check className="w-2.5 h-2.5" />}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                          {onAddUser && (
                            <div className="mt-2 pt-2 border-t border-line-subtle">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedDeptId(null);
                                  onAddUser(dn.dept.name);
                                }}
                                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-primary-50/70 hover:bg-primary-50 text-brand-fg text-xs font-semibold transition-colors cursor-pointer"
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                                <span>Add New User</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Tier 3: Unique User Nodes (Deduplicated — connected to all their departments) */}
                {layout.userNodes.map((un) => {
                  const isMultiDept = un.linkedDeptIds.length > 1;
                  const st = String(un.user.status ?? "").toLowerCase();
                  const isPendingInvite =
                    un.user.invitationStatus === "pending" ||
                    st === "pending" ||
                    st === "invited";
                  const isInactive =
                    isPendingInvite ||
                    st === "inactive" ||
                    st === "false";
                  const isHighlighted =
                    hoveredNodeId === un.nodeId ||
                    (hoveredNodeId !== null && un.linkedDeptIds.includes(hoveredNodeId));
                  const isUserOpen = selectedUserId === un.nodeId;
                  const initials = un.user.name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .toUpperCase()
                    .slice(0, 2);

                  return (
                    <div
                      key={un.nodeId}
                      data-flow-node
                      onMouseEnter={() => setHoveredNodeId(un.nodeId)}
                      onMouseLeave={() => setHoveredNodeId(null)}
                      onMouseDown={(e) => {
                        if ((e.target as HTMLElement).closest("[data-flow-popover]") || connectingFromDept) return;
                        e.stopPropagation();
                        const off = nodeOffsets[un.nodeId] || { x: 0, y: 0 };
                        setDraggingNode({
                          nodeId: un.nodeId,
                          startMouseX: e.clientX,
                          startMouseY: e.clientY,
                          origX: off.x,
                          origY: off.y,
                          moved: false,
                        });
                      }}
                      onMouseUp={(e) => {
                        if (connectingFromDept && onToggleUserDepartment) {
                          e.stopPropagation();
                          const alreadyAssigned = un.user.departments.some(
                            (d) => d.trim().toLowerCase() === connectingFromDept.deptName.trim().toLowerCase()
                          );
                          if (!alreadyAssigned) {
                            onToggleUserDepartment(un.user.id, connectingFromDept.deptName, true);
                            toast.success(`Assigned ${un.user.name} to ${connectingFromDept.deptName}`);
                          } else {
                            toast.info(`${un.user.name} is already in ${connectingFromDept.deptName}`);
                          }
                          setConnectingFromDept(null);
                          setDragCursor(null);
                        }
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (justDraggedRef.current || connectingFromDept) return;
                        if (onUserClick) {
                          setSelectedDeptId(null);
                          setSelectedUserId(null);
                          onUserClick(un.user);
                          return;
                        }
                        if (!onToggleUserDepartment) return;
                        setSelectedDeptId(null);
                        setSelectedUserId((prev) => (prev === un.nodeId ? null : un.nodeId));
                      }}
                      style={{
                        left: un.x,
                        top: un.y,
                        width: un.w,
                        height: un.h,
                      }}
                      className={`absolute rounded-2xl border px-3.5 py-2.5 shadow-sm flex items-center gap-3 transition-shadow select-none cursor-grab active:cursor-grabbing ${
                        isInactive
                          ? "bg-surface-subtle/95 border-line/80 opacity-80"
                          : "bg-surface"
                      } ${
                        connectingFromDept
                          ? "hover:border-brand hover:ring-4 hover:ring-primary-500/20"
                          : isHighlighted || isUserOpen
                            ? "border-brand ring-2 ring-primary-500/15 shadow-md"
                            : "border-line hover:border-line-strong"
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                          isInactive
                            ? "bg-surface-strong text-fg-muted"
                            : "bg-brand text-fg-on-emphasis"
                        }`}
                      >
                        {initials || <UserIcon className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p
                            className={`text-xs font-bold truncate ${
                              isInactive ? "text-fg-muted" : "text-fg"
                            }`}
                          >
                            {un.user.name}
                          </p>
                          {isInactive ? (
                            <span className="px-1.5 py-0.5 rounded-full bg-surface-strong/80 text-fg-muted text-[9px] font-semibold shrink-0">
                              {isPendingInvite ? "Invited" : "Inactive"}
                            </span>
                          ) : (
                            isMultiDept && (
                              <span
                                className="px-1.5 py-0.5 rounded-full bg-primary-50 text-brand-fg text-[9px] font-bold shrink-0"
                                title={un.user.departments.join(", ")}
                              >
                                {un.linkedDeptIds.length} depts
                              </span>
                            )
                          )}
                        </div>
                        <p className="text-[11px] text-fg-subtle truncate mt-0.5">
                          {un.user.role || un.user.email || "Team Member"}
                        </p>
                      </div>

                      {/* Quick-Assign Departments Popover */}
                      {isUserOpen && onToggleUserDepartment && (
                        <div
                          data-flow-popover
                          onClick={(e) => e.stopPropagation()}
                          className="absolute bottom-full left-0 mb-3 w-64 rounded-2xl bg-surface border border-line shadow-xl p-3 z-30"
                        >
                          <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-line-subtle">
                            <span className="text-[11px] font-bold text-fg-soft truncate">
                              Departments for {un.user.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedUserId(null)}
                              className="text-fg-subtle hover:text-fg-secondary cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="max-h-48 overflow-y-auto space-y-1">
                            {departments.map((dept) => {
                              const isAssigned = un.user.departments.some(
                                (d) => d.trim().toLowerCase() === dept.name.trim().toLowerCase()
                              );
                              return (
                                <button
                                  key={dept.id}
                                  type="button"
                                  onClick={() => {
                                    onToggleUserDepartment(un.user.id, dept.name, !isAssigned);
                                    toast.success(
                                      isAssigned
                                        ? `Unassigned ${un.user.name} from ${dept.name}`
                                        : `Assigned ${un.user.name} to ${dept.name}`
                                    );
                                  }}
                                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                                    isAssigned
                                      ? "bg-primary-50/80 text-fg font-semibold"
                                      : "hover:bg-surface-subtle text-fg-tertiary"
                                  }`}
                                >
                                  <span className="truncate">{dept.name}</span>
                                  <span
                                    className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                      isAssigned
                                        ? "bg-brand border-brand text-fg-on-emphasis"
                                        : "border-line-strong bg-surface"
                                    }`}
                                  >
                                    {isAssigned && <Check className="w-2.5 h-2.5" />}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );

  if (typeof document !== "undefined") {
    return createPortal(content, document.body);
  }

  return content;
}
