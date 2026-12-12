import { useState } from "react";
import { fold, grouped, type Project } from "./lib/catalog";
import { levels, type Evidence } from "./lib/evidence";
import { Download, ArrowUpRight } from "lucide-react";

export function Signal({ e }: { e: Evidence }) {
  return (
    <div className="ev-block">
      <span className={"ev-tag lv" + e.level}>
        N{e.level} · {levels[e.level]}
      </span>
      <strong>{e.signal}</strong>
      {e.registry && <small>{e.registry}</small>}
      {e.dates && <small>Consulta · {e.dates}</small>}
      {e.conflict && <b>Revisar · {e.conflict}</b>}
      {e.units && (
        <details>
          <summary>Ver unidades y cambios</summary>
          <p>{e.delta}</p>
          <small>{e.units.join(", ")}</small>
        </details>
      )}
    </div>
  );
}
function download(rows: Project[]) {
  const lines = [
    [
      "Proyecto",
      "Promotor",
      "Sector",
      "Registro",
      "Nivel",
      "Evidencia",
      "Consulta",
      "VIS/VIP",
      "Conflicto",
      "Próximo paso",
      "Unidades anunciadas",
      "Cambios en anuncios",
      "Fuente",
    ],
  ];
  for (const p of rows) {
    const e = p.evidence!;
    lines.push([
      p.name,
      p.developer,
      p.zone,
      p.registration || "",
      String(e.level),
      e.signal,
      e.dates,
      e.registry,
      e.conflict,
      e.next,
      e.units?.join(" | ") || "",
      e.delta,
      p.referenceUrl || p.source,
    ]);
  }
  const csv = lines
    .map((row) =>
      row
        .map(
          (s) =>
            '"' +
            String(s || "")
              .replace(/^([\s]*[=+@-])/, "'$1")
              .replace(/"/g, '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.download = "atlas-quito-ventas.csv";
  a.href = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const descriptions = [
  "",
  "% por proyecto, etapa o torre",
  "Unidades identificadas en Trivo",
  "Oferta o cierre sin porcentaje",
  "Falta confirmar la oferta",
];
const options = [
  "Todas las señales",
  "70–99 % vendido",
  "100 % vendido",
  "Revisar discrepancias",
  "Indicios de oferta",
  "Vendido según promotor",
  "Sin oferta declarada",
];
function match(e: Evidence, i: number, whole: boolean) {
  const claims = e.claims.filter((c) => !whole || (!c.phase && !c.model));
  if (whole && !claims.length) return false;
  return [
    true,
    claims.some((c) => c.value >= 70 && c.value < 100),
    claims.some((c) => c.value === 100),
    !!e.conflict,
    !e.conflict &&
      (!!e.units ||
        /^(Con oferta|En catálogo|Reserva)/.test(e.signal) ||
        claims.some((c) => c.value < 100)),
    e.signal === "Vendido según promotor",
    e.signal === "Sin oferta declarada",
  ][i];
}
export function Sales({
  projects,
  open,
  loading,
}: {
  projects: Project[];
  open: (p: Project) => void;
  loading: boolean;
}) {
  const [level, setLevel] = useState(0),
    [query, search] = useState(""),
    [key, select] = useState(0),
    [whole, scope] = useState(false),
    [limit, more] = useState(40);
  if (loading) return <div className="sales">Cargando evidencia…</div>;
  const all = grouped(projects);
  const words = fold(query).split(" ");
  const rows = all
    .filter((p) => {
      const e = p.evidence!;
      return (
        (!level || level === e.level) &&
        match(e, key, whole) &&
        words.every((w) =>
          fold(
            [
              p.name,
              p.developer,
              p.zone,
              p.registration,
              ...(p.registrations || []),
            ].join(" "),
          ).includes(w),
        )
      );
    })
    .sort(
      (a, b) =>
        a.evidence!.level - b.evidence!.level ||
        Number(!!b.evidence!.conflict) - Number(!!a.evidence!.conflict) ||
        a.name.localeCompare(b.name, "es"),
    );
  function choose(n: number) {
    setLevel(n);
    select(0);
    scope(false);
    more(40);
  }
  const high = (whole: boolean) =>
    all.filter((p) => match(p.evidence!, 1, whole)).length;
  return (
    <div className="sales">
      <div className="ev-wrap">
        <div className="ev-top">
          <div>
            <h1>Evidencia de ventas</h1>
            <p>
              {all.length.toLocaleString("en-US")} fichas agrupadas · Cada ficha
              figura en un solo nivel.
            </p>
          </div>
          <button onClick={() => download(rows)} disabled={!rows.length}>
            <Download />
            Exportar CSV ({rows.length})
          </button>
        </div>
        <div className="ev-cards">
          {[1, 2, 3, 4].map((n) => (
            <button
              key={n}
              aria-pressed={level === n}
              onClick={() => choose(n === level ? 0 : n)}
            >
              <span>Nivel {n}</span>
              <strong>
                {all.filter((p) => p.evidence!.level === n).length}
              </strong>
              <b>{levels[n]}</b>
              <small>{descriptions[n]}</small>
            </button>
          ))}
        </div>
        <div className="ev-insight">
          <button
            onClick={() => {
              choose(1);
              select(1);
              search("");
            }}
          >
            {high(false)} fichas entre 70 y 99 % vendido →
          </button>{" "}
          {high(true)} de proyecto completo y {high(false) - high(true)} solo de
          etapas o torres. Los porcentajes son declaraciones del promotor. Una
          baja de anuncio no confirma una venta.
        </div>
        <details className="ev-plan">
          <summary>Próximos pasos · Cómo validar la absorción</summary>
          <ol>
            <li>
              <button
                onClick={() => {
                  choose(0);
                  select(3);
                  search("");
                }}
              >
                Revisar discrepancias (
                {all.filter((p) => p.evidence!.conflict).length})
              </button>{" "}
              con la sala de ventas antes de comparar proyectos.
            </li>
            <li>
              Priorizar las fichas del 70 al 99 %. Pedir unidades lanzadas,
              ventas firmadas, reservas, cancelaciones y saldo por tipología y
              etapa con fecha de corte.
            </li>
            <li>
              Desde Administrar, actualizar las fuentes en otra fecha. Verificar
              altas y bajas de anuncios con el promotor. Una lectura fallida
              conserva el último dato.
            </li>
            <li>
              Repetir el levantamiento en 30 días y comparar el mismo inventario
              en Absorción. Con porcentajes se miden puntos porcentuales. Para
              calcular unidades por mes se necesitan cantidades y fechas
              comparables.
            </li>
          </ol>
        </details>
        <div className="ev-filters">
          <input
            type="search"
            aria-label="Buscar en ventas"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              more(40);
            }}
            placeholder="Proyecto, promotor, sector o registro"
          />
          <select
            aria-label="Señal comercial"
            value={key}
            onChange={(e) => {
              select(+e.target.value);
              more(40);
            }}
          >
            {options.map((s, i) => (
              <option value={i} key={s}>
                {s}
              </option>
            ))}
          </select>
          <label>
            <input
              type="checkbox"
              checked={whole}
              onChange={(e) => {
                scope(e.target.checked);
                more(40);
              }}
            />
            Solo % de proyecto completo
          </label>
          <button
            onClick={() => {
              choose(0);
              search("");
            }}
          >
            Limpiar
          </button>
        </div>
        <p role="status">
          {rows.length} resultados · {levels[level]}
        </p>
        {!rows.length && <p>Revisa la búsqueda o limpia los filtros.</p>}
        {rows.slice(0, limit).map((p) => {
          const e = p.evidence!;
          return (
            <article key={p.id}>
              <div>
                <button onClick={() => open(p)}>
                  {p.name} <ArrowUpRight />
                </button>
                <small>
                  {p.developer} · {p.zone}
                </small>
                <small>{p.registration}</small>
                {(p.referenceUrl || p.source) && (
                  <a
                    target="_blank"
                    rel="noreferrer"
                    href={p.referenceUrl || p.source}
                  >
                    Ver fuente ↗
                  </a>
                )}
              </div>
              <Signal e={e} />
              <div>
                <b>Próximo paso</b>
                <p>{e.next}</p>
              </div>
            </article>
          );
        })}
        {rows.length > limit && (
          <button className="ev-more" onClick={() => more(limit + 40)}>
            Mostrar más
          </button>
        )}
      </div>
    </div>
  );
}
