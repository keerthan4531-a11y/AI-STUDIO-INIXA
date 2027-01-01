export interface PythonRunResult {
  success: boolean;
  stdout: string;
  stderr: string;
  durationMs: number;
}

interface PyodideInstance {
  runPythonAsync: (code: string) => Promise<unknown>;
  setStdout: (options: { batched: (msg: string) => void }) => void;
  setStderr: (options: { batched: (msg: string) => void }) => void;
}

declare global {
  interface Window {
    loadPyodide?: (options?: { indexURL?: string }) => Promise<PyodideInstance>;
  }
}

const PYODIDE_VERSION = '0.27.3';
const PYODIDE_CDN_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

let pyodideInstance: PyodideInstance | null = null;
let loadingPromise: Promise<PyodideInstance> | null = null;

function loadPyodideScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Pyodide can only run in the browser.'));
  }
  if (window.loadPyodide) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-inixa-pyodide]');
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Pyodide runtime.')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = `${PYODIDE_CDN_BASE}pyodide.js`;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.dataset.inixaPyodide = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Could not load Python runtime from CDN.'));
    document.head.appendChild(script);
  });
}

export async function ensurePyodide(onStatus?: (msg: string) => void): Promise<PyodideInstance> {
  if (pyodideInstance) return pyodideInstance;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    onStatus?.('Loading Python (Pyodide WebAssembly)…');
    await loadPyodideScript();
    if (!window.loadPyodide) {
      throw new Error('Pyodide loader not initialized.');
    }
    onStatus?.('Initializing CPython runtime…');
    const instance = await window.loadPyodide({ indexURL: PYODIDE_CDN_BASE });
    pyodideInstance = instance;
    return instance;
  })();

  try {
    return await loadingPromise;
  } catch (err) {
    loadingPromise = null;
    throw err;
  }
}

export async function runPythonCode(
  code: string,
  onStatus?: (msg: string) => void
): Promise<PythonRunResult> {
  const start = Date.now();
  const outLines: string[] = [];
  const errLines: string[] = [];

  try {
    const py = await ensurePyodide(onStatus);
    py.setStdout({ batched: (msg) => outLines.push(msg) });
    py.setStderr({ batched: (msg) => errLines.push(msg) });
    onStatus?.('Executing Python…');
    const result = await py.runPythonAsync(code);
    if (result !== undefined && result !== null) {
      outLines.push(String(result));
    }
    return {
      success: true,
      stdout: outLines.join('\n'),
      stderr: errLines.join('\n'),
      durationMs: Date.now() - start,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    errLines.push(message);
    return {
      success: false,
      stdout: outLines.join('\n'),
      stderr: errLines.join('\n'),
      durationMs: Date.now() - start,
    };
  }
}
