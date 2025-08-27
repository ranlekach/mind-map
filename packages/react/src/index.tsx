import React, { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import {
  FlexMindmap,
  FlexOptions,
  MindmapData,
} from 'flex-mindmap-core';

export interface FlexMindmapReactProps
  extends Omit<FlexOptions, 'container' | 'data'> {
  data: MindmapData;
}

export const FlexMindmapReact = forwardRef<FlexMindmap, FlexMindmapReactProps>(
  (props, ref) => {
    const divRef = useRef<HTMLDivElement>(null);
    const fmRef = useRef<FlexMindmap | null>(null);

    useEffect(() => {
      if (divRef.current) {
        fmRef.current = new FlexMindmap({ ...props, container: divRef.current, data: props.data });
      }
      return () => {
        fmRef.current?.destroy();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
      fmRef.current?.setData(props.data);
    }, [props.data]);

    useImperativeHandle(ref, () => fmRef.current as FlexMindmap, []);

    return <div ref={divRef} style={{ width: '100%', height: '100%' }} />;
  }
);

export default FlexMindmapReact;
