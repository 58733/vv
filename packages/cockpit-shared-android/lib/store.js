/**
 * 模块级 observable（bare getSnapshot/subscribe），按 slots.md:126-130 的 `hooks` 契约：
 * Host 半区持有同一 source 身份，Client 半区订阅，值变化只 republish 不改身份。
 */
export function createStore(initial) {
  let state = initial
  const listeners = new Set()
  return {
    getSnapshot() { return state },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
    set(next) {
      const value = typeof next === 'function' ? next(state) : next
      if (value === state) return
      state = value
      for (const fn of [...listeners]) { try { fn() } catch (e) { console.error('[cockpit] subscriber', e) } }
    },
    patch(partial) { this.set(prev => ({ ...prev, ...partial })) },
  }
}

/** 把 store 包成 slots.md 认可的 hooks 源：renderer 会转成 useXxx(selector)。 */
export function asHookSource(store) {
  return { getSnapshot: store.getSnapshot.bind(store), subscribe: store.subscribe.bind(store) }
}
