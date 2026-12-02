import { useState, type KeyboardEvent } from "react";
import {
  Bell,
  Cpu,
  CreditCard,
  Database,
  Globe,
  GraduationCap,
  QrCode,
  Server,
  Ticket,
} from "lucide-react";
import { DiagramStudioFrame } from "./DiagramStudioFrame";
import {
  SWIMLANE_FLOWS,
  SWIMLANE_TABS,
  type LaneAccentKey,
  type LaneIconKey,
  type SwimlaneFlowDefinition,
} from "../data/swimlaneData";
import type { DiagramCanvasRenderProps } from "../types/presentation";

interface AccentPalette {
  main: string;
  softFill: string;
  laneTint: string;
  badgeBg: string;
  badgeText: string;
  stepBg: string;
  stepText: string;
}

const DARK_ACCENTS: Record<LaneAccentKey, AccentPalette> = {
  orange: {
    main: "#F37021",
    softFill: "rgba(243, 112, 33, 0.14)",
    laneTint: "rgba(243, 112, 33, 0.08)",
    badgeBg: "rgba(243, 112, 33, 0.22)",
    badgeText: "#FDBA74",
    stepBg: "#F37021",
    stepText: "#FFFFFF",
  },
  cyan: {
    main: "#38BDF8",
    softFill: "rgba(56, 189, 248, 0.14)",
    laneTint: "rgba(56, 189, 248, 0.08)",
    badgeBg: "rgba(56, 189, 248, 0.20)",
    badgeText: "#7DD3FC",
    stepBg: "#0284C7",
    stepText: "#FFFFFF",
  },
  emerald: {
    main: "#22C55E",
    softFill: "rgba(34, 197, 94, 0.14)",
    laneTint: "rgba(34, 197, 94, 0.08)",
    badgeBg: "rgba(34, 197, 94, 0.20)",
    badgeText: "#86EFAC",
    stepBg: "#16A34A",
    stepText: "#FFFFFF",
  },
  amber: {
    main: "#F59E0B",
    softFill: "rgba(245, 158, 11, 0.14)",
    laneTint: "rgba(245, 158, 11, 0.08)",
    badgeBg: "rgba(245, 158, 11, 0.22)",
    badgeText: "#FCD34D",
    stepBg: "#D97706",
    stepText: "#FFFFFF",
  },
  violet: {
    main: "#A78BFA",
    softFill: "rgba(167, 139, 250, 0.14)",
    laneTint: "rgba(167, 139, 250, 0.08)",
    badgeBg: "rgba(167, 139, 250, 0.22)",
    badgeText: "#DDD6FE",
    stepBg: "#7C3AED",
    stepText: "#FFFFFF",
  },
};

const LIGHT_ACCENTS: Record<LaneAccentKey, AccentPalette> = {
  orange: {
    main: "#C2410C",
    softFill: "#FFF7ED",
    laneTint: "#FFF7ED",
    badgeBg: "#FFEDD5",
    badgeText: "#9A3412",
    stepBg: "#C2410C",
    stepText: "#FFFFFF",
  },
  cyan: {
    main: "#0369A1",
    softFill: "#F0F9FF",
    laneTint: "#F0F9FF",
    badgeBg: "#E0F2FE",
    badgeText: "#075985",
    stepBg: "#0369A1",
    stepText: "#FFFFFF",
  },
  emerald: {
    main: "#15803D",
    softFill: "#F0FDF4",
    laneTint: "#F0FDF4",
    badgeBg: "#DCFCE7",
    badgeText: "#166534",
    stepBg: "#15803D",
    stepText: "#FFFFFF",
  },
  amber: {
    main: "#B45309",
    softFill: "#FFFBEB",
    laneTint: "#FFFBEB",
    badgeBg: "#FEF3C7",
    badgeText: "#92400E",
    stepBg: "#B45309",
    stepText: "#FFFFFF",
  },
  violet: {
    main: "#6D28D9",
    softFill: "#F5F3FF",
    laneTint: "#F5F3FF",
    badgeBg: "#EDE9FE",
    badgeText: "#5B21B6",
    stepBg: "#6D28D9",
    stepText: "#FFFFFF",
  },
};

function renderLaneIcon(icon: LaneIconKey, x: number, y: number, color: string) {
  const props = {
    x,
    y,
    width: 14,
    height: 14,
    stroke: color,
    strokeWidth: 2,
    "aria-hidden": true as const,
  };

  switch (icon) {
    case "student":
      return <GraduationCap {...props} />;
    case "webapp":
      return <Globe {...props} />;
    case "api":
      return <Server {...props} />;
    case "external":
      return <CreditCard {...props} />;
    case "db":
      return <Database {...props} />;
    case "ticket":
      return <Ticket {...props} />;
    case "notify":
      return <Bell {...props} />;
    case "coordinator":
      return <QrCode {...props} />;
    case "statemachine":
      return <Cpu {...props} />;
  }
}

function buildConnectorPath(x1: number, y1: number, x2: number, y2: number): string {
  const midY = y1 + 11;
  const dx = x2 - x1;
  if (Math.abs(dx) < 2) {
    return `M ${x1} ${y1} L ${x2} ${y2}`;
  }
  const dir = dx > 0 ? 1 : -1;
  const r = Math.min(7, Math.abs(dx) / 2, 9);
  return [
    `M ${x1} ${y1}`,
    `L ${x1} ${midY - r}`,
    `Q ${x1} ${midY} ${x1 + dir * r} ${midY}`,
    `L ${x2 - dir * r} ${midY}`,
    `Q ${x2} ${midY} ${x2} ${midY + r}`,
    `L ${x2} ${y2}`,
  ].join(" ");
}

interface SwimlaneCanvasProps extends DiagramCanvasRenderProps {
  flow: SwimlaneFlowDefinition;
}

function SwimlaneCanvas({
  flow,
  canvasTheme,
  mode,
  activeStepIndex,
  onSelectStep,
}: SwimlaneCanvasProps) {
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  const isLight = canvasTheme === "light";
  const isOverview = activeStepIndex < 0 || mode === "blueprint";
  const accents = isLight ? LIGHT_ACCENTS : DARK_ACCENTS;
  const laneCount = flow.lanes.length;

  // Deterministic, collision-free SVG geometry inside viewBox 1160 x 640
  const laneGap = laneCount === 5 ? 12 : 14;
  const laneWidth = laneCount === 5 ? 214 : 268;
  const startX = laneCount === 5 ? 21 : 23;
  const cardInsetX = laneCount === 5 ? 8 : 10;
  const cardWidth = laneWidth - cardInsetX * 2;
  const cardHeight = 66;

  const headerY = 12;
  const headerH = 54;
  const bodyY = headerY + headerH;
  const bodyH = 532;
  const firstRowY = 78;
  const rowPitch = 88;

  const laneIndexById = new Map(flow.lanes.map((lane, idx) => [lane.id, idx]));

  const getLaneX = (laneIdx: number) => startX + laneIdx * (laneWidth + laneGap);
  const getLaneCenterX = (laneIdx: number) => getLaneX(laneIdx) + laneWidth / 2;
  const getRowY = (stepIdx: number) => firstRowY + stepIdx * rowPitch;

  const activeNode = !isOverview ? flow.nodes[activeStepIndex] : null;
  const activeLaneId = activeNode?.laneId ?? null;

  const canvasBg = isLight ? "#F8FAFC" : "#0B1120";
  const dotColor = isLight ? "rgba(15, 23, 42, 0.08)" : "rgba(148, 163, 184, 0.11)";
  const laneEvenFill = isLight ? "#FFFFFF" : "rgba(15, 23, 42, 0.72)";
  const laneOddFill = isLight ? "#F1F5F9" : "rgba(30, 41, 59, 0.42)";
  const laneBorderDefault = isLight ? "#CBD5E1" : "rgba(148, 163, 184, 0.18)";
  const headerBgDefault = isLight ? "#FFFFFF" : "#111C33";
  const headerTitleColor = isLight ? "#0F172A" : "#F8FAFC";
  const headerSubColor = isLight ? "#475569" : "#94A3B8";
  const cardFillInactive = isLight ? "#FFFFFF" : "#0F172A";
  const cardFillVisited = isLight ? "#FFFFFF" : "#13203A";
  const cardFillActive = isLight ? "#FFFFFF" : "#172748";
  const cardStrokeInactive = isLight ? "#CBD5E1" : "rgba(148, 163, 184, 0.24)";
  const cardTitleInactive = isLight ? "#1E293B" : "#E2E8F0";
  const cardTitleActive = isLight ? "#0F172A" : "#FFFFFF";
  const cardSubInactive = isLight ? "#475569" : "#94A3B8";
  const cardSubActive = isLight ? "#334155" : "#CBD5E1";
  const mutedArrowColor = isLight ? "#94A3B8" : "#334155";
  const edgePillBg = isLight ? "#FFFFFF" : "#0F172A";
  const edgePillActiveBg = isLight ? "#FFFFFF" : "#1E293B";
  const edgePillText = isLight ? "#334155" : "#94A3B8";
  const edgePillActiveText = isLight ? "#0F172A" : "#F8FAFC";
  const legendText = isLight ? "#475569" : "#94A3B8";
  const legendBg = isLight ? "#FFFFFF" : "rgba(15, 23, 42, 0.78)";
  const legendBorder = isLight ? "#CBD5E1" : "rgba(148, 163, 184, 0.18)";

  const idPrefix = `${flow.id}-${canvasTheme}`;

  const handleCardKeyDown = (event: KeyboardEvent<SVGGElement>, idx: number) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelectStep(idx);
    }
  };

  return (
    <svg
      viewBox="0 0 1160 640"
      className="block h-auto w-full select-none"
      role="img"
      aria-label={`Sơ đồ Swimlane: ${flow.label}`}
      style={{ fontFamily: "'Inter', 'Plus Jakarta Sans', system-ui, sans-serif" }}
    >
      <defs>
        <pattern
          id={`${idPrefix}-grid`}
          width="24"
          height="24"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="2" cy="2" r="1" fill={dotColor} />
        </pattern>

        <filter
          id={`${idPrefix}-active-shadow`}
          x="-12%"
          y="-16%"
          width="124%"
          height="136%"
        >
          <feDropShadow
            dx="0"
            dy="4"
            stdDeviation={isLight ? "5" : "7"}
            floodColor={isLight ? "#0F172A" : "#F37021"}
            floodOpacity={isLight ? "0.14" : "0.26"}
          />
        </filter>

        {(Object.keys(accents) as LaneAccentKey[]).map((key) => (
          <marker
            key={key}
            id={`${idPrefix}-arrow-${key}`}
            viewBox="0 0 10 10"
            refX="7.5"
            refY="5"
            markerWidth="9"
            markerHeight="9"
            markerUnits="userSpaceOnUse"
            orient="auto"
          >
            <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill={accents[key].main} />
          </marker>
        ))}

        <marker
          id={`${idPrefix}-arrow-muted`}
          viewBox="0 0 10 10"
          refX="7.5"
          refY="5"
          markerWidth="8.5"
          markerHeight="8.5"
          markerUnits="userSpaceOnUse"
          orient="auto"
        >
          <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill={mutedArrowColor} />
        </marker>
      </defs>

      <style>{`
        @keyframes swimlaneDashFlow {
          to { stroke-dashoffset: -28; }
        }
        @keyframes swimlanePulseRing {
          0%, 100% { opacity: 0.72; transform: scale(1); }
          50% { opacity: 0.16; transform: scale(1.8); }
        }
        .swim-dash-active {
          animation: swimlaneDashFlow 1.05s linear infinite;
        }
        .swim-pulse-ring {
          transform-box: fill-box;
          transform-origin: center;
          animation: swimlanePulseRing 1.8s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .swim-dash-active,
          .swim-pulse-ring {
            animation: none !important;
          }
          .swim-motion-packet {
            display: none !important;
          }
        }
      `}</style>

      {/* Canvas Backdrop */}
      <rect x="0" y="0" width="1160" height="640" rx="14" fill={canvasBg} />
      <rect
        x="0"
        y="0"
        width="1160"
        height="640"
        rx="14"
        fill={`url(#${idPrefix}-grid)`}
      />

      {/* Vertical Swimlane Columns & Headers */}
      {flow.lanes.map((lane, laneIdx) => {
        const laneX = getLaneX(laneIdx);
        const palette = accents[lane.accent];
        const isActiveLane = !isOverview && activeLaneId === lane.id;

        const bodyFill = isActiveLane
          ? palette.laneTint
          : laneIdx % 2 === 0
            ? laneEvenFill
            : laneOddFill;

        const headerFill = isActiveLane
          ? isLight
            ? palette.softFill
            : "#162442"
          : headerBgDefault;

        const laneStroke = isActiveLane ? palette.main : laneBorderDefault;

        return (
          <g key={lane.id}>
            {/* Full Lane Container */}
            <rect
              x={laneX}
              y={headerY}
              width={laneWidth}
              height={headerH + bodyH}
              rx="12"
              fill={bodyFill}
              stroke={laneStroke}
              strokeWidth={isActiveLane ? 1.6 : 1}
              style={{ transition: "fill 220ms ease, stroke 220ms ease" }}
            />

            {/* Header Background */}
            <path
              d={`M ${laneX + 12} ${headerY} H ${laneX + laneWidth - 12} Q ${laneX + laneWidth} ${headerY} ${laneX + laneWidth} ${headerY + 12} V ${bodyY} H ${laneX} V ${headerY + 12} Q ${laneX} ${headerY} ${laneX + 12} ${headerY} Z`}
              fill={headerFill}
            />

            {/* Top Accent Bar */}
            <rect
              x={laneX + 12}
              y={headerY}
              width={laneWidth - 24}
              height="3.5"
              rx="2"
              fill={palette.main}
              opacity={isActiveLane || isOverview ? 1 : 0.65}
            />

            {/* Header Divider */}
            <line
              x1={laneX}
              y1={bodyY}
              x2={laneX + laneWidth}
              y2={bodyY}
              stroke={isActiveLane ? palette.main : laneBorderDefault}
              strokeOpacity={isActiveLane ? 0.5 : 0.85}
              strokeWidth="1"
            />

            {/* Subtle Vertical Center Guide Line */}
            <line
              x1={laneX + laneWidth / 2}
              y1={bodyY + 8}
              x2={laneX + laneWidth / 2}
              y2={bodyY + bodyH - 8}
              stroke={isActiveLane ? palette.main : laneBorderDefault}
              strokeOpacity={isActiveLane ? 0.25 : 0.35}
              strokeWidth="1"
              strokeDasharray="3 5"
            />

            {/* Header Icon Badge */}
            <rect
              x={laneX + 11}
              y={headerY + 15}
              width="26"
              height="26"
              rx="7"
              fill={palette.softFill}
              stroke={palette.main}
              strokeOpacity={isActiveLane ? 0.6 : 0.25}
              strokeWidth="1"
            />
            {renderLaneIcon(lane.icon, laneX + 17, headerY + 21, palette.main)}

            {/* Lane Title & Subtitle */}
            <text
              x={laneX + 44}
              y={headerY + 27}
              fill={headerTitleColor}
              fontSize={laneCount === 5 ? "11.8" : "12.4"}
              fontWeight="700"
              style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}
            >
              {lane.title}
            </text>
            <text
              x={laneX + 44}
              y={headerY + 42}
              fill={isActiveLane ? palette.main : headerSubColor}
              fontSize="10"
              fontWeight="500"
            >
              {lane.subtitle}
            </text>
          </g>
        );
      })}

      {/* Cross-Lane Transition Arrows (Rendered Behind Cards, Above Lanes) */}
      {flow.nodes.map((node, idx) => {
        if (idx === 0) return null;
        const prevNode = flow.nodes[idx - 1];
        const fromLaneIdx = laneIndexById.get(prevNode.laneId) ?? 0;
        const toLaneIdx = laneIndexById.get(node.laneId) ?? 0;
        const targetLane = flow.lanes[toLaneIdx];
        const accentKey = node.accent ?? targetLane.accent;
        const palette = accents[accentKey];

        const x1 = getLaneCenterX(fromLaneIdx);
        const y1 = getRowY(idx - 1) + cardHeight;
        const x2 = getLaneCenterX(toLaneIdx);
        const y2 = getRowY(idx) - 3;
        const midY = y1 + 11;

        const pathD = buildConnectorPath(x1, y1, x2, y2);
        const isActiveEdge = !isOverview && idx === activeStepIndex;
        const isVisitedEdge = !isOverview && idx < activeStepIndex;

        const strokeColor =
          isActiveEdge || isVisitedEdge || isOverview
            ? palette.main
            : mutedArrowColor;
        const markerEnd =
          isActiveEdge || isVisitedEdge || isOverview
            ? `url(#${idPrefix}-arrow-${accentKey})`
            : `url(#${idPrefix}-arrow-muted)`;

        const edgeOpacity = isOverview
          ? 0.92
          : isActiveEdge
            ? 1
            : isVisitedEdge
              ? 0.72
              : 0.42;

        const label = node.incomingEdgeLabel;
        const pillWidth = label
          ? Math.min(144, Math.max(76, label.length * 6.3 + 20))
          : 0;
        const labelX = (x1 + x2) / 2;

        return (
          <g key={`edge-${prevNode.id}-${node.id}`}>
            {/* Base Connector Path */}
            <path
              d={pathD}
              fill="none"
              stroke={strokeColor}
              strokeWidth={isActiveEdge ? 2.4 : isOverview ? 1.8 : 1.6}
              strokeOpacity={edgeOpacity}
              strokeLinecap="round"
              strokeLinejoin="round"
              markerEnd={markerEnd}
              style={{ transition: "stroke-opacity 220ms ease" }}
            />

            {/* Animated Dash Overlay + Traveling Packet on Active Transition */}
            {isActiveEdge && (
              <>
                <path
                  d={pathD}
                  fill="none"
                  stroke={isLight ? "#FFFFFF" : "#FFFFFF"}
                  strokeOpacity={isLight ? 0.55 : 0.7}
                  strokeWidth="1.4"
                  strokeDasharray="6 8"
                  strokeLinecap="round"
                  className="swim-dash-active"
                />
                <circle
                  r="4"
                  fill={palette.main}
                  stroke={isLight ? "#FFFFFF" : "#0B1120"}
                  strokeWidth="1.5"
                  className="swim-motion-packet"
                >
                  <animateMotion dur="1.35s" repeatCount="indefinite" path={pathD} />
                </circle>
              </>
            )}

            {/* Centered Channel Edge Label Pill */}
            {label && (
              <g opacity={isOverview || isActiveEdge ? 1 : isVisitedEdge ? 0.85 : 0.65}>
                <rect
                  x={labelX - pillWidth / 2}
                  y={midY - 9}
                  width={pillWidth}
                  height="18"
                  rx="9"
                  fill={isActiveEdge ? edgePillActiveBg : edgePillBg}
                  stroke={isActiveEdge || isOverview ? palette.main : laneBorderDefault}
                  strokeWidth={isActiveEdge ? 1.3 : 1}
                />
                <text
                  x={labelX}
                  y={midY + 3.4}
                  textAnchor="middle"
                  fill={isActiveEdge ? edgePillActiveText : edgePillText}
                  fontSize="9.4"
                  fontWeight={isActiveEdge ? "700" : "600"}
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  {label}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* Step Cards (01..06) */}
      {flow.nodes.map((node, idx) => {
        const laneIdx = laneIndexById.get(node.laneId) ?? 0;
        const lane = flow.lanes[laneIdx];
        const accentKey = node.accent ?? lane.accent;
        const palette = accents[accentKey];

        const cardX = getLaneX(laneIdx) + cardInsetX;
        const cardY = getRowY(idx);

        const isActive = !isOverview && idx === activeStepIndex;
        const isVisited = !isOverview && idx < activeStepIndex;
        const isFocused = focusedIndex === idx;

        const cardOpacity = isOverview
          ? 1
          : isActive
            ? 1
            : isVisited
              ? 0.9
              : isLight
                ? 0.66
                : 0.56;

        const cardFill = isActive
          ? cardFillActive
          : isVisited || isOverview
            ? cardFillVisited
            : cardFillInactive;

        const cardStroke = isActive
          ? palette.main
          : isVisited || isOverview
            ? palette.main
            : cardStrokeInactive;

        const cardStrokeOpacity = isActive ? 1 : isOverview ? 0.65 : isVisited ? 0.52 : 1;

        const badgeWidth = Math.min(
          cardWidth - 52,
          Math.max(46, node.badge.length * 5.6 + 12)
        );
        const badgeX = cardX + cardWidth - 9 - badgeWidth;

        return (
          <g
            key={node.id}
            role="button"
            tabIndex={0}
            data-interactive="true"
            aria-label={`Bước ${node.stepNumber}: ${node.walkthroughTitle}`}
            aria-pressed={isActive}
            onClick={() => onSelectStep(idx)}
            onKeyDown={(e) => handleCardKeyDown(e, idx)}
            onFocus={() => setFocusedIndex(idx)}
            onBlur={() => setFocusedIndex((prev) => (prev === idx ? null : prev))}
            className="cursor-pointer outline-none"
            opacity={cardOpacity}
            filter={isActive ? `url(#${idPrefix}-active-shadow)` : undefined}
            style={{ transition: "opacity 220ms ease" }}
          >
            {/* Keyboard Focus Ring */}
            {isFocused && (
              <rect
                x={cardX - 3}
                y={cardY - 3}
                width={cardWidth + 6}
                height={cardHeight + 6}
                rx="12"
                fill="none"
                stroke="#F37021"
                strokeWidth="2"
              />
            )}

            {/* Main Card Surface */}
            <rect
              x={cardX}
              y={cardY}
              width={cardWidth}
              height={cardHeight}
              rx="10"
              fill={cardFill}
              stroke={cardStroke}
              strokeOpacity={cardStrokeOpacity}
              strokeWidth={isActive ? 2.2 : 1.15}
            />

            {/* Left Vertical Accent Indicator on Active / Overview Card */}
            {(isActive || isOverview) && (
              <rect
                x={cardX}
                y={cardY + 10}
                width="3.5"
                height={cardHeight - 20}
                rx="1.8"
                fill={palette.main}
              />
            )}

            {/* Step Number Pill (01..06) */}
            <rect
              x={cardX + 9}
              y={cardY + 7}
              width="24"
              height="16"
              rx="4.5"
              fill={isActive || isOverview ? palette.stepBg : palette.badgeBg}
            />
            <text
              x={cardX + 21}
              y={cardY + 18.2}
              textAnchor="middle"
              fill={isActive || isOverview ? palette.stepText : palette.badgeText}
              fontSize="9.5"
              fontWeight="700"
              style={{ fontFamily: "'JetBrains Mono', monospace" }}
            >
              {node.stepNumber}
            </text>

            {/* Active Pulsing Live Indicator */}
            {isActive && (
              <g>
                <circle
                  cx={cardX + 41}
                  cy={cardY + 15}
                  r="4.2"
                  fill={palette.main}
                  className="swim-pulse-ring"
                />
                <circle cx={cardX + 41} cy={cardY + 15} r="2.8" fill={palette.main} />
              </g>
            )}

            {/* Compact Rule / State Badge (Top Right) */}
            <rect
              x={badgeX}
              y={cardY + 7}
              width={badgeWidth}
              height="16"
              rx="4.5"
              fill={palette.badgeBg}
            />
            <text
              x={badgeX + badgeWidth / 2}
              y={cardY + 18}
              textAnchor="middle"
              fill={palette.badgeText}
              fontSize="8.6"
              fontWeight="700"
              style={{ fontFamily: "'JetBrains Mono', monospace" }}
            >
              {node.badge}
            </text>

            {/* Step Title */}
            <text
              x={cardX + 10}
              y={cardY + 35.5}
              fill={isActive || isOverview ? cardTitleActive : cardTitleInactive}
              fontSize={laneCount === 5 ? "11.1" : "11.8"}
              fontWeight="700"
              style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}
            >
              {node.title}
            </text>

            {/* Wrapped Two-Line Description via <tspan> */}
            <text
              x={cardX + 10}
              y={cardY + 48.5}
              fill={isActive || isOverview ? cardSubActive : cardSubInactive}
              fontSize={laneCount === 5 ? "9.5" : "10.1"}
              fontWeight="500"
            >
              <tspan x={cardX + 10} dy="0">
                {node.lines[0]}
              </tspan>
              <tspan x={cardX + 10} dy="12.2">
                {node.lines[1]}
              </tspan>
            </text>
          </g>
        );
      })}

      {/* Bottom Legend & Interactive Hint Strip */}
      <g>
        <rect
          x={startX}
          y="607"
          width={1160 - startX * 2}
          height="24"
          rx="8"
          fill={legendBg}
          stroke={legendBorder}
          strokeWidth="1"
        />

        {/* Legend Swatch 1: Active */}
        <circle cx={startX + 16} cy="619" r="3.8" fill={accents.orange.main} />
        <text x={startX + 26} y="622.5" fill={legendText} fontSize="10" fontWeight="600">
          Bước đang chọn
        </text>

        {/* Legend Swatch 2: Visited */}
        <circle cx={startX + 126} cy="619" r="3.8" fill={accents.cyan.main} opacity="0.8" />
        <text x={startX + 136} y="622.5" fill={legendText} fontSize="10" fontWeight="500">
          Luồng đã đi qua
        </text>

        {/* Legend Swatch 3: Interactive Hint */}
        <circle cx={startX + 238} cy="619" r="3.8" fill={accents.emerald.main} />
        <text x={startX + 248} y="622.5" fill={legendText} fontSize="10" fontWeight="500">
          Nhấn trực tiếp vào bất kỳ thẻ bước (01–06) để chuyển bước thuyết trình
        </text>

        {/* Right Mode Readout */}
        <text
          x={1160 - startX - 14}
          y="622.5"
          textAnchor="end"
          fill={isOverview ? accents.cyan.main : accents.orange.main}
          fontSize="10"
          fontWeight="700"
          style={{ fontFamily: "'JetBrains Mono', monospace" }}
        >
          {isOverview
            ? "BLUEPRINT OVERVIEW · 6 STEPS"
            : `ACTIVE STEP 0${activeStepIndex + 1} / 0${flow.nodes.length}`}
        </text>
      </g>
    </svg>
  );
}

export function SwimlaneSection() {
  const [activeTabId, setActiveTabId] = useState<string>(SWIMLANE_FLOWS[0].id);

  const activeFlow =
    SWIMLANE_FLOWS.find((flow) => flow.id === activeTabId) ?? SWIMLANE_FLOWS[0];

  return (
    <section
      id="flows"
      aria-label="03 · Luồng Nghiệp Vụ Chính (Swimlanes)"
      className="relative scroll-mt-16 border-t border-slate-100 bg-white py-16 sm:py-22"
    >
      <DiagramStudioFrame
        eyebrow="03 · SWIMLANES"
        title="4 Luồng Nghiệp Vụ Cốt Lõi"
        description="Chọn luồng và bấm Next để đi từng bước trước khi demo thật."
        tabs={SWIMLANE_TABS}
        activeTabId={activeTabId}
        onTabChange={setActiveTabId}
        renderDiagram={(renderProps) => (
          <SwimlaneCanvas flow={activeFlow} {...renderProps} />
        )}
      />
    </section>
  );
}
