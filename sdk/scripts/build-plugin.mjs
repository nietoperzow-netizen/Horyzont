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
          createElement,
          useState,
          useEffect,
          useMemo,
          useCallback,
          useRef,
          useContext,
          useReducer,
          useId,
          useSyncExternalStore,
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
          export function jsx(type, props, key) {
            const nextProps = key !== undefined ? Object.assign({}, props, { key }) : props;
            return R.createElement(type, nextProps);
          }
          export const jsxs = jsx;
          export const jsxDEV = jsx;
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
  minify: true,
  sourcemap: false,
  plugins: [horyzontSharedReactPlugin],
});

console.log(`[Horyzont SDK] Built runtime plugin -> ${outfile}`);
