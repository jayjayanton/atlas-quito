import type { Project, Report } from "./catalog";

export type Measure = "sales" | "percent" | "available";
export type Cut = {
  id: string;
  project: string;
  kind: Measure;
  origin: "manual" | "catalog" | "report";
  observed: string;
  source: string;
  phase: string;
  model: string;
  value: number;
  total?: number;
  available?: number;
  note: string;
  prior?: string;
};

export const normalize = (text: string) =>
  text.trim().normalize("NFC").toLocaleLowerCase("es").replace(/\s+/g, " ");
export function keyOf(c: Cut) {
  return JSON.stringify([
    c.project,
    c.kind,
    c.origin,
    ...[c.source, c.phase, c.model].map(normalize),
  ]);
}
export const dayGap = (a: string, b: string) =>
  (Date.parse(b) - Date.parse(a)) / 86400000;
export const pct = (c: Cut) =>
  c.kind === "percent"
    ? c.value
    : c.kind === "sales" && c.total
      ? (100 * c.value) / c.total
      : null;
export function publishedCuts(p: Project, observed: string): Cut[] {
  if (p.feed !== "bentho" || !p.sold) return [];
  const points: Cut[] = [];
  for (const item of p.sold.split(/\s*\/\s*/)) {
    const match = item.trim().match(/^(?:(.+?)\s*·\s*)?(\d+(?:[.,]\d+)?)\s*%$/);
    if (!match) continue;
    const phase = match[1]?.trim() || "",
      value = Number(match[2].replace(",", "."));
    if (!Number.isFinite(value) || value > 100) continue;
    points.push({
      project: p.id,
      observed,
      phase,
      model: "",
      kind: "percent",
      origin: "catalog",
      source: p.developer,
      value,
      id: JSON.stringify(["web", p.id, observed, phase]),
      note: "",
    });
  }
  // A duplicated unlabeled percentage cannot be assigned safely to a tower.
  const frequency = new Map<string, number>();
  for (const { phase } of points) {
    const key = normalize(phase);
    frequency.set(key, (frequency.get(key) ?? 0) + 1);
  }
  return points.filter((p) => frequency.get(normalize(p.phase)) === 1);
}
export function availabilityCuts(reports: Report[]): Cut[] {
  return reports.flatMap((r) =>
    r.available == null
      ? []
      : [
          {
            project: r.project,
            id: r.id,
            observed: r.observed,
            source: r.source,
            value: r.available,
            model: r.model || "",
            phase: "",
            kind: "available",
            origin: "report",
            note: r.note,
          } as Cut,
        ],
  );
}
export function measurementProblem(c: Cut) {
  if (!Number.isFinite(c.value) || c.value < 0)
    return "Revisa el valor ingresado.";
  if (c.total != null && (!Number.isInteger(c.total) || c.total < 1))
    return "El total ofertado debe ser mayor que cero.";
  if (c.kind === "percent")
    return c.value > 100 ? "El porcentaje debe estar entre 0 y 100." : null;
  if (!Number.isInteger(c.value)) return "Las unidades deben ser enteras.";
  if (c.kind === "sales" && !c.total)
    return "Ingresa el total de unidades ofertadas.";
  if (
    c.available != null &&
    (!Number.isInteger(c.available) || c.available < 0)
  )
    return "Revisa las unidades disponibles.";
  if (c.total != null && c.value + (c.available ?? 0) > c.total)
    return "Las unidades declaradas superan el total ofertado.";
  return null;
}
export function analyze(points: Cut[], period = "last") {
  if (!points.length) throw Error("Se requiere al menos una medición.");
  const sorted = [...points].sort((a, b) =>
    a.observed.localeCompare(b.observed),
  );
  const end = sorted[sorted.length - 1];
  const recent =
    period === "last"
      ? sorted.slice(-2)
      : period === "all"
        ? sorted
        : sorted.filter(
            (p) => dayGap(p.observed, end.observed) <= Number(period),
          );
  const start = recent.length > 1 ? recent[0] : null;
  const days = start ? dayGap(start.observed, end.observed) : 0;
  const conflict = recent.some(
    (p, i) => i > 0 && recent[i - 1].observed === p.observed,
  );
  const mismatch = recent.some(
    (p) => keyOf(p) !== keyOf(end) || measurementProblem(p),
  );
  const changed = recent.some((p) => p.total !== end.total);
  const issue = mismatch
    ? "Datos incompatibles"
    : conflict
      ? "Cortes del mismo día"
      : changed
        ? "Cambió la oferta"
        : !start || !(days > 0)
          ? "Falta otro corte"
          : null;
  const delta = start && !issue ? end.value - start.value : null;
  const rate =
    delta != null &&
    end.kind === "sales" &&
    end.origin === "manual" &&
    end.total
      ? (delta * 30) / days
      : null;
  const absorption =
    rate != null && end.total ? (100 * rate) / end.total : null;
  const supply =
    rate != null && rate > 0 && end.available != null
      ? end.available / rate
      : null;
  const pp =
    delta == null
      ? null
      : end.kind === "percent"
        ? delta
        : end.kind === "sales" && end.total
          ? (delta * 100) / end.total
          : null;
  const decline = end.kind !== "available" && delta != null && delta < 0;
  return {
    key: keyOf(end),
    end,
    start,
    points: sorted,
    recent,
    days,
    rate,
    absorption,
    supply,
    delta,
    pp,
    issue,
    decline,
    progress: pct(end),
  };
}
export type Series = ReturnType<typeof analyze> & { p: Project };
export function seriesFor(
  projects: Project[],
  readings: Cut[],
  period = "last",
) {
  const catalog = new Map(projects.map((p) => [p.id, p]));
  const groups = new Map<string, Cut[]>();
  for (const c of readings) {
    if (!catalog.has(c.project)) continue;
    const key = keyOf(c);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(c);
  }
  return [...groups.values()].map((rows) => ({
    ...analyze(rows, period),
    p: catalog.get(rows[0].project)!,
  }));
}
