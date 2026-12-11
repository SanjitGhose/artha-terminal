/** HP filter: minimise sum (y-t)^2 + lambda * sum (second difference of t)^2.
 *  Solves (I + lambda K'K) t = y. The matrix is symmetric, positive definite and
 *  pentadiagonal, so Gaussian elimination without pivoting is stable. */
export function hpFilter(y: number[], lambda = 14400) {
  const n = y.length;
  if (n < 5) return { trend: [...y], cycle: y.map(() => 0) };
  const A = Array.from({ length: n }, () => new Array(n).fill(0));
  const d = (i: number) => (i === 0 || i === n - 1 ? 1 : i === 1 || i === n - 2 ? 5 : 6);
  for (let i = 0; i < n; i++) {
    A[i][i] = 1 + lambda * d(i);
    if (i + 1 < n) A[i][i + 1] = A[i + 1][i] = i === 0 || i === n - 2 ? -2 * lambda : -4 * lambda;
    if (i + 2 < n) A[i][i + 2] = A[i + 2][i] = lambda;
  }
  const b = [...y];
  for (let k = 0; k < n - 1; k++)
    for (let i = k + 1; i <= Math.min(k + 2, n - 1); i++) {
      const f = A[i][k] / A[k][k];
      for (let j = k; j <= Math.min(k + 2, n - 1); j++) A[i][j] -= f * A[k][j];
      b[i] -= f * b[k];
    }
  const t = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let j = i + 1; j <= Math.min(i + 2, n - 1); j++) s -= A[i][j] * t[j];
    t[i] = s / A[i][i];
  }
  return { trend: t, cycle: y.map((v, i) => v - t[i]) };
}

/** Open-economy Taylor rule (stylised). Total weight on inflation = 1 + inflationWeight. */
export function taylorRule(p: {
  rStar: number; cpi: number; target: number; gap: number; depreciation: number;
  wInfl?: number; wGap?: number; wFx?: number;
}) {
  const { wInfl = 0.5, wGap = 0.5, wFx = 0.1 } = p;
  return p.rStar + p.cpi + wInfl * (p.cpi - p.target) + wGap * p.gap + wFx * p.depreciation;
}

/** Multiple OLS with intercept. X is rows of regressors (no intercept column). */
export function ols(X: number[][], y: number[]) {
  const n = y.length, k = (X[0]?.length ?? 0) + 1;
  if (n <= k + 1) return null;
  const Z = X.map((r) => [1, ...r]);
  const M = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => Z.reduce((s, r) => s + r[i] * r[j], 0)));
  const v = Array.from({ length: k }, (_, i) => Z.reduce((s, r, t) => s + r[i] * y[t], 0));
  // Gauss-Jordan inverse
  const I = M.map((r, i) => [...r, ...r.map((_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < k; c++) {
    let p = c;
    for (let r = c + 1; r < k; r++) if (Math.abs(I[r][c]) > Math.abs(I[p][c])) p = r;
    [I[c], I[p]] = [I[p], I[c]];
    const pv = I[c][c];
    if (Math.abs(pv) < 1e-12) return null;
    I[c] = I[c].map((x) => x / pv);
    for (let r = 0; r < k; r++) if (r !== c) { const f = I[r][c]; I[r] = I[r].map((x, j) => x - f * I[c][j]); }
  }
  const inv = I.map((r) => r.slice(k));
  const beta = inv.map((r) => r.reduce((s, x, j) => s + x * v[j], 0));
  const e = y.map((yy, t) => yy - Z[t].reduce((s, x, j) => s + x * beta[j], 0));
  const rss = e.reduce((s, x) => s + x * x, 0);
  const my = y.reduce((s, x) => s + x, 0) / n;
  const tss = y.reduce((s, x) => s + (x - my) ** 2, 0);
  const s2 = rss / (n - k);
  const se = inv.map((r, i) => Math.sqrt(Math.max(s2 * r[i], 0)));
  let dw = 0;
  for (let t = 1; t < n; t++) dw += (e[t] - e[t - 1]) ** 2;
  return { n, beta, se, t: beta.map((b, i) => (se[i] ? b / se[i] : 0)), r2: tss ? 1 - rss / tss : 0, dw: rss ? dw / rss : 0 };
}

export const diff = (a: number[]) => a.slice(1).map((v, i) => v - a[i]);
