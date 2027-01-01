import type { VirtualFileMap } from '../workspace/vfs';

export interface DiffLine {
  type: 'context' | 'add' | 'remove';
  content: string;
  oldLine?: number;
  newLine?: number;
}

export interface FileDiffSummary {
  path: string;
  status: 'added' | 'modified' | 'deleted';
  additions: number;
  deletions: number;
  lines: DiffLine[];
  newContent: string | null;
}

function buildLineDiff(oldText: string, newText: string): DiffLine[] {
  const oldLines = oldText.length === 0 ? [] : oldText.split('\n');
  const newLines = newText.length === 0 ? [] : newText.split('\n');

  // Guard very large files against quadratic diff cost
  if (oldLines.length * newLines.length > 160_000) {
    const out: DiffLine[] = [];
    oldLines.slice(0, 80).forEach((content, i) => out.push({ type: 'remove', content, oldLine: i + 1 }));
    newLines.slice(0, 80).forEach((content, i) => out.push({ type: 'add', content, newLine: i + 1 }));
    return out;
  }

  const m = oldLines.length;
  const n = newLines.length;
  const dp: Uint16Array[] = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (oldLines[i] === newLines[j]) {
      result.push({ type: 'context', content: oldLines[i], oldLine: i + 1, newLine: j + 1 });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: 'remove', content: oldLines[i], oldLine: i + 1 });
      i++;
    } else {
      result.push({ type: 'add', content: newLines[j], newLine: j + 1 });
      j++;
    }
  }
  while (i < m) {
    result.push({ type: 'remove', content: oldLines[i], oldLine: i + 1 });
    i++;
  }
  while (j < n) {
    result.push({ type: 'add', content: newLines[j], newLine: j + 1 });
    j++;
  }

  // Keep only changed lines plus 2 lines of surrounding context
  const keep = new Set<number>();
  result.forEach((line, idx) => {
    if (line.type !== 'context') {
      for (let k = Math.max(0, idx - 2); k <= Math.min(result.length - 1, idx + 2); k++) {
        keep.add(k);
      }
    }
  });
  return result.filter((_, idx) => keep.has(idx));
}

export function computeFileDiffs(
  baseline: VirtualFileMap,
  current: VirtualFileMap
): FileDiffSummary[] {
  const allPaths = Array.from(new Set([...Object.keys(baseline), ...Object.keys(current)])).sort();
  const summaries: FileDiffSummary[] = [];

  for (const path of allPaths) {
    const inBase = path in baseline;
    const inCurr = path in current;
    if (inBase && inCurr && baseline[path] === current[path]) continue;

    if (!inBase && inCurr) {
      const lines = current[path]
        .split('\n')
        .map((content, idx): DiffLine => ({ type: 'add', content, newLine: idx + 1 }));
      summaries.push({
        path,
        status: 'added',
        additions: lines.length,
        deletions: 0,
        lines,
        newContent: current[path],
      });
    } else if (inBase && !inCurr) {
      const lines = baseline[path]
        .split('\n')
        .map((content, idx): DiffLine => ({ type: 'remove', content, oldLine: idx + 1 }));
      summaries.push({
        path,
        status: 'deleted',
        additions: 0,
        deletions: lines.length,
        lines,
        newContent: null,
      });
    } else {
      const lines = buildLineDiff(baseline[path], current[path]);
      let additions = 0;
      let deletions = 0;
      for (const l of lines) {
        if (l.type === 'add') additions++;
        if (l.type === 'remove') deletions++;
      }
      summaries.push({
        path,
        status: 'modified',
        additions,
        deletions,
        lines,
        newContent: current[path],
      });
    }
  }

  return summaries;
}
