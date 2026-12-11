import india from "@/data/india.json";

export type Row = { date: string; us10y: number | null; in10y: number | null; brent: number | null; usdinr: number | null; dxy: number | null };
export type Macro = { status: "LIVE" | "DEMO"; updated: string; rows: Row[]; india: typeof india };

async function series(id: string, key: string) {
  const url = `https://api.stlouisfed.org/fred/series/observations?series_id=${id}&api_key=${key}&file_type=json&frequency=m&aggregation_method=avg&sort_order=desc&limit=120`;
  try {
    const r = await fetch(url, { next: { revalidate: 3600 } });
    if (!r.ok) return new Map<string, number>();
    const j = await r.json();
    return new Map<string, number>((j.observations ?? []).filter((o: any) => o.value !== ".").map((o: any) => [o.date.slice(0, 7), parseFloat(o.value)]));
  } catch { return new Map<string, number>(); }
}

export async function getMacro(): Promise<Macro> {
  const key = process.env.FRED_API_KEY;
  const updated = new Date().toISOString();
  if (key) {
    const [us, br, fx, dx, inn] = await Promise.all([
      series("DGS10", key), series("DCOILBRENTEU", key), series("DEXINUS", key),
      series("DTWEXBGS", key), series("INDIRLTLT01STM", key), // India 10Y (OECD, monthly)
    ]);
    const months = [...us.keys()].sort().slice(-96);
    if (months.length) {
      const rows = months.map((m) => ({ date: m, us10y: us.get(m) ?? null, in10y: inn.get(m) ?? null, brent: br.get(m) ?? null, usdinr: fx.get(m) ?? null, dxy: dx.get(m) ?? null }));
      return { status: "LIVE", updated, rows, india };
    }
  }
  // DEMO: synthetic, clearly flagged. Replace by adding FRED_API_KEY.
  const rows = Array.from({ length: 72 }, (_, i) => {
    const d = new Date(Date.UTC(2021, i, 1));
    return { date: d.toISOString().slice(0, 7), us10y: 2.2 + 1.6 * Math.sin(i / 14) + i * 0.02, in10y: 6.3 + 0.5 * Math.sin(i / 11) + i * 0.005,
      brent: 80 + 18 * Math.sin(i / 9), usdinr: 74 + i * 0.17 + Math.sin(i / 5), dxy: 112 + 4 * Math.sin(i / 12) };
  });
  return { status: "DEMO", updated, rows, india };
}
