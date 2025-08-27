import {
  MindmapData,
  NodeID,
  ViewportState,
  CollapseSnapshot,
  MindmapNode,
  LocalLayout,
  NodeContent,
  NodeStyle,
  OperationRecord,
} from './types';
import { EventBus, SimpleEventBus } from './eventBus';

export * from './types';
export * from './eventBus';

export type Events =
  | { type: 'operation'; op: OperationRecord }
  | { type: 'select'; ids: NodeID[] }
  | { type: 'focus'; id: NodeID | null }
  | { type: 'viewport'; vp: ViewportState }
  | { type: 'zoomIn'; id: NodeID }
  | { type: 'zoomOut'; id: NodeID | null }
  | { type: 'collapseAll'; snapshot: CollapseSnapshot }
  | { type: 'restoreCollapse' }
  | { type: 'leafActivate'; id: NodeID };

export interface FlexOptions {
  container: HTMLElement | string;
  data: MindmapData;
  editable?: boolean;
  allowUndo?: boolean;
  keymap?: Record<string, string>;
  scaleMin?: number;
  scaleMax?: number;
  scaleSensitivity?: number;
  handleWheel?: (ev: WheelEvent) => boolean | void;
  pathGenerators?: {
    main?: (points: { x: number; y: number }[]) => string;
    sub?: (points: { x: number; y: number }[]) => string;
  };
  before?: (op: OperationRecord) => boolean | Promise<boolean>;
  onLeafActivate?: (id: NodeID) => void;
  initialViewport?: ViewportState;
  locale?: string;
  theme?: any;
}

export class FlexMindmap {
  container: HTMLElement;
  data: MindmapData;
  bus: EventBus<Events> = new SimpleEventBus();
  private selection = new Set<NodeID>();
  private focus: NodeID | null = null;
  private viewport: ViewportState;
  private zoomRoot: NodeID;
  private zoomStack: { id: NodeID; vp: ViewportState }[] = [];
  private collapseSnapshot: CollapseSnapshot | null = null;

  /** compute effective layout for a node */
  private resolveLayout(node: MindmapNode, parent?: LocalLayout): LocalLayout {
    const layout = node.localLayout || parent || this.data.defaultLayout || { mode: 'side' };
    return layout;
  }

  getEffectiveLayout(id: NodeID): LocalLayout {
    const walk = (n: MindmapNode, parent?: LocalLayout): LocalLayout | null => {
      if (n.id === id) return this.resolveLayout(n, parent);
      if (!n.children) return null;
      const layout = this.resolveLayout(n, parent);
      for (const c of n.children) {
        const res = walk(c, layout);
        if (res) return res;
      }
      return null;
    };
    const res = walk(this.data.nodeData);
    if (!res) throw new Error('node not found');
    return res;
  }

  constructor(private opts: FlexOptions) {
    this.container =
      typeof opts.container === 'string'
        ? (document.querySelector(opts.container) as HTMLElement)
        : opts.container;
    this.data = opts.data;
    this.viewport = opts.initialViewport || { scale: 1, translate: { x: 0, y: 0 } };
    this.zoomRoot = this.data.nodeData.id;
    this.mount(this.container, this.data);
  }

  mount(el: HTMLElement, data: MindmapData) {
    this.container = el;
    this.data = data;
    this.render();
  }

  destroy() {
    this.container.innerHTML = '';
    this.selection.clear();
    this.focus = null;
  }

  refresh(newData?: MindmapData) {
    if (newData) this.data = newData;
    this.render();
  }

  private render() {
    // naive render: vertical list
    const svgNS = 'http://www.w3.org/2000/svg';
    const root = this.data.nodeData;
    this.container.innerHTML = '';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '100%');
    this.container.appendChild(svg);
    const positions: Record<string, { x: number; y: number }> = {};
    let y = 20;
    const traverse = (node: MindmapNode, depth: number) => {
      positions[node.id] = { x: depth * 180 + 20, y };
      y += 60;
      if (node.expanded !== false && node.children) {
        node.children.forEach((c) => traverse(c, depth + 1));
      }
    };
    const renderNode = (node: MindmapNode) => {
      const pos = positions[node.id];
      const g = document.createElementNS(svgNS, 'g');
      g.setAttribute('transform', `translate(${pos.x},${pos.y})`);
      const rect = document.createElementNS(svgNS, 'rect');
      rect.setAttribute('width', '100');
      rect.setAttribute('height', '30');
      rect.setAttribute('rx', '4');
      rect.setAttribute('ry', '4');
      rect.setAttribute('fill', '#fff');
      rect.setAttribute('stroke', '#333');
      const text = document.createElementNS(svgNS, 'text');
      text.setAttribute('x', '5');
      text.setAttribute('y', '20');
      text.textContent = node.content.topic;
      g.appendChild(rect);
      g.appendChild(text);
      g.setAttribute('data-id', node.id);
      if (this.selection.has(node.id)) {
        rect.setAttribute('stroke', 'blue');
      }
      if (this.focus === node.id) {
        rect.setAttribute('stroke-width', '3');
      }
      svg.appendChild(g);
      if (node.expanded !== false && node.children) {
        node.children.forEach(renderNode);
      }
    };
    traverse(root, 0);
    renderNode(root);
  }

  getData() {
    return this.data;
  }
  setData(next: MindmapData) {
    this.data = next;
    this.bus.fire({ type: 'operation', op: { type: 'setData' } });
    this.render();
  }

  selectNode(id: NodeID, additive = false) {
    if (!additive) this.selection.clear();
    this.selection.add(id);
    this.bus.fire({ type: 'select', ids: Array.from(this.selection) });
    this.render();
  }
  clearSelection() {
    this.selection.clear();
    this.bus.fire({ type: 'select', ids: [] });
    this.render();
  }
  getSelection(): NodeID[] {
    return Array.from(this.selection);
  }
  setFocusNode(id: NodeID | null) {
    this.focus = id;
    this.bus.fire({ type: 'focus', id });
    this.render();
  }
  getFocusNode() {
    return this.focus;
  }

  zoomInToNode(id: NodeID, opts?: { keepViewport?: boolean }) {
    this.zoomStack.push({ id: this.zoomRoot, vp: { ...this.viewport } });
    this.zoomRoot = id;
    if (!opts?.keepViewport) {
      this.viewport = { scale: 1, translate: { x: 0, y: 0 } };
    }
    this.bus.fire({ type: 'zoomIn', id });
    this.render();
  }
  zoomOut() {
    const prev = this.zoomStack.pop();
    this.zoomRoot = prev ? prev.id : this.data.nodeData.id;
    this.viewport = prev ? prev.vp : this.viewport;
    this.bus.fire({ type: 'zoomOut', id: this.zoomRoot });
    this.render();
  }
  canZoomOut() {
    return this.zoomStack.length > 0;
  }
  getZoomStack() {
    return this.zoomStack.map((s) => s.id);
  }

  getViewport(): ViewportState {
    return this.viewport;
  }
  setViewport(vp: Partial<ViewportState>) {
    this.viewport = { ...this.viewport, ...vp, translate: { ...this.viewport.translate, ...vp.translate } };
    this.bus.fire({ type: 'viewport', vp: this.viewport });
  }
  centerOnRoot() {
    this.viewport.translate = { x: 0, y: 0 };
    this.bus.fire({ type: 'viewport', vp: this.viewport });
  }
  centerOnNode(id: NodeID) {
    // naive: no real centering
    this.focus = id;
    this.bus.fire({ type: 'focus', id });
  }
  scaleToFit() {
    this.viewport.scale = 1;
    this.bus.fire({ type: 'viewport', vp: this.viewport });
  }

  private newNodeId(): NodeID {
    return Math.random().toString(36).slice(2, 9);
  }

  private findNode(
    id: NodeID,
    current: MindmapNode = this.data.nodeData,
    parent: MindmapNode | null = null
  ): { node: MindmapNode; parent: MindmapNode | null } | null {
    if (current.id === id) return { node: current, parent };
    if (!current.children) return null;
    for (const child of current.children) {
      const res = this.findNode(id, child, current);
      if (res) return res;
    }
    return null;
  }

  addChild(parentId: NodeID, draft?: Partial<MindmapNode>): NodeID {
    const parent = this.findNode(parentId)?.node;
    if (!parent) throw new Error('parent not found');
    if (!parent.children) parent.children = [];
    const id = draft?.id || this.newNodeId();
    const node: MindmapNode = {
      id,
      content: { topic: 'Node', ...(draft?.content || {}) },
      children: draft?.children || [],
      expanded: true,
    };
    parent.children.push(node);
    this.bus.fire({ type: 'operation', op: { type: 'addChild', parentId, node } });
    this.render();
    return id;
  }

  addSibling(refId: NodeID, draft?: Partial<MindmapNode>): NodeID {
    const res = this.findNode(refId);
    if (!res || !res.parent) throw new Error('parent not found');
    const { parent } = res;
    const id = draft?.id || this.newNodeId();
    const node: MindmapNode = {
      id,
      content: { topic: 'Node', ...(draft?.content || {}) },
      children: draft?.children || [],
      expanded: true,
    };
    parent.children = parent.children || [];
    const index = parent.children.findIndex((c) => c.id === refId);
    parent.children.splice(index + 1, 0, node);
    this.bus.fire({ type: 'operation', op: { type: 'addSibling', refId, node } });
    this.render();
    return id;
  }

  addParent(refId: NodeID, draft?: Partial<MindmapNode>): NodeID {
    const res = this.findNode(refId);
    if (!res || !res.parent) throw new Error('cannot add parent to root');
    const { node, parent } = res;
    const id = draft?.id || this.newNodeId();
    const newParent: MindmapNode = {
      id,
      content: { topic: 'Parent', ...(draft?.content || {}) },
      children: [node],
      expanded: true,
    };
    const index = parent.children!.findIndex((c) => c.id === refId);
    parent.children![index] = newParent;
    this.bus.fire({ type: 'operation', op: { type: 'addParent', refId, node: newParent } });
    this.render();
    return id;
  }

  moveNode(nodeId: NodeID, newParentId: NodeID, index?: number) {
    const res = this.findNode(nodeId);
    const newParent = this.findNode(newParentId)?.node;
    if (!res || !res.parent || !newParent) throw new Error('node or new parent not found');
    const { parent, node } = res;
    const oldIndex = parent.children!.indexOf(node);
    parent.children!.splice(oldIndex, 1);
    newParent.children = newParent.children || [];
    const insertIndex = index ?? newParent.children.length;
    newParent.children.splice(insertIndex, 0, node);
    this.bus.fire({ type: 'operation', op: { type: 'moveNode', nodeId, newParentId, index } });
    this.render();
  }

  removeNodes(ids: NodeID[]) {
    const removeFrom = (parent: MindmapNode) => {
      if (!parent.children) return;
      parent.children = parent.children.filter((c) => {
        if (ids.includes(c.id)) return false;
        removeFrom(c);
        return true;
      });
    };
    removeFrom(this.data.nodeData);
    this.bus.fire({ type: 'operation', op: { type: 'removeNodes', ids } });
    this.render();
  }

  setNodeContent(id: NodeID, patch: Partial<NodeContent>) {
    const node = this.findNode(id)?.node;
    if (!node) throw new Error('node not found');
    node.content = { ...node.content, ...patch };
    this.bus.fire({ type: 'operation', op: { type: 'setNodeContent', id, patch } });
    this.render();
  }

  setNodeStyle(id: NodeID, patch: Partial<NodeStyle>) {
    const node = this.findNode(id)?.node;
    if (!node) throw new Error('node not found');
    node.style = { ...node.style, ...patch };
    this.bus.fire({ type: 'operation', op: { type: 'setNodeStyle', id, patch } });
    this.render();
  }

  setNodeExpanded(id: NodeID, expanded: boolean) {
    const node = this.findNode(id)?.node;
    if (!node) throw new Error('node not found');
    node.expanded = expanded;
    this.bus.fire({ type: 'operation', op: { type: 'setNodeExpanded', id, expanded } });
    this.render();
  }

  setLocalLayout(id: NodeID, layout: LocalLayout | null) {
    const node = this.findNode(id)?.node;
    if (!node) throw new Error('node not found');
    node.localLayout = layout || undefined;
    this.bus.fire({ type: 'operation', op: { type: 'setLocalLayout', id, layout } });
  }

  setDefaultLayout(layout: LocalLayout) {
    this.data.defaultLayout = layout;
    this.bus.fire({ type: 'operation', op: { type: 'setDefaultLayout', layout } });
  }

  collapseAll() {
    const expandedByNode: Record<NodeID, boolean> = {};
    const traverse = (node: MindmapNode) => {
      expandedByNode[node.id] = node.expanded !== false;
      node.expanded = false;
      node.children?.forEach(traverse);
    };
    traverse(this.data.nodeData);
    this.collapseSnapshot = { expandedByNode };
    this.bus.fire({ type: 'collapseAll', snapshot: this.collapseSnapshot });
    this.render();
  }

  restoreCollapse() {
    if (!this.collapseSnapshot) return;
    const traverse = (node: MindmapNode) => {
      node.expanded = this.collapseSnapshot!.expandedByNode[node.id];
      node.children?.forEach(traverse);
    };
    traverse(this.data.nodeData);
    this.collapseSnapshot = null;
    this.bus.fire({ type: 'restoreCollapse' });
    this.render();
  }

  createArrow(link: Omit<ArrowLink, 'id'>): string {
    const id = this.newNodeId();
    this.data.arrows = this.data.arrows || [];
    this.data.arrows.push({ id, ...link });
    this.bus.fire({ type: 'operation', op: { type: 'createArrow', id } });
    return id;
  }

  updateArrow(id: string, patch: Partial<ArrowLink>) {
    const arrow = this.data.arrows?.find((a) => a.id === id);
    if (!arrow) throw new Error('arrow not found');
    Object.assign(arrow, patch);
    this.bus.fire({ type: 'operation', op: { type: 'updateArrow', id, patch } });
  }

  removeArrow(id: string) {
    if (!this.data.arrows) return;
    this.data.arrows = this.data.arrows.filter((a) => a.id !== id);
    this.bus.fire({ type: 'operation', op: { type: 'removeArrow', id } });
  }

  createSummary(s: Omit<SummaryBracket, 'id'>): string {
    const id = this.newNodeId();
    this.data.summaries = this.data.summaries || [];
    this.data.summaries.push({ id, ...s });
    this.bus.fire({ type: 'operation', op: { type: 'createSummary', id } });
    return id;
  }

  updateSummary(id: string, patch: Partial<SummaryBracket>) {
    const s = this.data.summaries?.find((x) => x.id === id);
    if (!s) throw new Error('summary not found');
    Object.assign(s, patch);
    this.bus.fire({ type: 'operation', op: { type: 'updateSummary', id, patch } });
  }

  removeSummary(id: string) {
    if (!this.data.summaries) return;
    this.data.summaries = this.data.summaries.filter((s) => s.id !== id);
    this.bus.fire({ type: 'operation', op: { type: 'removeSummary', id } });
  }

  exportSvg(): Promise<string> {
    return Promise.resolve(this.container.innerHTML);
  }
  exportPng(): Promise<Blob> {
    return Promise.resolve(new Blob());
  }

  changeTheme(theme: any) {
    this.data.theme = theme;
  }
  setLocale(locale: string) {
    // no-op in stub
  }
}
