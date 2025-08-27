export interface EventBus<E> {
  addListener<T extends E extends { type: infer U } ? U : never>(
    type: T,
    fn: (e: Extract<E, { type: T }>) => void
  ): void;
  removeListener<T extends E extends { type: infer U } ? U : never>(
    type: T,
    fn: (e: Extract<E, { type: T }>) => void
  ): void;
  fire(e: E): void;
}

export class SimpleEventBus<E extends { type: string }> implements EventBus<E> {
  private map = new Map<string, Set<(e: any) => void>>();

  addListener<T extends E['type']>(type: T, fn: (e: Extract<E, { type: T }>) => void) {
    if (!this.map.has(type)) this.map.set(type, new Set());
    this.map.get(type)!.add(fn as any);
  }

  removeListener<T extends E['type']>(
    type: T,
    fn: (e: Extract<E, { type: T }>) => void
  ) {
    this.map.get(type)?.delete(fn as any);
  }

  fire(e: E) {
    this.map.get(e.type)?.forEach((fn) => fn(e));
  }
}
