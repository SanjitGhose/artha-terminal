import { readFileSync, writeFileSync } from "node:fs";

const FILE = "src/data/india.json";
const d = JSON.parse(readFileSync(FILE, "utf8"));
const now = new Date();
const iso = now.toISOString().slice(0, 10);
const yearFrac = now.getUTCFullYear() + now.getUTCMonth() / 12;
let applied = 0;

// 1. Read the RBI home page (free and public)
const res = await fetch("https://www.rbi.org.in/home.aspx", {
  headers: { "user-agent": "Mozilla/5.0 (compatible; ArthaTerminal/1.0)", accept: "text/html" },
});
if (!res.ok) throw new Error(`RBI site returned ${res.status}`);
const html = await res.text();
const text = html
  .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
  .replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ")
  .replace(/\s+/g, " ");

const rate = (label) => {
  const m = text.match(new RegExp(label + "\\s*:\\s*(\\d+(?:\\.\\d+)?)\\s*%"));
  return m ? parseFloat(m[1]) : null;
};

// 2. Policy corridor
const repo = rate("Policy Repo Rate");
const sdf = rate("Standing Deposit Facility Rate");
const msf = rate("Marginal Standing Facility Rate");
if (repo && sdf && msf && repo > 2 && repo < 12 &&
    Math.abs(sdf - (repo - 0.25)) < 0.011 && Math.abs(msf - (repo + 0.25)) < 0.011) {
  if (Math.abs(repo - d.repo) > 1) {
    console.log("Repo moved more than 1 point: not applied, please check by hand.");
  } else {
    Object.assign(d, { repo, sdf, msf, asOf: iso, policySource: `RBI home page, Current Rates (checked ${iso})` });
    applied++;
  }
} else console.log("Policy rates not found or failed checks: unchanged.");

// 3. Call rate (RBI shows a range; we store the midpoint)
const cr = text.match(/Call Rates\s*:\s*(\d+\.\d+)\s*%\s*-\s*(\d+\.\d+)\s*%/);
if (cr) {
  d.wacr = { value: +((+cr[1] + +cr[2]) / 2).toFixed(2), verified: true, asOf: iso, source: "midpoint of RBI call-rate range" };
  applied++;
} else console.log("Call rates not found: unchanged.");

// 4. Yield curve from T-bill and G-Sec yields
const pts = [];
for (const m of text.matchAll(/(\d+) day T-bills\s*:\s*(\d+\.\d+)\s*%/g)) pts.push([+m[1] / 365, +m[2]]);
for (const m of text.matchAll(/(\d+\.\d+)\s*%\s*GS\s*(\d{4})\s*:\s*(\d+\.\d+)\s*%/g)) pts.push([+m[2] + 0.5 - yearFrac, +m[3]]);
pts.sort((a, b) => a[0] - b[0]);

const at = (t) => {
  const lo = [...pts].reverse().find((p) => p[0] <= t);
  const hi = pts.find((p) => p[0] >= t);
  if (lo && hi) return lo[0] === hi[0] ? lo[1] : lo[1] + ((hi[1] - lo[1]) * (t - lo[0])) / (hi[0] - lo[0]);
  return (lo || hi)[1];
};
const targets = [["3M", 0.25], ["1Y", 1], ["2Y", 2], ["5Y", 5], ["10Y", 10], ["15Y", 15], ["30Y", 30]];

if (pts.length >= 4 && pts[0][0] <= 0.5 && pts[pts.length - 1][0] >= 8) {
  const nowCurve = Object.fromEntries(targets.map(([k, t]) => [k, +at(t).toFixed(3)]));
  const hist = (d.curveHistory ?? []).filter((h) => h.date !== iso);
  hist.push({ date: iso, curve: nowCurve });
  const age = (h) => (now - new Date(h.date)) / 864e5;
  const old = hist.filter((h) => age(h) >= 120).sort((a, b) => Math.abs(age(a) - 182) - Math.abs(age(b) - 182))[0];
  d.curve = targets.map(([k]) => ({ tenor: k, now: nowCurve[k], ago: old ? old.curve[k] : null }));
  d.curveHistory = hist.slice(-400);
  d.curveVerified = true;
  applied++;
} else console.log("Not enough yield points on the page: curve unchanged.");

// 5. CPI from the manual form (optional)
const cpi = parseFloat(process.env.CPI ?? "");
const cpiMonth = process.env.CPI_MONTH ?? "";
if (!Number.isNaN(cpi)) {
  if (cpi > -3 && cpi < 20 && /^\d{4}-\d{2}$/.test(cpiMonth)) {
    d.cpi = { value: cpi, verified: true, asOf: cpiMonth, source: "entered via GitHub Actions form" };
    applied++;
  } else throw new Error("CPI input invalid: use a number like 5.2 and a month like 2026-11");
}

if (applied === 0) throw new Error("Nothing updated: the RBI page may have changed or blocked us.");
writeFileSync(FILE, JSON.stringify(d, null, 2) + "\n");
console.log(`Updated ${applied} block(s).`);
