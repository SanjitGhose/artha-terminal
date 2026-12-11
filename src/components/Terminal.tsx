"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Legend } from "recharts";
import type { Macro } from "@/lib/data";
import { hpFilter, taylorRule, ols, diff } from "@/lib/econometrics";
import { GLOSSARY } from "@/lib/glossary";

const AMB = "#ffa028", GRN = "#00d26a", RED = "#ff4040", CYA = "#4dc3ff", GRY = "#777";
const MODS = { GLOB: "Global spillovers", YIELD: "G-Sec curve & LAF corridor", LAB: "Econometric lab", GLOSS: "Glossary & method" } as const;
type Mod = keyof typeof MODS;
const f = (v: number | null | undefined, d = 2) => (v == null || Number.isNaN(v) ? "n/a" : v.toFixed(d));
const axis = { stroke: GRY, tick: { fill: GRY, fontSize: 10 }, tickLine: false } as const;
const tip = { contentStyle: { background: "#000", border: `1px solid ${AMB}`, fontSize: 11, borderRadius: 0 }, labelStyle: { color: AMB } };

function Panel({ title, tag, children, className = "" }: { title: string; tag?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`border border-[#2b2b2b] bg-black ${className}`}>
      <div className="flex items-center justify-between bg-[#161616] px-2 py-1 border-b border-[#2b2b2b]">
        <h2 className="text-amber font-bold tracking-wide">{title}</h2>
        {tag && <span className="text-[10px] text-[#888]">{tag}</span>}
      </div>
      <div className="p-2">{children}</div>
    </section>
  );
}
const Cell = ({ k, v, s, c = "text-white" }: { k: string; v: string; s?: string; c?: string }) => (
  <div className="px-3 py-1.5 border-r border-[#2b2b2b] last:border-r-0 min-w-[110px]">
    <div className="text-[10px] text-[#888]">{k}</div>
    <div className={`text-base font-bold tabular-nums ${c}`}>{v}</div>
    {s && <div className="text-[10px] text-[#666]">{s}</div>}
  </div>
);
const Manual = ({ ok }: { ok: boolean }) => (ok ? null : <span className="ml-1 text-[10px] text-red-400">[MANUAL-UNVERIFIED]</span>);

export default function Terminal({ data }: { data: Macro }) {
  const { rows, india } = data;
  const [mod, setMod] = useState<Mod>("GLOB");
  const [cmd, setCmd] = useState("");
  const [msg, setMsg] = useState("");
  const inp = useRef<HTMLInputElement>(null);
  const [clock, setClock] = useState("");

  useEffect(() => {
    const t = setInterval(() => setClock(new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour12: false }) + " IST"), 1000);
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); inp.current?.focus(); }
      const fk = ["F1", "F2", "F3", "F4"].indexOf(e.key);
      if (fk >= 0) { e.preventDefault(); setMod(Object.keys(MODS)[fk] as Mod); }
    };
    window.addEventListener("keydown", k);
    return () => { clearInterval(t); window.removeEventListener("keydown", k); };
  }, []);

  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const c = cmd.toUpperCase().replace(/<GO>/g, "").trim();
    const alias: Record<string, Mod> = { GLOB: "GLOB", FX: "GLOB", YIELD: "YIELD", LAF: "YIELD", LAB: "LAB", TAYLOR: "LAB", HP: "LAB", OLS: "LAB", GLOSS: "GLOSS", HELP: "GLOSS" };
    if (alias[c]) { setMod(alias[c]); setMsg(""); } else setMsg(`UNKNOWN FUNCTION "${c}". TRY: GLOB YIELD LAB HELP`);
    setCmd("");
  };

  const last = <K extends keyof Macro["rows"][number]>(k: K) => [...rows].reverse().find((r) => r[k] != null)?.[k] as number | undefined;
  const us = last("us10y"), inn = last("in10y"), fx = last("usdinr"), br = last("brent"), dx = last("dxy");
  const spread = us != null && inn != null ? Math.round((inn - us) * 100) : null;
  const csv = () => {
    const h = Object.keys(rows[0]).join(",");
    const b = new Blob([h + "\n" + rows.map((r) => Object.values(r).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `artha_${data.updated.slice(0, 10)}.csv`; a.click();
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="flex flex-wrap items-center gap-3 bg-amber text-black px-3 py-1.5 font-bold">
        <span>ARTHA&lt;GO&gt;</span>
        <form onSubmit={go} className="flex-1 min-w-[220px] max-w-md">
          <label className="sr-only" htmlFor="cmd">Function command</label>
          <input id="cmd" ref={inp} value={cmd} onChange={(e) => setCmd(e.target.value)} autoComplete="off" spellCheck={false}
            placeholder="Type GLOB, YIELD, LAB or HELP then Enter   (Ctrl/Cmd+K)"
            className="w-full bg-black text-amber px-2 py-1 placeholder:text-[#7a5a20] border border-black" />
        </form>
        <span className="font-normal">{MODS[mod]}</span>
        <span className="ml-auto font-normal tabular-nums">{clock}</span>
        <span className={`px-1.5 text-[10px] ${data.status === "LIVE" ? "bg-black text-[#00d26a]" : "bg-black text-red-400"}`}>
          {data.status === "LIVE" ? "FRED LIVE" : "DEMO DATA - ADD FRED_API_KEY"}
        </span>
      </header>
      {msg && <div className="bg-[#2a0000] text-red-300 px-3 py-1">{msg}</div>}
      <nav className="flex border-b border-[#2b2b2b] bg-[#0d0d0d]">
        {(Object.keys(MODS) as Mod[]).map((m, i) => (
          <button key={m} onClick={() => setMod(m)} className={`px-3 py-1.5 border-r border-[#2b2b2b] ${mod === m ? "bg-[#222] text-amber font-bold" : "text-[#999] hover:text-white"}`}>
            F{i + 1} {m}
          </button>
        ))}
        <button onClick={csv} className="ml-auto px-3 text-[#999] hover:text-white" title="Download dataset for Stata, R or Python">EXPORT CSV</button>
      </nav>

      <div className="flex flex-wrap border-b border-[#2b2b2b] bg-[#080808] overflow-x-auto">
        <Cell k="REPO" v={`${f(india.repo)}%`} s={india.stance} c="text-amber" />
        <Cell k="SDF / MSF" v={`${f(india.sdf)} / ${f(india.msf)}`} s="LAF corridor" />
        <Cell k="IN 10Y" v={`${f(inn)}%`} s="FRED/OECD monthly" c="text-[#00d26a]" />
        <Cell k="US 10Y" v={`${f(us)}%`} s="FRED DGS10 (mo. avg)" c="text-[#4dc3ff]" />
        <Cell k="IN-US SPREAD" v={spread == null ? "n/a" : `${spread} bp`} s="carry buffer" c="text-amber" />
        <Cell k="USD/INR" v={f(fx)} s="FRED DEXINUS" c="text-[#ff4040]" />
        <Cell k="BRENT $" v={f(br, 1)} s="FRED DCOILBRENTEU" />
        <Cell k="USD BROAD IDX" v={f(dx, 1)} s="FRED DTWEXBGS" />
      </div>

      <main className="flex-1 p-2 grid gap-2">
        {mod === "GLOB" && <Glob rows={rows} />}
        {mod === "YIELD" && <Yield india={india} />}
        {mod === "LAB" && <Lab rows={rows} india={india} />}
        {mod === "GLOSS" && <Gloss />}
      </main>
      <footer className="px-3 py-1 border-t border-[#2b2b2b] text-[10px] text-[#666]">
       Policy rates as of {india.asOf}: {india.policySource}. Rows tagged MANUAL are placeholders in src/data/india.json. Not investment advice.
      </footer>
    </div>
  );
}

function Glob({ rows }: { rows: Macro["rows"] }) {
  const d = rows.map((r) => ({ ...r, spread: r.us10y != null && r.in10y != null ? +((r.in10y - r.us10y) * 100).toFixed(0) : null }));
  const mk = (title: string, tag: string, lines: [string, string, string][], area?: boolean) => (
    <Panel title={title} tag={tag}>
      <div className="h-56">
        <ResponsiveContainer>
          {area ? (
            <AreaChart data={d}><CartesianGrid stroke="#1c1c1c" /><XAxis dataKey="date" {...axis} minTickGap={40} /><YAxis {...axis} width={40} /><Tooltip {...tip} /><ReferenceLine y={0} stroke={RED} />
              <Area type="monotone" dataKey="spread" name="Spread bp" stroke={AMB} fill={AMB} fillOpacity={0.15} isAnimationActive={false} connectNulls /></AreaChart>
          ) : (
            <LineChart data={d}><CartesianGrid stroke="#1c1c1c" /><XAxis dataKey="date" {...axis} minTickGap={40} /><YAxis {...axis} width={40} domain={["auto", "auto"]} /><Tooltip {...tip} /><Legend wrapperStyle={{ fontSize: 10 }} />
              {lines.map(([k, n, c]) => <Line key={k} dataKey={k} name={n} stroke={c} dot={false} strokeWidth={1.5} isAnimationActive={false} connectNulls />)}</LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </Panel>
  );
  return (
    <>
      <div className="grid gap-2 lg:grid-cols-2">
        {mk("SOVEREIGN YIELDS", "10Y, % p.a.", [["in10y", "India 10Y", GRN], ["us10y", "US 10Y", CYA]])}
        {mk("IN-US 10Y SPREAD", "basis points", [], true)}
        {mk("USD/INR", "rupees per dollar, up = rupee weaker", [["usdinr", "USD/INR", RED]])}
        {mk("BRENT CRUDE", "USD per barrel", [["brent", "Brent", AMB]])}
      </div>
      <Panel title="HOW TO READ THIS SCREEN">
        <p className="max-w-3xl leading-relaxed text-[#bbb]">
          India imports most of its oil, so a Brent spike widens the current account deficit and pressures the rupee. A higher US 10Y yield pulls global capital toward dollar assets.
          The IN-US spread is the cushion that compensates foreign investors for holding rupee bonds; when it narrows toward zero, FPI outflows and rupee weakness become more likely.
        </p>
      </Panel>
    </>
  );
}

function Yield({ india }: { india: Macro["india"] }) {
  const [wacr, setWacr] = useState<number>(india.wacr.value);
  const pos = wacr > india.repo + 0.02 ? ["TIGHT: call rate above repo, banks short of cash", "text-red-400"] : wacr < india.repo - 0.02 ? ["SURPLUS: call rate below repo, banks flush with cash", "text-[#00d26a]"] : ["NEUTRAL: call rate at repo", "text-amber"];
  const slope = india.curve.find((c) => c.tenor === "10Y")!.now - india.curve.find((c) => c.tenor === "3M")!.now;
  return (
    <div className="grid gap-2 lg:grid-cols-2">
      <Panel title="G-SEC CURVE" tag={india.curveVerified ? "FBIL/CCIL" : "ILLUSTRATIVE - UPDATE india.json"}>
        <div className="h-64">
          <ResponsiveContainer>
            <LineChart data={india.curve}><CartesianGrid stroke="#1c1c1c" /><XAxis dataKey="tenor" {...axis} /><YAxis {...axis} width={40} domain={["auto", "auto"]} /><Tooltip {...tip} /><Legend wrapperStyle={{ fontSize: 10 }} />
              <ReferenceLine y={india.repo} stroke={AMB} strokeDasharray="4 3" label={{ value: "REPO", fill: AMB, fontSize: 10, position: "insideTopLeft" }} />
              <Line dataKey="now" name="Now" stroke={AMB} strokeWidth={2} isAnimationActive={false} />
              <Line dataKey="ago" name="6M ago" stroke={GRY} strokeDasharray="4 3" isAnimationActive={false} /></LineChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-1 text-[#bbb]">10Y minus 3M slope: <b className="text-white">{(slope * 100).toFixed(0)} bp</b>. A curve that shifts up and steepens while the policy rate rises is the market pricing more tightening or a larger term premium.</p>
      </Panel>
      <Panel title="LAF CORRIDOR" tag={india.policySource}>
        <table className="w-full tabular-nums">
          <tbody>
            {[["MSF rate / Bank rate (ceiling)", india.msf], ["Policy repo rate", india.repo], ["SDF rate (floor)", india.sdf]].map(([k, v]) => (
              <tr key={k as string} className="border-b border-[#1c1c1c]"><td className="py-1 text-[#999]">{k}</td><td className="text-right text-amber font-bold">{f(v as number)}%</td></tr>
            ))}
          </tbody>
        </table>
        <label className="mt-3 block text-[#999]">WACR (weighted average call rate, enter latest) <Manual ok={india.wacr.verified} />
          <input type="number" step="0.01" value={wacr} onChange={(e) => setWacr(parseFloat(e.target.value))} className="ml-2 w-24 bg-black border border-[#444] text-white px-1" />
        </label>
        <p className={`mt-2 font-bold ${pos[1]}`}>{pos[0]}</p>
        <p className="mt-2 text-[#bbb]">The SDF and MSF rates are set 25 bp either side of the repo rate. The call rate normally trades inside this band, so where it sits tells you how scarce liquidity is without any change in the headline rate.</p>
      </Panel>
    </div>
  );
}

function Lab({ rows, india }: { rows: Macro["rows"]; india: Macro["india"] }) {
  const [rStar, setR] = useState(1.5), [cpi, setCpi] = useState(india.cpi.value), [gap, setGap] = useState(india.outputGap.value), [dep, setDep] = useState(2.5);
  const [lam, setLam] = useState(14400), [ser, setSer] = useState<"usdinr" | "brent" | "in10y" | "us10y">("usdinr"), [useDiff, setUseDiff] = useState(true);

  const implied = taylorRule({ rStar, cpi, target: india.cpiTarget, gap, depreciation: dep });
  const hp = useMemo(() => {
    const clean = rows.filter((r) => r[ser] != null);
    const { trend, cycle } = hpFilter(clean.map((r) => r[ser] as number), lam);
    return clean.map((r, i) => ({ date: r.date, actual: r[ser], trend: +trend[i].toFixed(3), cycle: +cycle[i].toFixed(3) }));
  }, [rows, ser, lam]);
  const reg = useMemo(() => {
    const c = rows.filter((r) => r.in10y != null && r.us10y != null && r.brent != null);
    let y = c.map((r) => r.in10y as number), x1 = c.map((r) => r.us10y as number), x2 = c.map((r) => r.brent as number);
    if (useDiff) { y = diff(y); x1 = diff(x1); x2 = diff(x2); }
    return ols(x1.map((v, i) => [v, x2[i]]), y);
  }, [rows, useDiff]);
  const Sl = ({ l, v, s, min, max, step }: { l: string; v: number; s: (n: number) => void; min: number; max: number; step: number }) => (
    <label className="grid grid-cols-[150px_1fr_48px] items-center gap-2 py-0.5 text-[#bbb]">{l}
      <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => s(parseFloat(e.target.value))} className="accent-[#ffa028]" />
      <span className="text-amber tabular-nums text-right">{v.toFixed(2)}</span></label>
  );
  const diffBp = Math.round((implied - india.repo) * 100);
  return (
    <div className="grid gap-2 lg:grid-cols-2">
      <Panel title="TAYLOR RULE" tag="i = r* + pi + 0.5(pi - 4) + 0.5 gap + 0.1 depr">
        <Sl l="Neutral real rate r*" v={rStar} s={setR} min={0} max={3} step={0.05} />
        <Sl l={`CPI inflation %`} v={cpi} s={setCpi} min={0} max={10} step={0.1} />
        <Sl l="Output gap %" v={gap} s={setGap} min={-4} max={4} step={0.1} />
        <Sl l="INR depreciation y/y %" v={dep} s={setDep} min={-5} max={10} step={0.1} />
        <p className="text-[10px] text-red-400">CPI and output gap start from placeholders in india.json; replace with MOSPI CPI and your own gap estimate.</p>
        <div className="mt-2 flex gap-6 border-t border-[#2b2b2b] pt-2">
          <div><div className="text-[10px] text-[#888]">RULE-IMPLIED REPO</div><div className="text-2xl font-bold text-amber">{implied.toFixed(2)}%</div></div>
          <div><div className="text-[10px] text-[#888]">ACTUAL REPO</div><div className="text-2xl font-bold text-white">{india.repo.toFixed(2)}%</div></div>
          <div><div className="text-[10px] text-[#888]">RULE MINUS ACTUAL</div><div className={`text-2xl font-bold ${diffBp > 0 ? "text-red-400" : "text-[#00d26a]"}`}>{diffBp > 0 ? "+" : ""}{diffBp} bp</div></div>
        </div>
        <p className="mt-1 text-[#bbb]">{diffBp > 25 ? "The rule says policy is looser than the inputs warrant: a hawkish signal." : diffBp < -25 ? "The rule says policy is tighter than the inputs warrant: a dovish signal." : "Policy is close to the rule prescription."}</p>
      </Panel>
      <Panel title="HP FILTER" tag="trend vs cycle">
        <div className="flex gap-3 mb-1 text-[#bbb]">
          <select value={ser} onChange={(e) => setSer(e.target.value as typeof ser)} className="bg-black border border-[#444] px-1">
            <option value="usdinr">USD/INR</option><option value="brent">Brent</option><option value="in10y">India 10Y</option><option value="us10y">US 10Y</option></select>
          <select value={lam} onChange={(e) => setLam(+e.target.value)} className="bg-black border border-[#444] px-1">
            <option value={1600}>lambda 1600 (quarterly)</option><option value={14400}>lambda 14400 (monthly)</option><option value={129600}>lambda 129600 (monthly, Ravn-Uhlig)</option></select>
        </div>
        <div className="h-56">
          <ResponsiveContainer><LineChart data={hp}><CartesianGrid stroke="#1c1c1c" /><XAxis dataKey="date" {...axis} minTickGap={40} /><YAxis {...axis} width={40} domain={["auto", "auto"]} /><Tooltip {...tip} /><Legend wrapperStyle={{ fontSize: 10 }} />
            <Line dataKey="actual" stroke={GRY} dot={false} isAnimationActive={false} /><Line dataKey="trend" stroke={AMB} dot={false} strokeWidth={2} isAnimationActive={false} /></LineChart></ResponsiveContainer>
        </div>
        <p className="text-[10px] text-[#888]">Latest cycle value: {f(hp[hp.length - 1]?.cycle, 3)}. Warning: the filter is two-sided, so the last few points are least reliable (end-point bias).</p>
      </Panel>
      <Panel title="OLS: INDIA 10Y ON US 10Y AND BRENT" tag={useDiff ? "first differences" : "levels"} className="lg:col-span-2">
        <label className="text-[#bbb]"><input type="checkbox" checked={useDiff} onChange={(e) => setUseDiff(e.target.checked)} className="accent-[#ffa028]" /> Use monthly changes (recommended: levels of trending series give spurious fits)</label>
        {reg ? (
          <table className="mt-2 w-full max-w-xl tabular-nums">
            <thead><tr className="text-[#888] text-left"><th>Variable</th><th>Coef</th><th>Std err</th><th>t-stat</th></tr></thead>
            <tbody>{["Intercept", "US 10Y", "Brent"].map((n, i) => (
              <tr key={n} className="border-t border-[#1c1c1c]"><td>{n}</td><td className="text-amber">{reg.beta[i].toFixed(4)}</td><td>{reg.se[i].toFixed(4)}</td><td className={Math.abs(reg.t[i]) > 2 ? "text-[#00d26a]" : "text-[#888]"}>{reg.t[i].toFixed(2)}</td></tr>))}</tbody>
          </table>
        ) : <p className="text-red-400 mt-2">Not enough overlapping observations. Add FRED_API_KEY.</p>}
        {reg && <p className="mt-2 text-[#bbb]">N = {reg.n}, R-squared = {reg.r2.toFixed(3)}, Durbin-Watson = {reg.dw.toFixed(2)} (near 2 is healthy; far below 2 suggests autocorrelated errors). |t| above about 2 is conventionally significant.</p>}
      </Panel>
    </div>
  );
}

function Gloss() {
  return (
    <Panel title="GLOSSARY & METHOD NOTES" tag="every term used in this terminal">
      <dl className="grid gap-x-8 gap-y-2 lg:grid-cols-2">
        {GLOSSARY.map(([t, d]) => (<div key={t}><dt className="text-amber font-bold">{t}</dt><dd className="text-[#bbb] leading-relaxed">{d}</dd></div>))}
      </dl>
    </Panel>
  );
}
