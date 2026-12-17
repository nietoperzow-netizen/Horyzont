import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const sdkRoot = path.resolve(__dirname, '..');

const entry = process.argv[2] || path.join(sdkRoot, 'src', 'plugin.tsx');
const outfile = process.argv[3] || path.join(sdkRoot, 'dist', 'ext-my-plugin.js');

/**
 * Maps React imports to the host's shared React instance on window.__HORYZONT_SDK__.React
 * so external runtime plugins never bundle a duplicate React copy.
 */
const horyzontSharedReactPlugin = {
  name: 'horyzont-shared-react',
  setup(esbuildPlugin) {
    esbuildPlugin.onResolve({ filter: /^react$/ }, () => ({
      path: 'react',
      namespace: 'horyzont-react-shim',
    }));
    esbuildPlugin.onResolve({ filter: /^react\/jsx-(dev-)?runtime$/ }, () => ({
      path: 'react/jsx-runtime',
      namespace: 'horyzont-react-shim',
    }));

    esbuildPlugin.onLoad({ filter: /^react$/, namespace: 'horyzont-react-shim' }, () => ({
      contents: `
        const R = window.__HORYZONT_SDK__ && window.__HORYZONT_SDK__.React;
        if (!R) throw new Error('[Horyzont Plugin] window.__HORYZONT_SDK__.React is unavailable.');
        export default R;
        export const {
          Fragment,
          Children,
          StrictMode,
          Suspense,
          cloneElement,
          createContext,
          createElement,
          forwardRef,
          isValidElement,
          memo,
          startTransition,
          useState,
          useEffect,
          useLayoutEffect,
          useInsertionEffect,
          useMemo,
          useCallback,
          useRef,
          useContext,
          useReducer,
          useId,
          useImperativeHandle,
          useSyncExternalStore,
          useTransition,
          useDeferredValue,
          useDebugValue,
        } = R;
      `,
      loader: 'js',
    }));

    esbuildPlugin.onLoad(
      { filter: /^react\/jsx-runtime$/, namespace: 'horyzont-react-shim' },
      () => ({
        contents: `
          const R = window.__HORYZONT_SDK__ && window.__HORYZONT_SDK__.React;
          if (!R) throw new Error('[Horyzont Plugin] window.__HORYZONT_SDK__.React is unavailable.');
          export const Fragment = R.Fragment;
          function withOptionalKey(props, key) {
            return key !== undefined ? Object.assign({}, props, { key }) : props;
          }
          export function jsx(type, props, key) {
            return R.createElement(type, withOptionalKey(props, key));
          }
          export function jsxs(type, props, key) {
            const nextProps = withOptionalKey(props, key);
            const children = nextProps.children;
            if (Array.isArray(children)) {
              const rest = Object.assign({}, nextProps);
              delete rest.children;
              return R.createElement(type, rest, ...children);
            }
            return R.createElement(type, nextProps);
          }
          export function jsxDEV(type, props, key, isStaticChildren) {
            return isStaticChildren ? jsxs(type, props, key) : jsx(type, props, key);
          }
        `,
        loader: 'js',
      })
    );
  },
};

await build({
  entryPoints: [entry],
  outfile,
  bundle: true,
  format: 'iife',
  target: ['es2020'],
  jsx: 'automatic',
  minify: process.env.HORYZONT_PLUGIN_MINIFY !== '0',
  sourcemap: false,
  loader: { '.css': 'text' },
  plugins: [horyzontSharedReactPlugin],
});

console.log(`[Horyzont SDK] Built runtime plugin -> ${outfile}`);
