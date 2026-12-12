export const stages = [
  "En construcción",
  "En acabados",
  "Terminado",
  "Entregado",
  "Sin construir",
  "En planos",
  "Anunciado",
  "Por verificar",
] as const;
export type Stage = (typeof stages)[number];
export type Feed = keyof typeof sources | "local" | "campo";
export interface Model {
  label: string;
  min: number | null;
  max: number | null;
  beds: number | null;
  price: number | null;
  units?: number | null;
}
export interface Project {
  evidence?: import("./evidence").Evidence;
  id: string;
  feed: Feed;
  name: string;
  developer: string;
  zone: string;
  address: string;
  lat: number | null;
  lon: number | null;
  precision: string;
  photo?: string;
  stage: Stage;
  asOf: string | null;
  source: string;
  types: Model[];
  note: string;
  availability?: string;
  registration?: string;
  registrations?: string[];
  commercial?: string;
  projectPrice?: number;
  referenceUrl?: string;
  referencePrice?: number;
  sold?: string;
  otherSource?: string;
  brochure?: string;
  canton?: string;
}
export type Report = {
  id: string;
  observed: string;
  project: string;
  source: string;
  note: string;
  stage?: Stage;
  price?: number;
  available?: number;
  model?: string;
  lat?: number;
  lon?: number;
};
export type Sync = {
  feed: Feed;
  success: string | null;
  attempted: string;
  status: string;
  message: string;
};
export const labels: Record<Feed, string> = {
  registro: "Registro VIS / VIP",
  alpha: "Alpha Builders",
  uribe: "Uribe Schwarzkopf",
  alvarez: "Álvarez Bravo",
  bentho: "Bentho Constructora",
  eks: "EKS Constructora",
  ryp: "Romero & Pazmiño",
  savec: "Savec Constructora",
  baluarte: "Grupo Baluarte",
  brb: "Constructora BRB",
  local: "Otras fichas públicas",
  campo: "Levantamiento propio",
};
export const sources = {
  registro: "https://jdordonez1997.github.io/mapa-miti-miti/",
  alpha: "https://www.alphabuildershq.com/proyectos/",
  uribe: "https://uribeschwarzkopf.com/proyectos-quito/",
  alvarez: "https://alvarezbravo.com.ec/proyectos/",
  bentho: "https://bentho.com.ec/proyectos/",
  eks: "https://eksconstructora.com/",
  ryp: "https://ryp.com.ec/",
  savec: "https://savecconstructora.com/",
  baluarte: "https://grupobaluarte.com.ec/",
  brb: "https://constructorabrb.com.ec/",
};
export const feeds = Object.keys(sources) as (keyof typeof sources)[];
export function isPortfolio(p: Project) {
  return p.feed !== "registro" && Object.hasOwn(sources, p.feed);
}
export function grouped(projects: Project[]) {
  const linked = new Set(projects.flatMap((p) => p.registrations || []));
  return projects.filter((p) => !p.registration || !linked.has(p.registration));
}
export function fold(v: string) {
  return v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
export function dateHere(d = new Date()) {
  return new Date(d.getTime() - 18000000).toISOString().slice(0, 10);
}
export function showDate(s: string | null) {
  return s
    ? new Intl.DateTimeFormat("es-EC", {
        timeZone: "America/Guayaquil",
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date(s.length === 10 ? s + "T12:00:00Z" : s))
    : "Sin fecha publicada";
}
export const usd = (p: number) =>
  "$" + p.toLocaleString("en-US", { maximumFractionDigits: 2 });
export const surface = (m: Model) =>
  m.min
    ? (m.max === null
        ? "Desde " + m.min
        : m.max === m.min
          ? m.min
          : m.min + "–" + m.max) + " m²"
    : "Sin metraje";
export const rangeName = (m: Model) =>
  m.label + (m.beds && m.label !== "Suite" ? " · " + m.beds + " dorm." : "");
export function stageGroup(s: Stage) {
  if (["Entregado", "Terminado"].includes(s)) return "complete";
  if (["En construcción", "En acabados"].includes(s)) return "building";
  if (s === "Por verificar") return "unknown";
  return "plan";
}
export function summarize(p: Project) {
  const prices = p.types.flatMap((t) => (t.price ? [t.price] : []));
  const areas = p.types.flatMap((t) => (t.min ? [t.min, t.max || t.min] : []));
  return {
    price: p.projectPrice ?? (prices.length ? Math.min(...prices) : null),
    area: areas.length ? Math.min(...areas) : null,
    largest: areas.length ? Math.max(...areas) : null,
  };
}
