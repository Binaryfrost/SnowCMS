const ERRORS = {
  modify: (prop) => `Property '${String(prop)}' cannot be modified on a ReadOnly Object`,
  delete: (prop) => `Property '${String(prop)}' cannot be deleted on a ReadOnly Object`
};

/**
 * Creates a deep read-only proxy for DTOs.
 *
 * Assumes the source graph does not contain frozen properties
 * holding objects that need to be wrapped, or exotic objects
 * such as Map, Set, Date, or typed arrays.
 * @template {object} T
 * @param {T} obj
 * @returns {import('../external-types.js')._DeepReadonlyObject<T>}
 */
export default function ReadOnlyObject(obj) {
  const cache = new WeakMap();

  function wrap(target) {
    if (target === null || typeof target !== 'object') {
      return target;
    }

    const cached = cache.get(target);
    if (cached) return cached;

    const proxy = new Proxy(target, {
      get(t, prop) {
        // Use the target as the receiver so getters that access private
        // class fields (#field) continue to work through the proxy.
        return wrap(Reflect.get(t, prop, t));
      },

      set(t, prop) {
        throw new Error(ERRORS.modify(prop));
      },

      deleteProperty(t, prop) {
        throw new Error(ERRORS.delete(prop));
      },

      defineProperty(t, prop) {
        throw new Error(ERRORS.modify(prop));
      }
    });

    cache.set(target, proxy);
    return proxy;
  }

  return wrap(obj);
}
