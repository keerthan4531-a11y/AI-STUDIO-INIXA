export type VirtualFileMap = Record<string, string>;

export const VFS_STORAGE_KEY = 'inixa_vfs_workspace';

export const STARTER_REACT_FILES: VirtualFileMap = {
  '/App.tsx': `import React, { useState } from 'react';
import { CounterCard } from './components/CounterCard';

export default function App() {
  const [accent, setAccent] = useState('#6D7CFF');
  const swatches = ['#6D7CFF', '#10B981', '#F59E0B', '#EC4899'];

  return (
    <div style={{
      minHeight: '100vh',
      background: '#0B0C10',
      color: '#EAEAEA',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px',
    }}>
      <div style={{
        width: '100%',
        maxWidth: '460px',
        background: '#14161D',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: '20px',
        padding: '28px',
        boxShadow: '0 24px 60px -24px rgba(0,0,0,0.8)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
          <h1 style={{ fontSize: '20px', fontWeight: 600, margin: 0, letterSpacing: '-0.02em' }}>
            Inixa Live Sandbox
          </h1>
          <div style={{ display: 'flex', gap: '8px' }}>
            {swatches.map((hex) => (
              <button
                key={hex}
                onClick={() => setAccent(hex)}
                aria-label={'Select accent ' + hex}
                style={{
                  width: '18px',
                  height: '18px',
                  borderRadius: '999px',
                  background: hex,
                  border: accent === hex ? '2px solid #EAEAEA' : 'none',
                  cursor: 'pointer',
                }}
              />
            ))}
          </div>
        </div>

        <p style={{ color: '#8E95A5', fontSize: '14px', lineHeight: 1.5, marginTop: 0, marginBottom: '20px' }}>
          Ask the Inixa agent on the left to build, edit, or refactor files — changes stream straight into this live multi-file preview.
        </p>

        <CounterCard accent={accent} />
      </div>
    </div>
  );
}
`,
  '/components/CounterCard.tsx': `import React, { useState } from 'react';

export function CounterCard({ accent }: { accent: string }) {
  const [count, setCount] = useState(0);

  return (
    <div style={{
      background: '#1B1E28',
      borderRadius: '14px',
      padding: '18px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
    }}>
      <div>
        <div style={{ fontSize: '12px', color: '#8E95A5' }}>Interactive state</div>
        <div style={{ fontSize: '28px', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
          {count}
        </div>
      </div>
      <div style={{ display: 'flex', gap: '8px' }}>
        <button
          onClick={() => setCount((c) => c - 1)}
          style={{
            height: '36px',
            padding: '0 14px',
            borderRadius: '10px',
            background: 'rgba(255,255,255,0.07)',
            color: '#EAEAEA',
            border: 'none',
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          −
        </button>
        <button
          onClick={() => setCount((c) => c + 1)}
          style={{
            height: '36px',
            padding: '0 16px',
            borderRadius: '10px',
            background: accent,
            color: '#0B0C10',
            border: 'none',
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          + Add
        </button>
      </div>
    </div>
  );
}
`,
  '/main.py': `# Runs locally in your browser via Pyodide (WebAssembly)
import statistics

scores = [84, 92, 78, 95, 88, 91]
print("Inixa Python Sandbox ready!")
print(f"Count: {len(scores)}")
print(f"Mean:  {statistics.mean(scores):.2f}")
print(f"Max:   {max(scores)}")
`,
};

/**
 * Safely normalize a virtual workspace path and prevent traversal outside root.
 */
export function normalizeVirtualPath(rawPath: string): string | null {
  if (!rawPath || typeof rawPath !== 'string') return null;
  const cleaned = rawPath.trim().replace(/\\/g, '/');
  if (!cleaned) return null;
  // Block null bytes & path traversal
  if (cleaned.includes('\0')) return null;
  const parts = cleaned.split('/').filter(Boolean);
  const safeParts: string[] = [];
  for (const part of parts) {
    if (part === '..' || part === '.') {
      return null;
    }
    safeParts.push(part);
  }
  if (safeParts.length === 0) return null;
  return '/' + safeParts.join('/');
}

export function loadWorkspaceFiles(): VirtualFileMap {
  if (typeof window === 'undefined') return { ...STARTER_REACT_FILES };
  try {
    const raw = window.localStorage.getItem(VFS_STORAGE_KEY);
    if (!raw) return { ...STARTER_REACT_FILES };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Object.keys(parsed).length === 0) {
      return { ...STARTER_REACT_FILES };
    }
    const cleanMap: VirtualFileMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      const normalized = normalizeVirtualPath(k);
      if (normalized && typeof v === 'string') {
        cleanMap[normalized] = v;
      }
    }
    return Object.keys(cleanMap).length > 0 ? cleanMap : { ...STARTER_REACT_FILES };
  } catch {
    return { ...STARTER_REACT_FILES };
  }
}

export function saveWorkspaceFiles(files: VirtualFileMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VFS_STORAGE_KEY, JSON.stringify(files));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function applyPatchToFile(
  source: string,
  search: string,
  replace: string
): { ok: true; content: string } | { ok: false; error: string } {
  if (!search) {
    return { ok: false, error: 'Search snippet cannot be empty.' };
  }
  if (!source.includes(search)) {
    return { ok: false, error: 'Target snippet not found in file.' };
  }
  return { ok: true, content: source.replace(search, replace) };
}

export function getWebSandpackFiles(files: VirtualFileMap): VirtualFileMap {
  const result: VirtualFileMap = {};
  for (const [path, content] of Object.entries(files)) {
    if (!path.endsWith('.py')) {
      result[path] = content;
    }
  }
  if (!result['/App.tsx'] && !result['/App.jsx'] && !result['/App.js']) {
    result['/App.tsx'] = STARTER_REACT_FILES['/App.tsx'];
  }
  return result;
}
