export type ChapterId = "context" | "architecture" | "flows" | "demo" | "team";

export interface ChapterMeta {
  id: ChapterId;
  index: number;
  shortLabel: string;
  title: string;
}

export interface WalkthroughStep {
  id: string;
  title: string;
  summary: string;
  ruleBadge?: string;
  activeNodeIds: string[];
  activeEdgeIds: string[];
  activeLaneId?: string;
}

export interface DiagramTabMeta {
  id: string;
  label: string;
  subtitle: string;
  assetBaseName: string;
  steps: WalkthroughStep[];
}

export interface DiagramCanvasRenderProps {
  canvasTheme: "dark" | "light";
  mode: "interactive" | "blueprint";
  activeStepIndex: number;
  onSelectStep: (index: number) => void;
}
