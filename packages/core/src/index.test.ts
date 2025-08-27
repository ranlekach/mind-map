import { describe, it, expect } from 'vitest';
import { FlexMindmap } from './index';
import { MindmapData, LocalLayout } from './types';

describe('FlexMindmap core', () => {
  const defaultLayout: LocalLayout = { mode: 'side', options: { sideDirection: 'both' } };
  const data: MindmapData = {
    defaultLayout,
    nodeData: {
      id: 'root',
      content: { topic: 'root' },
      children: [
        {
          id: 'a',
          content: { topic: 'A' },
          localLayout: { mode: 'list' },
          children: [{ id: 'a1', content: { topic: 'a1' } }],
        },
        {
          id: 'b',
          content: { topic: 'B' },
        },
      ],
    },
  };
  const container = document.createElement('div');
  const fm = new FlexMindmap({ container, data });

  it('resolves layout per subtree', () => {
    expect(fm.getEffectiveLayout('a').mode).toBe('list');
    expect(fm.getEffectiveLayout('b').mode).toBe('side');
  });

  it('selection and focus emit events', () => {
    let selected: string[] = [];
    let focus: string | null = null;
    fm.bus.addListener('select', (e) => (selected = e.ids));
    fm.bus.addListener('focus', (e) => (focus = e.id));
    fm.selectNode('a');
    fm.setFocusNode('a');
    expect(selected).toEqual(['a']);
    expect(focus).toBe('a');
  });

  it('collapse and restore snapshot', () => {
    fm.setNodeExpanded('a', true);
    fm.collapseAll();
    const nodeA = fm.getData().nodeData.children![0];
    expect(nodeA.expanded).toBe(false);
    fm.restoreCollapse();
    expect(nodeA.expanded).toBe(true);
  });

  it('viewport persists across zoom', () => {
    fm.setViewport({ translate: { x: 10, y: 20 }, scale: 1.2 });
    fm.zoomInToNode('a');
    fm.setViewport({ translate: { x: 5, y: 5 }, scale: 1.1 });
    fm.zoomOut();
    const vp = fm.getViewport();
    expect(vp.translate).toEqual({ x: 10, y: 20 });
    expect(vp.scale).toBe(1.2);
  });
});
