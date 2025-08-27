import React, { useRef } from 'react';
import { FlexMindmapReact } from 'flex-mindmap-react';
import { FlexMindmap, LocalLayout, MindmapData } from 'flex-mindmap-core';

const defaultLayout: LocalLayout = {
  mode: 'side',
  options: { sideDirection: 'both' },
};

const data: MindmapData = {
  defaultLayout,
  nodeData: {
    id: 'root',
    content: { topic: 'Project' },
    children: [
      {
        id: 'ideas',
        content: { topic: 'Ideas' },
        localLayout: { mode: 'list', options: { rootPosition: 'top' } },
        children: [
          { id: 'a', content: { topic: 'A' } },
          { id: 'b', content: { topic: 'B' } },
        ],
      },
      {
        id: 'plan',
        content: { topic: 'Plan' },
        localLayout: { mode: 'top', options: { rootPosition: 'top' } },
        children: [{ id: 'milestone', content: { topic: 'Milestone 1' } }],
      },
    ],
  },
};

export default function App() {
  const ref = useRef<FlexMindmap>(null);
  return (
    <div style={{ width: '100%', height: '100vh' }}>
      <FlexMindmapReact ref={ref} data={data} editable onLeafActivate={(id) => alert('Leaf action: ' + id)} />
      <button onClick={() => ref.current?.collapseAll()}>Collapse All</button>
      <button onClick={() => ref.current?.restoreCollapse()}>Restore</button>
      <button onClick={() => ref.current?.zoomInToNode('ideas')}>Zoom In to Ideas</button>
      <button onClick={() => ref.current?.zoomOut()}>Zoom Out</button>
    </div>
  );
}
