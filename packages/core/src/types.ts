export type NodeID = string;

export type LayoutMode = 'side' | 'top' | 'bottom' | 'list' | 'radial';

export interface LocalLayout {
  mode: LayoutMode;
  options?: {
    sideDirection?: 'both' | 'left' | 'right';
    nodeGap?: number;
    levelGap?: number;
    rootPosition?: 'center' | 'top' | 'bottom';
  };
}

export interface NodeStyle {
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  textColor?: string;
  fillColor?: string;
  strokeColor?: string;
  borderRadius?: number;
  padding?: number;
}

export interface NodeContent {
  topic: string;
  note?: string;
  tags?: string[];
  icons?: string[];
  hyperLink?: string;
  image?: { url: string; width?: number; height?: number; fit?: 'cover' | 'contain' };
  dangerouslySetInnerHTML?: string;
}

export interface MindmapNode {
  id: NodeID;
  content: NodeContent;
  style?: NodeStyle;
  expanded?: boolean;
  localLayout?: LocalLayout;
  children?: MindmapNode[];
}

export interface ArrowLink {
  id: string;
  from: NodeID;
  to: NodeID;
  label?: string;
  bidirectional?: boolean;
  delta1?: { x: number; y: number };
  delta2?: { x: number; y: number };
}

export interface SummaryBracket {
  id: string;
  parent: NodeID;
  start: number;
  end: number;
  text?: string;
}

export interface Theme {
  name: string;
  cssVars: Record<string, string>;
  branchPalette?: string[];
}

export interface MindmapData {
  nodeData: MindmapNode;
  arrows?: ArrowLink[];
  summaries?: SummaryBracket[];
  theme?: Theme;
  defaultLayout?: LocalLayout;
}

export interface ViewportState {
  scale: number;
  translate: { x: number; y: number };
}

export interface CollapseSnapshot {
  expandedByNode: Record<NodeID, boolean>;
}

export interface OperationRecord {
  type: string;
  [key: string]: any;
}
