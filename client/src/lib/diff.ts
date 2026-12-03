export type DiffLine =
  | { type: 'same'; text: string; a: number; b: number }
  | { type: 'add'; text: string; b: number }
  | { type: 'del'; text: string; a: number };

const MAX_LINES = 1500;

/**
 * Line-level diff using the longest common subsequence (the same idea as
 * `git diff`): lines in both versions are "same", the rest are additions or
 * deletions. O(n*m) memory is fine for README-sized text.
 */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = before.split('\n').slice(0, MAX_LINES);
  const b = after.split('\n').slice(0, MAX_LINES);
  const n = a.length;
  const m = b.length;

  // lcs[i][j] = length of the LCS of a[i..] and b[j..]
  const lcs: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({ type: 'same', text: a[i], a: i + 1, b: j + 1 });
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      out.push({ type: 'del', text: a[i], a: i + 1 });
      i++;
    } else {
      out.push({ type: 'add', text: b[j], b: j + 1 });
      j++;
    }
  }
  while (i < n) out.push({ type: 'del', text: a[i], a: ++i });
  while (j < m) out.push({ type: 'add', text: b[j], b: ++j });
  return out;
}

export function diffStats(lines: DiffLine[]) {
  return {
    added: lines.filter((l) => l.type === 'add').length,
    removed: lines.filter((l) => l.type === 'del').length,
  };
}
