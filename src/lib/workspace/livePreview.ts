import { transform } from 'sucrase';
import { normalizeVirtualPath, type VirtualFileMap } from './vfs';

export interface PreviewCompileError {
  file: string;
  message: string;
}

export interface CompiledPreviewResult {
  html: string;
  errors: PreviewCompileError[];
  entryFile: string;
}

function safeJsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function isScriptFile(path: string): boolean {
  return /\.(tsx|ts|jsx|js|mjs|cjs)$/i.test(path);
}

function isCssFile(path: string): boolean {
  return /\.css$/i.test(path);
}

function pickEntryFile(paths: string[]): string {
  const candidates = [
    '/App.tsx',
    '/src/App.tsx',
    '/App.jsx',
    '/src/App.jsx',
    '/App.js',
    '/src/App.js',
    '/index.tsx',
    '/src/index.tsx',
    '/main.tsx',
    '/src/main.tsx',
  ];
  for (const c of candidates) {
    if (paths.includes(c)) return c;
  }
  return paths.find((p) => isScriptFile(p)) || '/App.tsx';
}

export function buildLivePreviewHtml(rawFiles: VirtualFileMap): CompiledPreviewResult {
  const files: VirtualFileMap = {};
  for (const [k, v] of Object.entries(rawFiles)) {
    const norm = normalizeVirtualPath(k);
    if (norm && typeof v === 'string' && !norm.endsWith('.py')) {
      files[norm] = v;
    }
  }

  const allPaths = Object.keys(files).sort();
  const entryFile = pickEntryFile(allPaths);
  const compiledModules: Record<string, string> = {};
  const cssChunks: string[] = [];
  const errors: PreviewCompileError[] = [];

  for (const filePath of allPaths) {
    const source = files[filePath];
    if (isCssFile(filePath)) {
      cssChunks.push(`/* ${filePath} */\n${source}`);
      continue;
    }
    if (!isScriptFile(filePath)) continue;

    try {
      const result = transform(source, {
        transforms: ['typescript', 'jsx', 'imports'],
        jsxRuntime: 'classic',
        filePath,
        production: true,
      });
      compiledModules[filePath] = result.code;
    } catch (err) {
      errors.push({
        file: filePath,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const combinedCss = cssChunks.join('\n\n').replace(/<\/style/gi, '<\\/style');
  const modulesJson = safeJsonForScript(compiledModules);
  const errorsJson = safeJsonForScript(errors);
  const entryJson = safeJsonForScript(entryFile);

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Inixa Live Preview</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    html, body, #root { margin: 0; padding: 0; min-height: 100vh; background: #0B0C10; color: #EAEAEA; font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
    .inixa-err-box { margin: 16px; padding: 16px 18px; border-radius: 12px; background: #1d1216; border: 1px solid rgba(251,113,133,0.35); color: #fecdd3; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.55; white-space: pre-wrap; word-break: break-word; }
    .inixa-err-title { font-family: system-ui, sans-serif; font-weight: 600; font-size: 13px; color: #fb7185; margin-bottom: 6px; }
  </style>
  <style id="inixa-user-css">${combinedCss}</style>
</head>
<body>
  <div id="root"></div>
  <script crossorigin src="https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js"></script>
  <script crossorigin src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js"></script>
  <script>
    (function () {
      var ROOT = document.getElementById('root');
      var MODULES = ${modulesJson};
      var COMPILE_ERRORS = ${errorsJson};
      var ENTRY = ${entryJson};

      function postLog(level, args) {
        try {
          var serialized = [];
          for (var i = 0; i < args.length; i++) {
            var a = args[i];
            if (a instanceof Error) {
              serialized.push(a.stack || a.message || String(a));
            } else if (typeof a === 'object' && a !== null) {
              try { serialized.push(JSON.stringify(a)); } catch (e) { serialized.push(String(a)); }
            } else {
              serialized.push(String(a));
            }
          }
          window.parent.postMessage({ source: 'inixa-preview', type: 'console', level: level, args: serialized }, '*');
        } catch (e) {}
      }

      function showError(title, detail) {
        var box = document.createElement('div');
        box.className = 'inixa-err-box';
        var h = document.createElement('div');
        h.className = 'inixa-err-title';
        h.textContent = title;
        var pre = document.createElement('div');
        pre.textContent = detail;
        box.appendChild(h);
        box.appendChild(pre);
        ROOT.innerHTML = '';
        ROOT.appendChild(box);
        postLog('error', [title + ': ' + detail]);
      }

      ['log', 'info', 'warn', 'error'].forEach(function (lvl) {
        var orig = console[lvl] ? console[lvl].bind(console) : function () {};
        console[lvl] = function () {
          orig.apply(console, arguments);
          postLog(lvl, arguments);
        };
      });

      window.addEventListener('error', function (evt) {
        showError('Runtime Error', evt.message || (evt.error && evt.error.stack) || 'Unknown error');
      });
      window.addEventListener('unhandledrejection', function (evt) {
        var r = evt.reason;
        showError('Unhandled Promise Rejection', (r && r.stack) || String(r));
      });

      if (!window.React || !window.ReactDOM) {
        showError('Preview Runtime Unavailable', 'Could not load React 18 from cdnjs.cloudflare.com. Check network connection or reload preview.');
        return;
      }

      if (COMPILE_ERRORS.length > 0) {
        var summary = COMPILE_ERRORS.map(function (e) { return e.file + '\\n' + e.message; }).join('\\n\\n');
        showError('Compile Error', summary);
        return;
      }

      var cache = {};
      function normalizePath(baseFile, spec) {
        if (!spec.startsWith('.')) return null;
        var baseParts = baseFile.split('/').slice(0, -1).filter(Boolean);
        var specParts = spec.split('/');
        for (var i = 0; i < specParts.length; i++) {
          var part = specParts[i];
          if (!part || part === '.') continue;
          if (part === '..') baseParts.pop();
          else baseParts.push(part);
        }
        return '/' + baseParts.join('/');
      }

      function resolveModuleKey(fromFile, spec) {
        var base = normalizePath(fromFile, spec);
        if (!base) return null;
        var tries = [
          base,
          base + '.tsx',
          base + '.ts',
          base + '.jsx',
          base + '.js',
          base + '/index.tsx',
          base + '/index.ts',
          base + '/index.jsx',
          base + '/index.js'
        ];
        for (var i = 0; i < tries.length; i++) {
          if (Object.prototype.hasOwnProperty.call(MODULES, tries[i])) return tries[i];
        }
        return null;
      }

      // Safe fallback icon proxy for lucide-react imports inside sandbox
      var iconProxy = typeof Proxy !== 'undefined' ? new Proxy({}, {
        get: function (_, name) {
          if (name === '__esModule') return true;
          return function LucideFallback(props) {
            var size = (props && props.size) || 16;
            return window.React.createElement('span', {
              title: String(name),
              style: {
                display: 'inline-block',
                width: size + 'px',
                height: size + 'px',
                borderRadius: '4px',
                border: '1.5px solid currentColor',
                opacity: 0.75,
                verticalAlign: 'middle'
              }
            });
          };
        }
      }) : {};

      function createRequire(fromFile) {
        return function req(spec) {
          if (spec === 'react' || spec === 'react/jsx-runtime' || spec === 'react/jsx-dev-runtime') {
            return Object.assign({ __esModule: true, default: window.React }, window.React);
          }
          if (spec === 'react-dom') return window.ReactDOM;
          if (spec === 'react-dom/client') return { __esModule: true, default: window.ReactDOM, createRoot: window.ReactDOM.createRoot };
          if (spec === 'lucide-react') return iconProxy;
          if (spec.endsWith('.css')) return {};
          var resolved = resolveModuleKey(fromFile, spec);
          if (!resolved) {
            throw new Error('Cannot resolve module "' + spec + '" from ' + fromFile);
          }
          return loadModule(resolved);
        };
      }

      function loadModule(filePath) {
        if (cache[filePath]) return cache[filePath].exports;
        var code = MODULES[filePath];
        if (!code) throw new Error('Module not found: ' + filePath);
        var mod = { exports: {} };
        cache[filePath] = mod;
        var fn = new Function('require', 'module', 'exports', 'React', code);
        fn(createRequire(filePath), mod, mod.exports, window.React);
        return mod.exports;
      }

      try {
        if (!MODULES[ENTRY]) {
          showError('Entry File Not Found', 'Expected a React component file (e.g. /App.tsx) in the workspace.');
          return;
        }
        var entryMod = loadModule(ENTRY);
        var Component = entryMod.default || entryMod.App || Object.values(entryMod).find(function (v) { return typeof v === 'function'; });
        if (!Component) {
          showError('No Component Exported', ENTRY + ' did not export a React component (export default function App() { ... }).');
          return;
        }

        class ErrorBoundary extends window.React.Component {
          constructor(props) { super(props); this.state = { error: null }; }
          static getDerivedStateFromError(error) { return { error: error }; }
          componentDidCatch(error) { postLog('error', [error && error.stack ? error.stack : String(error)]); }
          render() {
            if (this.state.error) {
              return window.React.createElement('div', { className: 'inixa-err-box' },
                window.React.createElement('div', { className: 'inixa-err-title' }, 'Render Error'),
                String(this.state.error.message || this.state.error)
              );
            }
            return this.props.children;
          }
        }

        var root = window.ReactDOM.createRoot(ROOT);
        root.render(window.React.createElement(ErrorBoundary, null, window.React.createElement(Component)));
        window.parent.postMessage({ source: 'inixa-preview', type: 'ready', entry: ENTRY }, '*');
      } catch (err) {
        showError('Execution Error', (err && err.stack) || String(err));
      }
    })();
  </script>
</body>
</html>`;

  return { html, errors, entryFile };
}
