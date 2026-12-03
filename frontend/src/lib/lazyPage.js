import { lazy } from 'react';

/**
 * Like React.lazy, plus `preload()`. Once the page's code has been fetched, the
 * component renders straight away instead of suspending (React shows a lazy page's
 * fallback for at least ~300 ms otherwise), so a prefetched screen slides in with no
 * loader. The trick: after loading, hand React a thenable that resolves synchronously.
 */
export const lazyPage = (factory) => {
  let loaded;
  let loading;
  const preload = () => {
    loading ??= factory().then((module) => {
      loaded = module;
      return module;
    });
    return loading;
  };
  const Component = lazy(() => (loaded ? { then: (resolve) => resolve(loaded) } : preload()));
  Component.preload = preload;
  return Component;
};
