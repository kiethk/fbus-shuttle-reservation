import { useId, useState, type KeyboardEvent } from "react";
import {
  ClipboardCheck,
  Cloud,
  CreditCard,
  Database,
  Globe,
  GraduationCap,
  Mail,
  MapPin,
  Monitor,
  Server,
  ShieldCheck,
} from "lucide-react";
import {
  ARCHITECTURE_TABS,
  CONTEXT_ENTITIES,
  CONTEXT_FLOW_EDGES,
  CONTEXT_SYSTEM_CIRCLE,
  SYS_ARCH_EDGES,
  SYS_ARCH_NODES,
  USE_CASE_ACTORS,
  USE_CASE_ITEMS,
  USE_CASE_RELATIONS,
  type AccentTone,
  type SysArchNode,
} from "../data/architectureData";
import type { DiagramCanvasRenderProps } from "../types/presentation";
import { DiagramStudioFrame } from "./DiagramStudioFrame";

interface AccentColorSet {
  stroke: string;
  softFill: string;
  badgeFill: string;
  badgeText: string;
  dot: string;
}

interface DiagramPalette {
  isLight: boolean;
  outerBoxFill: string;
  outerBoxStroke: string;
  innerBoxFill: string;
  innerBoxStroke: string;
  boxLabel: string;
  nodeFill: string;
  nodeStroke: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  edgeDefault: string;
  pillFill: string;
  pillStroke: string;
  pillText: string;
  hollowFill: string;
  bandDivider: string;
  accents: Record<AccentTone, AccentColorSet>;
}

function getDiagramPalette(theme: "dark" | "light"): DiagramPalette {
  if (theme === "light") {
    return {
      isLight: true,
      outerBoxFill: "#F1F5F9",
      outerBoxStroke: "#94A3B8",
      innerBoxFill: "#FFFFFF",
      innerBoxStroke: "#CBD5E1",
      boxLabel: "#334155",
      nodeFill: "#FFFFFF",
      nodeStroke: "#CBD5E1",
      textPrimary: "#0F172A",
      textSecondary: "#334155",
      textMuted: "#475569",
      edgeDefault: "#475569",
      pillFill: "#FFFFFF",
      pillStroke: "#CBD5E1",
      pillText: "#0F172A",
      hollowFill: "#F8FAFC",
      bandDivider: "#CBD5E1",
      accents: {
        orange: {
          stroke: "#EA580C",
          softFill: "#FFF7ED",
          badgeFill: "#FFEDD5",
          badgeText: "#9A3412",
          dot: "#EA580C",
        },
        sky: {
          stroke: "#0284C7",
          softFill: "#F0F9FF",
          badgeFill: "#E0F2FE",
          badgeText: "#075985",
          dot: "#0284C7",
        },
        emerald: {
          stroke: "#059669",
          softFill: "#ECFDF5",
          badgeFill: "#D1FAE5",
          badgeText: "#065F46",
          dot: "#059669",
        },
        amber: {
          stroke: "#D97706",
          softFill: "#FFFBEB",
          badgeFill: "#FEF3C7",
          badgeText: "#92400E",
          dot: "#D97706",
        },
        violet: {
          stroke: "#7C3AED",
          softFill: "#F5F3FF",
          badgeFill: "#EDE9FE",
          badgeText: "#5B21B6",
          dot: "#7C3AED",
        },
      },
    };
  }

  return {
    isLight: false,
    outerBoxFill: "rgba(15, 23, 42, 0.58)",
    outerBoxStroke: "#334155",
    innerBoxFill: "rgba(15, 23, 42, 0.44)",
    innerBoxStroke: "#1E293B",
    boxLabel: "#94A3B8",
    nodeFill: "#111827",
    nodeStroke: "#334155",
    textPrimary: "#F8FAFC",
    textSecondary: "#CBD5E1",
    textMuted: "#94A3B8",
    edgeDefault: "#64748B",
    pillFill: "#0F172A",
    pillStroke: "#334155",
    pillText: "#E2E8F0",
    hollowFill: "#0B1120",
    bandDivider: "#1E293B",
    accents: {
      orange: {
        stroke: "#F37021",
        softFill: "#1C1412",
        badgeFill: "rgba(243, 112, 33, 0.18)",
        badgeText: "#FDBA74",
        dot: "#FB923C",
      },
      sky: {
        stroke: "#38BDF8",
        softFill: "#0E1C2A",
        badgeFill: "rgba(56, 189, 248, 0.18)",
        badgeText: "#7DD3FC",
        dot: "#38BDF8",
      },
      emerald: {
        stroke: "#22C55E",
        softFill: "#0D2018",
        badgeFill: "rgba(34, 197, 94, 0.18)",
        badgeText: "#86EFAC",
        dot: "#4ADE80",
      },
      amber: {
        stroke: "#F59E0B",
        softFill: "#20190E",
        badgeFill: "rgba(245, 158, 11, 0.18)",
        badgeText: "#FCD34D",
        dot: "#FBBF24",
      },
      violet: {
        stroke: "#A78BFA",
        softFill: "#19142B",
        badgeFill: "rgba(167, 139, 250, 0.18)",
        badgeText: "#DDD6FE",
        dot: "#C4B5FD",
      },
    },
  };
}

function handleNodeKeyDown(event: KeyboardEvent<SVGGElement>, onActivate: () => void) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    onActivate();
  }
}

function renderSysNodeIcon(nodeId: string, color: string) {
  const iconProps = { width: 17, height: 17, stroke: color, strokeWidth: 2 };
  switch (nodeId) {
    case "client-box":
      return <Monitor {...iconProps} />;
    case "fe-app":
      return <Globe {...iconProps} />;
    case "be-api":
      return <Server {...iconProps} />;
    case "db-pg":
      return <Database {...iconProps} />;
    case "ext-smtp":
      return <Mail {...iconProps} />;
    case "ext-payos":
      return <CreditCard {...iconProps} />;
    case "ext-gps":
      return <MapPin {...iconProps} />;
    default:
      return <Cloud {...iconProps} />;
  }
}

function renderContextEntityIcon(entityId: string, color: string) {
  const iconProps = { width: 16, height: 16, stroke: color, strokeWidth: 2 };
  switch (entityId) {
    case "ctx-student":
      return <GraduationCap {...iconProps} />;
    case "ctx-coordinator":
      return <ClipboardCheck {...iconProps} />;
    case "ctx-admin":
      return <ShieldCheck {...iconProps} />;
    case "ctx-email":
      return <Mail {...iconProps} />;
    case "ctx-payos":
      return <CreditCard {...iconProps} />;
    default:
      return <Globe {...iconProps} />;
  }
}

// =============================================================================
// TAB 1: SYSTEM ARCHITECTURE SVG
// =============================================================================

function SystemArchitectureSvg({
  canvasTheme,
  activeStepIndex,
  onSelectStep,
}: DiagramCanvasRenderProps) {
  const uid = useId().replace(/:/g, "");
  const palette = getDiagramPalette(canvasTheme);
  const tab = ARCHITECTURE_TABS[0];
  const isOverview = activeStepIndex < 0;
  const activeStep = !isOverview ? tab.steps[activeStepIndex] : null;
  const activeNodeSet = new Set(activeStep?.activeNodeIds ?? []);
  const activeEdgeSet = new Set(activeStep?.activeEdgeIds ?? []);

  const renderNode = (node: SysArchNode) => {
    const isActive = isOverview || activeNodeSet.has(node.id);
    const accent = palette.accents[node.accent];
    const strokeColor = isActive ? accent.stroke : palette.nodeStroke;
    const fillColor = isActive && !isOverview ? accent.softFill : palette.nodeFill;
    const opacity = isActive ? 1 : 0.42;

    if (node.shape === "cylinder") {
      const rx = node.w / 2;
      const ry = 14;
      const topY = node.y + ry;
      const bottomY = node.y + node.h - ry;

      return (
        <g
          key={node.id}
          data-interactive="true"
          role="button"
          tabIndex={0}
          aria-label={`${node.title} — nhấn để xem bước tương ứng`}
          onClick={() => onSelectStep(node.stepIndex)}
          onKeyDown={(e) => handleNodeKeyDown(e, () => onSelectStep(node.stepIndex))}
          style={{ opacity, transition: "opacity 220ms ease" }}
          className="cursor-pointer outline-none"
        >
          <title>{`${node.title} (${node.subtitle})`}</title>
          {isActive && !isOverview && (
            <rect
              x={node.x - 5}
              y={node.y - 5}
              width={node.w + 10}
              height={node.h + 10}
              rx={18}
              fill="none"
              stroke={accent.stroke}
              strokeWidth={1.5}
              strokeOpacity={0.35}
            />
          )}
          {/* Cylinder body */}
          <path
            d={`M ${node.x} ${topY} L ${node.x} ${bottomY} A ${rx} ${ry} 0 0 0 ${node.x + node.w} ${bottomY} L ${node.x + node.w} ${topY} Z`}
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={isActive ? 2 : 1.4}
          />
          {/* Top ellipse */}
          <ellipse
            cx={node.x + rx}
            cy={topY}
            rx={rx}
            ry={ry}
            fill={isActive ? accent.badgeFill : palette.innerBoxFill}
            stroke={strokeColor}
            strokeWidth={isActive ? 2 : 1.4}
          />
          {/* Inner subtle arc */}
          <path
            d={`M ${node.x + 12} ${topY + 12} A ${rx - 12} ${ry - 3} 0 0 0 ${node.x + node.w - 12} ${topY + 12}`}
            fill="none"
            stroke={strokeColor}
            strokeOpacity={0.35}
            strokeWidth={1}
          />
          {/* Icon + Text */}
          <g transform={`translate(${node.x + 22}, ${node.y + 42})`}>
            <rect width={28} height={28} rx={8} fill={accent.badgeFill} />
            <g transform="translate(5.5, 5.5)">{renderSysNodeIcon(node.id, accent.stroke)}</g>
          </g>
          <text
            x={node.x + 60}
            y={node.y + 54}
            fill={palette.textPrimary}
            fontSize={13}
            fontWeight={700}
            fontFamily="var(--font-display)"
          >
            {node.title}
          </text>
          <text
            x={node.x + 60}
            y={node.y + 72}
            fill={palette.textSecondary}
            fontSize={10.5}
            fontFamily="var(--font-mono)"
          >
            {node.subtitle}
          </text>
        </g>
      );
    }

    return (
      <g
        key={node.id}
        data-interactive="true"
        role="button"
        tabIndex={0}
        aria-label={`${node.title} — nhấn để xem bước tương ứng`}
        onClick={() => onSelectStep(node.stepIndex)}
        onKeyDown={(e) => handleNodeKeyDown(e, () => onSelectStep(node.stepIndex))}
        style={{ opacity, transition: "opacity 220ms ease" }}
        className="cursor-pointer outline-none"
      >
        <title>{`${node.title} (${node.subtitle})`}</title>
        {isActive && !isOverview && (
          <rect
            x={node.x - 4}
            y={node.y - 4}
            width={node.w + 8}
            height={node.h + 8}
            rx={17}
            fill="none"
            stroke={accent.stroke}
            strokeWidth={2}
            strokeOpacity={0.32}
          />
        )}
        <rect
          x={node.x}
          y={node.y}
          width={node.w}
          height={node.h}
          rx={14}
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth={isActive ? 2 : 1.4}
        />
        {/* Top accent hairline */}
        <line
          x1={node.x + 14}
          y1={node.y + 1.5}
          x2={node.x + node.w - 14}
          y2={node.y + 1.5}
          stroke={accent.stroke}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeOpacity={isActive ? 0.95 : 0.45}
        />
        {/* Badge pill */}
        <rect
          x={node.x + 16}
          y={node.y + 14}
          width={Math.min(116, node.w - 64)}
          height={18}
          rx={6}
          fill={accent.badgeFill}
        />
        <text
          x={node.x + 24}
          y={node.y + 26.5}
          fill={accent.badgeText}
          fontSize={9}
          fontWeight={700}
          letterSpacing={0.6}
          fontFamily="var(--font-mono)"
        >
          {node.badge}
        </text>
        {/* Icon */}
        <g transform={`translate(${node.x + node.w - 42}, ${node.y + 14})`}>
          <rect width={28} height={28} rx={8} fill={accent.badgeFill} />
          <g transform="translate(5.5, 5.5)">{renderSysNodeIcon(node.id, accent.stroke)}</g>
        </g>
        {/* Title & Subtitle */}
        <text
          x={node.x + 16}
          y={node.y + (node.h > 110 ? 74 : 62)}
          fill={palette.textPrimary}
          fontSize={14}
          fontWeight={700}
          fontFamily="var(--font-display)"
        >
          {node.title}
        </text>
        <text
          x={node.x + 16}
          y={node.y + (node.h > 110 ? 96 : 80)}
          fill={palette.textSecondary}
          fontSize={10.8}
          fontFamily="var(--font-mono)"
        >
          {node.subtitle}
        </text>
      </g>
    );
  };

  return (
    <svg
      viewBox="0 0 1160 640"
      className="h-auto w-full select-none"
      role="img"
      aria-label="Sơ đồ kiến trúc hệ thống F-BUS Shuttle Reservation"
    >
      <defs>
        {(["orange", "sky", "emerald", "amber", "violet"] as AccentTone[]).map((tone) => (
          <marker
            key={tone}
            id={`${uid}-arrow-${tone}`}
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.2 L 9.5 5 L 0 8.8 z" fill={palette.accents[tone].stroke} />
          </marker>
        ))}
        <marker
          id={`${uid}-arrow-muted`}
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="6.5"
          markerHeight="6.5"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.2 L 9.5 5 L 0 8.8 z" fill={palette.edgeDefault} />
        </marker>
      </defs>

      {/* Container 1: External Systems */}
      <g>
        <rect
          x={492}
          y={22}
          width={636}
          height={158}
          rx={18}
          fill={palette.outerBoxFill}
          stroke={palette.outerBoxStroke}
          strokeWidth={1.4}
          strokeDasharray="7 6"
        />
        <text
          x={510}
          y={46}
          fill={palette.boxLabel}
          fontSize={12}
          fontWeight={700}
          fontFamily="var(--font-display)"
        >
          External Systems
        </text>
      </g>

      {/* Container 2: Vercel (Cloud Frontend) */}
      <g>
        <rect
          x={44}
          y={260}
          width={322}
          height={292}
          rx={18}
          fill={palette.outerBoxFill}
          stroke={palette.outerBoxStroke}
          strokeWidth={1.4}
          strokeDasharray="7 6"
        />
        <rect
          x={62}
          y={284}
          width={286}
          height={224}
          rx={14}
          fill={palette.innerBoxFill}
          stroke={palette.innerBoxStroke}
          strokeWidth={1.2}
          strokeDasharray="4 4"
        />
        <text
          x={78}
          y={494}
          fill={palette.textMuted}
          fontSize={11}
          fontWeight={600}
          fontFamily="var(--font-mono)"
        >
          Frontend
        </text>
        <text
          x={62}
          y={536}
          fill={palette.boxLabel}
          fontSize={12.5}
          fontWeight={700}
          fontFamily="var(--font-display)"
        >
          Vercel (Cloud Frontend)
        </text>
      </g>

      {/* Container 3: Render (Cloud Backend & Database) */}
      <g>
        <rect
          x={492}
          y={260}
          width={636}
          height={358}
          rx={18}
          fill={palette.outerBoxFill}
          stroke={palette.outerBoxStroke}
          strokeWidth={1.4}
          strokeDasharray="7 6"
        />
        {/* Backend inner group */}
        <rect
          x={512}
          y={280}
          width={596}
          height={134}
          rx={14}
          fill={palette.innerBoxFill}
          stroke={palette.innerBoxStroke}
          strokeWidth={1.2}
          strokeDasharray="4 4"
        />
        <text
          x={528}
          y={404}
          fill={palette.textMuted}
          fontSize={11}
          fontWeight={600}
          fontFamily="var(--font-mono)"
        >
          Backend
        </text>
        {/* Database inner group */}
        <rect
          x={512}
          y={460}
          width={596}
          height={128}
          rx={14}
          fill={palette.innerBoxFill}
          stroke={palette.innerBoxStroke}
          strokeWidth={1.2}
          strokeDasharray="4 4"
        />
        <text
          x={528}
          y={578}
          fill={palette.textMuted}
          fontSize={11}
          fontWeight={600}
          fontFamily="var(--font-mono)"
        >
          Database
        </text>
        <text
          x={512}
          y={606}
          fill={palette.boxLabel}
          fontSize={12.5}
          fontWeight={700}
          fontFamily="var(--font-display)"
        >
          Render (Cloud Backend &amp; Database)
        </text>
      </g>

      {/* Edges */}
      {SYS_ARCH_EDGES.map((edge) => {
        const isActive = isOverview || activeEdgeSet.has(edge.id);
        const accent = palette.accents[edge.accent];
        const strokeColor = isActive ? accent.stroke : palette.edgeDefault;
        const marker = isActive ? `url(#${uid}-arrow-${edge.accent})` : `url(#${uid}-arrow-muted)`;
        const pillH = edge.labelLines.length > 1 ? 34 : 24;

        return (
          <g
            key={edge.id}
            style={{ opacity: isActive ? 1 : 0.32, transition: "opacity 220ms ease" }}
          >
            {isActive && !isOverview && (
              <path
                d={edge.d}
                fill="none"
                stroke={accent.stroke}
                strokeWidth={5.5}
                strokeOpacity={0.18}
                strokeLinecap="round"
              />
            )}
            <path
              d={edge.d}
              fill="none"
              stroke={strokeColor}
              strokeWidth={isActive ? 2 : 1.4}
              strokeDasharray={edge.dashed ? "6 5" : undefined}
              markerEnd={marker}
            />
            {isActive && !isOverview && (
              <>
                <path
                  d={edge.d}
                  fill="none"
                  stroke={accent.dot}
                  strokeWidth={2.2}
                  className="animate-flow-dash"
                />
                <circle r={4} fill={accent.dot}>
                  <animateMotion dur="1.7s" repeatCount="indefinite" path={edge.d} />
                </circle>
              </>
            )}

            {/* Label Pill */}
            <rect
              x={edge.labelX - edge.labelW / 2}
              y={edge.labelY - pillH / 2}
              width={edge.labelW}
              height={pillH}
              rx={8}
              fill={palette.pillFill}
              stroke={isActive ? accent.stroke : palette.pillStroke}
              strokeWidth={isActive ? 1.4 : 1}
            />
            {edge.labelLines.map((line, i) => (
              <text
                key={line}
                x={edge.labelX}
                y={
                  edge.labelLines.length === 1
                    ? edge.labelY + 4
                    : edge.labelY - 3 + i * 13
                }
                textAnchor="middle"
                fill={isActive ? palette.textPrimary : palette.pillText}
                fontSize={10.5}
                fontWeight={isActive ? 600 : 500}
                fontFamily="var(--font-mono)"
              >
                {line}
              </text>
            ))}
          </g>
        );
      })}

      {/* Nodes */}
      {SYS_ARCH_NODES.map(renderNode)}
    </svg>
  );
}

// =============================================================================
// TAB 2: CONTEXT DIAGRAM (DFD LEVEL 0) SVG
// =============================================================================

function ContextDiagramSvg({
  canvasTheme,
  activeStepIndex,
  onSelectStep,
}: DiagramCanvasRenderProps) {
  const uid = useId().replace(/:/g, "");
  const palette = getDiagramPalette(canvasTheme);
  const tab = ARCHITECTURE_TABS[1];
  const isOverview = activeStepIndex < 0;
  const activeStep = !isOverview ? tab.steps[activeStepIndex] : null;
  const activeNodeSet = new Set(activeStep?.activeNodeIds ?? []);
  const activeEdgeSet = new Set(activeStep?.activeEdgeIds ?? []);

  const isSystemActive = isOverview || activeNodeSet.has(CONTEXT_SYSTEM_CIRCLE.id);
  const orangeAccent = palette.accents.orange;

  return (
    <svg
      viewBox="0 0 1160 660"
      className="h-auto w-full select-none"
      role="img"
      aria-label="Biểu đồ ngữ cảnh DFD Level 0 của hệ thống F-BUS Shuttle Reservation"
    >
      <defs>
        {(["orange", "sky", "emerald", "amber", "violet"] as AccentTone[]).map((tone) => (
          <marker
            key={tone}
            id={`${uid}-ctx-arrow-${tone}`}
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.2 L 9.5 5 L 0 8.8 z" fill={palette.accents[tone].stroke} />
          </marker>
        ))}
        <marker
          id={`${uid}-ctx-arrow-muted`}
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="6.5"
          markerHeight="6.5"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.2 L 9.5 5 L 0 8.8 z" fill={palette.edgeDefault} />
        </marker>
      </defs>

      {/* Top-Left DFD Header Stamp */}
      <g>
        <text
          x={34}
          y={34}
          fill={palette.textMuted}
          fontSize={10.5}
          fontWeight={700}
          letterSpacing={1.1}
          fontFamily="var(--font-mono)"
        >
          DFD LEVEL 0 · CONTEXT DIAGRAM
        </text>
        <text
          x={34}
          y={58}
          fill={palette.textPrimary}
          fontSize={16}
          fontWeight={800}
          fontFamily="var(--font-display)"
        >
          F-BUS Shuttle Reservation System
        </text>
      </g>

      {/* Top-Right Compact Legend */}
      <g transform="translate(888, 22)">
        <rect
          width={238}
          height={42}
          rx={10}
          fill={palette.outerBoxFill}
          stroke={palette.outerBoxStroke}
          strokeWidth={1}
        />
        <circle cx={22} cy={21} r={8} fill={palette.nodeFill} stroke={orangeAccent.stroke} strokeWidth={1.6} />
        <text x={38} y={24.5} fill={palette.textSecondary} fontSize={10.5} fontFamily="var(--font-mono)">
          System (0)
        </text>
        <rect
          x={124}
          y={13}
          width={18}
          height={15}
          rx={2}
          fill={palette.nodeFill}
          stroke={palette.accents.sky.stroke}
          strokeWidth={1.5}
        />
        <text x={150} y={24.5} fill={palette.textSecondary} fontSize={10.5} fontFamily="var(--font-mono)">
          Entity (5)
        </text>
      </g>

      {/* 10 Exact Bidirectional Data Flows */}
      {CONTEXT_FLOW_EDGES.map((edge) => {
        const isActive = isOverview || activeEdgeSet.has(edge.id);
        const accent = palette.accents[edge.accent];
        const strokeColor = isActive ? accent.stroke : palette.edgeDefault;
        const marker = isActive
          ? `url(#${uid}-ctx-arrow-${edge.accent})`
          : `url(#${uid}-ctx-arrow-muted)`;
        const pillH = 38;

        return (
          <g
            key={edge.id}
            style={{ opacity: isActive ? 1 : 0.28, transition: "opacity 220ms ease" }}
          >
            {isActive && !isOverview && (
              <path
                d={edge.d}
                fill="none"
                stroke={accent.stroke}
                strokeWidth={5.5}
                strokeOpacity={0.18}
                strokeLinecap="round"
              />
            )}
            <path
              d={edge.d}
              fill="none"
              stroke={strokeColor}
              strokeWidth={isActive ? 2 : 1.35}
              markerEnd={marker}
            />
            {isActive && !isOverview && (
              <>
                <path
                  d={edge.d}
                  fill="none"
                  stroke={accent.dot}
                  strokeWidth={2.2}
                  className="animate-flow-dash"
                />
                <circle r={4} fill={accent.dot}>
                  <animateMotion dur="2s" repeatCount="indefinite" path={edge.d} />
                </circle>
              </>
            )}

            {/* Label Pill */}
            <rect
              x={edge.labelX - edge.labelW / 2}
              y={edge.labelY - pillH / 2}
              width={edge.labelW}
              height={pillH}
              rx={9}
              fill={palette.pillFill}
              stroke={isActive ? accent.stroke : palette.pillStroke}
              strokeWidth={isActive ? 1.45 : 1}
            />
            {edge.labelLines.map((line, i) => (
              <text
                key={line}
                x={edge.labelX}
                y={edge.labelY - 4 + i * 14}
                textAnchor="middle"
                fill={isActive ? palette.textPrimary : palette.pillText}
                fontSize={10.5}
                fontWeight={isActive ? 600 : 500}
                fontFamily="var(--font-sans)"
              >
                {line}
              </text>
            ))}
          </g>
        );
      })}

      {/* Central Circle: 0 · F-BUS Shuttle Reservation System */}
      <g
        data-interactive="true"
        role="button"
        tabIndex={0}
        aria-label="Trung tâm hệ thống F-BUS Shuttle Reservation System — xem tổng quan"
        onClick={() => onSelectStep(-1)}
        onKeyDown={(e) => handleNodeKeyDown(e, () => onSelectStep(-1))}
        className="cursor-pointer outline-none"
      >
        <title>0 · F-BUS Shuttle Reservation System (Bấm để xem tổng quan)</title>
        {/* Outer Halo Ring */}
        <circle
          cx={CONTEXT_SYSTEM_CIRCLE.cx}
          cy={CONTEXT_SYSTEM_CIRCLE.cy}
          r={CONTEXT_SYSTEM_CIRCLE.r + 9}
          fill="none"
          stroke={orangeAccent.stroke}
          strokeWidth={1.5}
          strokeDasharray="5 5"
          strokeOpacity={isSystemActive ? 0.45 : 0.2}
        />
        {/* True Circle (DFD-0 standard) */}
        <circle
          cx={CONTEXT_SYSTEM_CIRCLE.cx}
          cy={CONTEXT_SYSTEM_CIRCLE.cy}
          r={CONTEXT_SYSTEM_CIRCLE.r}
          fill={isSystemActive && !isOverview ? orangeAccent.softFill : palette.nodeFill}
          stroke={orangeAccent.stroke}
          strokeWidth={2.6}
        />
        {/* DFD Process 0 Divider Header */}
        <line
          x1={CONTEXT_SYSTEM_CIRCLE.cx - 72}
          y1={CONTEXT_SYSTEM_CIRCLE.cy - 54}
          x2={CONTEXT_SYSTEM_CIRCLE.cx + 72}
          y2={CONTEXT_SYSTEM_CIRCLE.cy - 54}
          stroke={orangeAccent.stroke}
          strokeOpacity={0.5}
          strokeWidth={1.4}
        />
        <text
          x={CONTEXT_SYSTEM_CIRCLE.cx}
          y={CONTEXT_SYSTEM_CIRCLE.cy - 64}
          textAnchor="middle"
          fill={orangeAccent.badgeText}
          fontSize={12}
          fontWeight={800}
          fontFamily="var(--font-mono)"
        >
          0
        </text>
        <text
          x={CONTEXT_SYSTEM_CIRCLE.cx}
          y={CONTEXT_SYSTEM_CIRCLE.cy - 12}
          textAnchor="middle"
          fill={palette.textPrimary}
          fontSize={15}
          fontWeight={800}
          fontFamily="var(--font-display)"
        >
          F-BUS Shuttle
        </text>
        <text
          x={CONTEXT_SYSTEM_CIRCLE.cx}
          y={CONTEXT_SYSTEM_CIRCLE.cy + 10}
          textAnchor="middle"
          fill={palette.textPrimary}
          fontSize={15}
          fontWeight={800}
          fontFamily="var(--font-display)"
        >
          Reservation
        </text>
        <text
          x={CONTEXT_SYSTEM_CIRCLE.cx}
          y={CONTEXT_SYSTEM_CIRCLE.cy + 32}
          textAnchor="middle"
          fill={palette.textPrimary}
          fontSize={15}
          fontWeight={800}
          fontFamily="var(--font-display)"
        >
          System
        </text>
        <text
          x={CONTEXT_SYSTEM_CIRCLE.cx}
          y={CONTEXT_SYSTEM_CIRCLE.cy + 56}
          textAnchor="middle"
          fill={palette.textMuted}
          fontSize={9.5}
          fontWeight={600}
          fontFamily="var(--font-mono)"
        >
          FPTU STUDENT SHUTTLE
        </text>
      </g>

      {/* 5 Rectangular External Entities (DFD-0 strict rectangle notation) */}
      {CONTEXT_ENTITIES.map((entity) => {
        const isActive = isOverview || activeNodeSet.has(entity.id);
        const accent = palette.accents[entity.accent];

        return (
          <g
            key={entity.id}
            data-interactive="true"
            role="button"
            tabIndex={0}
            aria-label={`${entity.name} — nhấn để xem luồng dữ liệu`}
            onClick={() => onSelectStep(entity.stepIndex)}
            onKeyDown={(e) => handleNodeKeyDown(e, () => onSelectStep(entity.stepIndex))}
            style={{ opacity: isActive ? 1 : 0.42, transition: "opacity 220ms ease" }}
            className="cursor-pointer outline-none"
          >
            <title>{`${entity.name} (${entity.roleTag})`}</title>
            {isActive && !isOverview && (
              <rect
                x={entity.x - 4}
                y={entity.y - 4}
                width={entity.w + 8}
                height={entity.h + 8}
                rx={4}
                fill="none"
                stroke={accent.stroke}
                strokeWidth={2}
                strokeOpacity={0.34}
              />
            )}
            {/* Sharp rectangle per DFD-0 rules */}
            <rect
              x={entity.x}
              y={entity.y}
              width={entity.w}
              height={entity.h}
              rx={2}
              fill={isActive && !isOverview ? accent.softFill : palette.nodeFill}
              stroke={isActive ? accent.stroke : palette.nodeStroke}
              strokeWidth={isActive ? 2 : 1.5}
            />
            {/* Left Accent Stripe */}
            <rect
              x={entity.x}
              y={entity.y}
              width={5}
              height={entity.h}
              fill={accent.stroke}
            />
            {/* Icon */}
            <g transform={`translate(${entity.x + 15}, ${entity.y + 15})`}>
              <rect width={28} height={28} rx={6} fill={accent.badgeFill} />
              <g transform="translate(6, 6)">
                {renderContextEntityIcon(entity.id, accent.stroke)}
              </g>
            </g>
            {/* Entity Name + Role Tag */}
            <text
              x={entity.x + 52}
              y={entity.y + 25}
              fill={palette.textPrimary}
              fontSize={13.5}
              fontWeight={700}
              fontFamily="var(--font-display)"
            >
              {entity.name}
            </text>
            <text
              x={entity.x + 52}
              y={entity.y + 43}
              fill={accent.badgeText}
              fontSize={9}
              fontWeight={700}
              letterSpacing={0.5}
              fontFamily="var(--font-mono)"
            >
              {entity.roleTag}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// =============================================================================
// TAB 3: USE CASE OVERVIEW SVG
// =============================================================================

function UseCaseDiagramSvg({
  canvasTheme,
  activeStepIndex,
  onSelectStep,
}: DiagramCanvasRenderProps) {
  const uid = useId().replace(/:/g, "");
  const palette = getDiagramPalette(canvasTheme);
  const tab = ARCHITECTURE_TABS[2];
  const isOverview = activeStepIndex < 0;
  const activeStep = !isOverview ? tab.steps[activeStepIndex] : null;
  const activeNodeSet = new Set(activeStep?.activeNodeIds ?? []);
  const activeEdgeSet = new Set(activeStep?.activeEdgeIds ?? []);

  const bands = [
    { label: "AUTH & BASE", y: 54, h: 56, accent: "amber" as AccentTone, stepIndex: 0 },
    { label: "STUDENT JOURNEY", y: 118, h: 262, accent: "orange" as AccentTone, stepIndex: 1 },
    { label: "COORDINATOR OPS", y: 388, h: 150, accent: "sky" as AccentTone, stepIndex: 2 },
    { label: "ADMIN GOVERNANCE", y: 558, h: 162, accent: "violet" as AccentTone, stepIndex: 3 },
  ];

  return (
    <svg
      viewBox="0 0 1200 760"
      className="h-auto w-full select-none"
      role="img"
      aria-label="Sơ đồ Use Case tổng quan hệ thống F-BUS Shuttle Reservation"
    >
      <defs>
        {/* Hollow triangle marker for UML generalization (--▷) */}
        <marker
          id={`${uid}-uml-gen-active`}
          viewBox="0 0 14 14"
          refX="12"
          refY="7"
          markerWidth="10"
          markerHeight="10"
          orient="auto"
        >
          <path
            d="M 1 1.5 L 12.5 7 L 1 12.5 z"
            fill={palette.hollowFill}
            stroke={palette.accents.amber.stroke}
            strokeWidth={1.8}
          />
        </marker>
        <marker
          id={`${uid}-uml-gen-muted`}
          viewBox="0 0 14 14"
          refX="12"
          refY="7"
          markerWidth="10"
          markerHeight="10"
          orient="auto"
        >
          <path
            d="M 1 1.5 L 12.5 7 L 1 12.5 z"
            fill={palette.hollowFill}
            stroke={palette.edgeDefault}
            strokeWidth={1.5}
          />
        </marker>

        {/* Open V arrowhead for <<include>> and <<extend>> */}
        {(["orange", "sky", "emerald", "amber", "violet"] as AccentTone[]).map((tone) => (
          <marker
            key={tone}
            id={`${uid}-uml-open-${tone}`}
            viewBox="0 0 12 12"
            refX="10"
            refY="6"
            markerWidth="8"
            markerHeight="8"
            orient="auto"
          >
            <path
              d="M 1.5 1.5 L 10.5 6 L 1.5 10.5"
              fill="none"
              stroke={palette.accents[tone].stroke}
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </marker>
        ))}
        <marker
          id={`${uid}-uml-open-muted`}
          viewBox="0 0 12 12"
          refX="10"
          refY="6"
          markerWidth="8"
          markerHeight="8"
          orient="auto"
        >
          <path
            d="M 1.5 1.5 L 10.5 6 L 1.5 10.5"
            fill="none"
            stroke={palette.edgeDefault}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </marker>
      </defs>

      {/* System Boundary Box */}
      <rect
        x={214}
        y={20}
        width={966}
        height={720}
        rx={18}
        fill={palette.outerBoxFill}
        stroke={palette.outerBoxStroke}
        strokeWidth={1.8}
      />
      <text
        x={697}
        y={44}
        textAnchor="middle"
        fill={palette.textPrimary}
        fontSize={14.5}
        fontWeight={800}
        fontFamily="var(--font-display)"
      >
        Hệ thống Đặt chỗ Xe buýt F-BUS
      </text>

      {/* Subtle Role Bands inside System Boundary */}
      {bands.map((band) => {
        const isBandActive = isOverview || activeStepIndex === band.stepIndex;
        const accent = palette.accents[band.accent];
        return (
          <g key={band.label}>
            <rect
              x={228}
              y={band.y}
              width={938}
              height={band.h}
              rx={12}
              fill={isBandActive && !isOverview ? accent.softFill : palette.innerBoxFill}
              fillOpacity={isBandActive ? 0.65 : 0.35}
              stroke={isBandActive && !isOverview ? accent.stroke : palette.bandDivider}
              strokeOpacity={isBandActive && !isOverview ? 0.45 : 0.7}
              strokeWidth={1}
              strokeDasharray="4 4"
            />
            <text
              x={1154}
              y={band.y + band.h - 10}
              textAnchor="end"
              fill={isBandActive ? accent.badgeText : palette.textMuted}
              fontSize={9}
              fontWeight={700}
              letterSpacing={0.7}
              fontFamily="var(--font-mono)"
            >
              {band.label}
            </text>
          </g>
        );
      })}

      {/* Relationships: Generalizations, Associations, <<include>>, <<extend>> */}
      {USE_CASE_RELATIONS.map((rel) => {
        const isActive = isOverview || activeEdgeSet.has(rel.id);
        const accent = palette.accents[rel.accent];
        const strokeColor = isActive ? accent.stroke : palette.edgeDefault;

        if (rel.kind === "generalization") {
          return (
            <path
              key={rel.id}
              d={rel.d}
              fill="none"
              stroke={isActive ? palette.accents.amber.stroke : palette.edgeDefault}
              strokeWidth={isActive ? 1.9 : 1.3}
              strokeLinejoin="round"
              markerEnd={
                isActive ? `url(#${uid}-uml-gen-active)` : `url(#${uid}-uml-gen-muted)`
              }
              style={{ opacity: isActive ? 1 : 0.35, transition: "opacity 220ms ease" }}
            />
          );
        }

        if (rel.kind === "association") {
          return (
            <path
              key={rel.id}
              d={rel.d}
              fill="none"
              stroke={strokeColor}
              strokeWidth={isActive ? 1.7 : 1.15}
              style={{ opacity: isActive ? 0.92 : 0.25, transition: "opacity 220ms ease" }}
            />
          );
        }

        const marker = isActive
          ? `url(#${uid}-uml-open-${rel.accent})`
          : `url(#${uid}-uml-open-muted)`;

        return (
          <g
            key={rel.id}
            style={{ opacity: isActive ? 1 : 0.26, transition: "opacity 220ms ease" }}
          >
            <path
              d={rel.d}
              fill="none"
              stroke={strokeColor}
              strokeWidth={isActive ? 1.85 : 1.25}
              strokeDasharray="6 4"
              strokeLinejoin="round"
              markerEnd={marker}
              className={isActive && !isOverview ? "animate-flow-dash" : undefined}
            />
            {rel.label && rel.labelX !== undefined && rel.labelY !== undefined && (
              <>
                <rect
                  x={rel.labelX - 36}
                  y={rel.labelY - 9}
                  width={72}
                  height={18}
                  rx={6}
                  fill={palette.pillFill}
                  stroke={isActive ? accent.stroke : palette.pillStroke}
                  strokeWidth={isActive ? 1.2 : 0.9}
                />
                <text
                  x={rel.labelX}
                  y={rel.labelY + 3.2}
                  textAnchor="middle"
                  fill={isActive ? accent.badgeText : palette.textMuted}
                  fontSize={9}
                  fontWeight={700}
                  fontFamily="var(--font-mono)"
                >
                  {rel.label}
                </text>
              </>
            )}
          </g>
        );
      })}

      {/* 4 UML Stick-Figure Actors on the Left */}
      {USE_CASE_ACTORS.map((actor) => {
        const isActive = isOverview || activeNodeSet.has(actor.id);
        const accent = palette.accents[actor.accent];
        const strokeColor = isActive ? accent.stroke : palette.textSecondary;

        return (
          <g
            key={actor.id}
            data-interactive="true"
            role="button"
            tabIndex={0}
            aria-label={`Tác nhân ${actor.name} — nhấn để xem phạm vi Use Case`}
            onClick={() => onSelectStep(actor.stepIndex)}
            onKeyDown={(e) => handleNodeKeyDown(e, () => onSelectStep(actor.stepIndex))}
            style={{ opacity: isActive ? 1 : 0.4, transition: "opacity 220ms ease" }}
            className="cursor-pointer outline-none"
          >
            <title>{`Actor: ${actor.name}`}</title>
            {/* Subtle interactive backdrop card */}
            <rect
              x={actor.x - 32}
              y={actor.isBase ? actor.y - 42 : actor.y - 28}
              width={64}
              height={actor.isBase ? 78 : 84}
              rx={12}
              fill={isActive && !isOverview ? accent.softFill : "transparent"}
              stroke={isActive && !isOverview ? accent.stroke : "transparent"}
              strokeOpacity={0.4}
              strokeWidth={1.2}
            />
            {/* Head */}
            <circle
              cx={actor.x}
              cy={actor.y - 14}
              r={9}
              fill={palette.hollowFill}
              stroke={strokeColor}
              strokeWidth={2}
            />
            {/* Torso */}
            <line
              x1={actor.x}
              y1={actor.y - 5}
              x2={actor.x}
              y2={actor.y + 15}
              stroke={strokeColor}
              strokeWidth={2}
              strokeLinecap="round"
            />
            {/* Arms */}
            <line
              x1={actor.x - 14}
              y1={actor.y + 2}
              x2={actor.x + 14}
              y2={actor.y + 2}
              stroke={strokeColor}
              strokeWidth={2}
              strokeLinecap="round"
            />
            {/* Legs */}
            <line
              x1={actor.x}
              y1={actor.y + 15}
              x2={actor.x - 11}
              y2={actor.y + 31}
              stroke={strokeColor}
              strokeWidth={2}
              strokeLinecap="round"
            />
            <line
              x1={actor.x}
              y1={actor.y + 15}
              x2={actor.x + 11}
              y2={actor.y + 31}
              stroke={strokeColor}
              strokeWidth={2}
              strokeLinecap="round"
            />
            {/* Actor Name (above head for base User, below feet for inheriting roles) */}
            <text
              x={actor.x}
              y={actor.isBase ? actor.y - 29 : actor.y + 47}
              textAnchor="middle"
              fill={isActive ? palette.textPrimary : palette.textSecondary}
              fontSize={11.5}
              fontWeight={700}
              fontFamily="var(--font-display)"
            >
              {actor.name}
            </text>
          </g>
        );
      })}

      {/* Use Case Ellipses / Pills */}
      {USE_CASE_ITEMS.map((uc) => {
        const isActive = isOverview || activeNodeSet.has(uc.id);
        const accent = palette.accents[uc.accent];
        const cx = uc.x + uc.w / 2;
        const cy = uc.y + uc.h / 2;

        return (
          <g
            key={uc.id}
            data-interactive="true"
            role="button"
            tabIndex={0}
            aria-label={`${uc.labelLines.join(" ")} — nhấn để xem bước tương ứng`}
            onClick={() => onSelectStep(uc.stepIndex)}
            onKeyDown={(e) => handleNodeKeyDown(e, () => onSelectStep(uc.stepIndex))}
            style={{ opacity: isActive ? 1 : 0.36, transition: "opacity 220ms ease" }}
            className="cursor-pointer outline-none"
          >
            <title>{uc.labelLines.join(" ")}</title>
            <rect
              x={uc.x}
              y={uc.y}
              width={uc.w}
              height={uc.h}
              rx={uc.h / 2}
              fill={
                isActive && !isOverview
                  ? accent.softFill
                  : uc.column === "shared"
                    ? accent.badgeFill
                    : palette.nodeFill
              }
              stroke={isActive ? accent.stroke : palette.nodeStroke}
              strokeWidth={isActive ? 1.85 : 1.25}
            />
            {uc.labelLines.map((line, i) => (
              <text
                key={line}
                x={cx}
                y={
                  uc.labelLines.length === 1
                    ? cy + 4
                    : cy - 3 + i * 13
                }
                textAnchor="middle"
                fill={palette.textPrimary}
                fontSize={10.8}
                fontWeight={uc.column === "shared" || uc.id === "uc-login" ? 700 : 600}
                fontFamily="var(--font-sans)"
              >
                {line}
              </text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

// =============================================================================
// EXPORTED CHAPTER 3 SECTION
// =============================================================================

export function ArchitectureSection() {
  const [activeTabId, setActiveTabId] = useState<string>(ARCHITECTURE_TABS[0].id);

  const renderDiagram = (props: DiagramCanvasRenderProps) => {
    switch (activeTabId) {
      case "context-diagram":
        return <ContextDiagramSvg {...props} />;
      case "use-case-diagram":
        return <UseCaseDiagramSvg {...props} />;
      case "system-architecture":
      default:
        return <SystemArchitectureSvg {...props} />;
    }
  };

  return (
    <section
      id="architecture"
      className="relative scroll-mt-16 border-t border-slate-200/70 bg-slate-50/55 py-16 sm:py-20"
    >
      <DiagramStudioFrame
        eyebrow="02 · ARCHITECTURE"
        title="Kiến Trúc, DFD-0 & Use Case"
        description="Chuẩn hóa từ fbsr-diagrams.drawio · Bấm vào node để chuyển bước."
        tabs={ARCHITECTURE_TABS}
        activeTabId={activeTabId}
        onTabChange={setActiveTabId}
        renderDiagram={renderDiagram}
      />
    </section>
  );
}
