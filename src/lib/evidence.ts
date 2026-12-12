import type { Project } from "./catalog";
import type { Cut } from "./absorption";
export const levels = [
  "Todas",
  "Ventas publicadas",
  "Inventario anunciado",
  "Estado comercial",
  "Por verificar",
];
export type Reading = {
  project: string;
  observed: string;
  units?: string[];
  status?: string;
};
export type Evidence = {
  level: number;
  signal: string;
  next: string;
  conflict: string;
  dates: string;
  claims: Cut[];
  units?: string[];
  delta: string;
  registry: string;
};
export function classify(
  projects: Project[],
  cuts: Cut[] = [],
  market: Reading[] = [],
) {
  const regs = new Map(
    projects
      .filter((p) => p.registration)
      .map((p) => [p.registration, p.availability]),
  );
  return projects.map((p) => {
    const history = market
      .filter((m) => m.project === p.id)
      .sort((a, b) => b.observed.localeCompare(a.observed));
    const [last, prev] = history,
      units = last?.units;
    const claims = [
      ...new Map(
        cuts
          .filter(
            (c) =>
              c.project === p.id &&
              c.origin === "catalog" &&
              c.kind === "percent" &&
              c.value >= 0 &&
              c.value <= 100,
          )
          .sort((a, b) => a.observed.localeCompare(b.observed))
          .map((c) => [JSON.stringify([c.phase, c.model, c.source]), c]),
      ).values(),
    ];
    const statuses = p.registration
      ? [p.availability]
      : (p.registrations || []).map((id) => regs.get(id));
    const yes = statuses.includes("Sí"),
      no = statuses.includes("No");
    const registry = statuses.length ? "VIS/VIP · " + statuses.join(" / ") : "";
    const listed = /catálogo de disponibles|en venta según/i.test(
      p.commercial || "",
    );
    const sold =
      last?.status === "Vendido" || /vendido según/i.test(p.commercial || "");
    const offer = last?.status === "En venta" || listed;
    const full = claims.some((c) => !c.phase && !c.model && c.value === 100);
    let conflict =
      (sold || full) && (offer || yes)
        ? yes
          ? "Vendido según el promotor, con disponibilidad en VIS/VIP."
          : "100 % vendido en la ficha y aún en el catálogo de disponibles."
        : (yes || offer || units?.length) && no
          ? "El registro indica que no hay disponibilidad. Otra fuente muestra oferta."
          : "";
    let level = 4,
      signal = "Sin confirmación comercial",
      next =
        "Consultar al promotor si vende actualmente. Pedir lista de unidades, precios y fecha de corte.",
      delta = "",
      dates = last?.observed || "";
    if (claims.length) {
      level = 1;
      signal = claims
        .map(
          (c) =>
            (c.phase || "Proyecto") +
            (c.model ? " · " + c.model : "") +
            " · " +
            c.value +
            " % vendido",
        )
        .join(" / ");
      dates = [...new Set(claims.map((c) => c.observed))].join(" / ");
      next = full
        ? "Confirmar cierre y fecha de la última venta. Verificar si hubo cancelaciones."
        : claims.some((c) => c.phase)
          ? "Pedir totales, ventas y reservas por torre o etapa. Comparar el mismo segmento en el siguiente corte."
          : "Pedir total de unidades y ventas firmadas por tipología. Repetir el corte en 30 días.";
    } else if (units?.length) {
      level = 2;
      signal = units.length + " unidades en Trivo";
      const before = prev?.units;
      delta = before
        ? "Desde " +
          prev.observed +
          " · Nuevas " +
          (units.filter((v) => !before.includes(v)).join(", ") || "ninguna") +
          " · Ya no aparecen " +
          (before.filter((v) => !units.includes(v)).join(", ") || "ninguna")
        : "Primer corte. Falta una segunda lectura.";
      next =
        "Actualizar Trivo otro día y verificar con la sala de ventas si las bajas son ventas, reservas o retiros.";
    } else if (
      sold ||
      offer ||
      yes ||
      no ||
      /se anuncia una reserva/i.test(p.commercial || "")
    ) {
      level = 3;
      signal = sold
        ? "Vendido según promotor"
        : offer
          ? "En catálogo de venta"
          : yes
            ? "Con oferta declarada"
            : no
              ? "Sin oferta declarada"
              : "Reserva anunciada";
      next =
        sold || (!offer && no)
          ? "Verificar si se agotó el inventario o se retiró la oferta y pedir fecha de cierre."
          : "Solicitar inventario inicial, disponibles, reservadas y vendidas por tipología y etapa.";
    } else if (p.registration)
      next =
        "Identificar al comercializador y confirmar si el registro pasó a venta. Pedir el inventario inicial.";
    if (conflict)
      next =
        "Resolver discrepancia con el promotor. Confirmar etapa, fecha y saldo antes de usar esta ficha como comparable.";
    const evidence: Evidence = {
      level,
      signal,
      next,
      conflict,
      dates,
      claims,
      units,
      delta,
      registry,
    };
    return { ...p, evidence };
  });
}
