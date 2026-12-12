import type { Project } from "./lib/catalog";
const url = "https://atlas-quito-inmobiliario.sleek-buddy-0300.chatgpt.site/api/catalog";
async function get(url: string, timeout: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { credentials: "omit", signal: controller.signal });
    if (!response.ok) throw Error("Sin respuesta");
    return await response.json();
  } finally {clearTimeout(timer);}
}
export async function catalog() {
  try {
    const live = await get(url, 7000);
    if (live.canEdit !== false || !live.projects?.length || live.reports?.length) throw Error("Catálogo no disponible");
    return live;
  } catch {
    return {...await get("./inventory.json",15000),offline:true};
  }
}
export async function historyFor(p:Project) {
  try {
    const history = await get(url+"?id="+encodeURIComponent(p.id),7000);
    if (Array.isArray(history) && history.length) return history;
  } catch {}
  return [{date:p.asOf||"2026-12-12",data:p}];
}
