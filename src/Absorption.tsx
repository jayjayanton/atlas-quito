
import { useMemo, useState } from "react";
import {
  Activity,
  BookOpen,
  Building2,
  ChevronDown,
  Download,
  ExternalLink,
  Layers3,
  Search,
  TrendingUp,
  X,
} from "lucide-react";
import { dateHere, fold, showDate, type Project } from "./lib/catalog";
import {
  dayGap,
  pct,
  seriesFor,
  type Cut,
  type Series,
} from "./lib/absorption";
import {

  Method,
  displayValue,
  scope,
  origin,
  types,
  signed,
  num,
} from "./Measurement";
import { Modal } from "./panels";
const fmt = (v: number | null, suffix = "") =>
  v == null ? "—" : num(v) + suffix;
const periods: Record<string, string> = {
  last: "Últimos dos cortes",
  "30": "Últimos 30 días",
  "90": "Últimos 90 días",
  "180": "Últimos 180 días",
  all: "Todo el historial",
};
const csvValue = (v: unknown) =>
  '"' +
  (typeof v === "string" && /^\s*[=+\-@]/.test(v) ? "'" : "") +
  String(v ?? "").replaceAll('"', '""') +
  '"';
function exportSeries(rows: Series[], period: string) {
  const sheet: unknown[][] = [
    [
      "Proyecto",
      "ID del proyecto",
      "Promotor",
      "Sector",
      "Torre o etapa",
      "Tipología",
      "Medición",
      "Origen",
      "Fuente",
      "URL del proyecto",
      "Fecha de corte o lectura",
      "Valor",
      "Oferta total",
      "Disponibles",
      "Vendido (%)",
      "Nota",
      "Selección",
      "Inicio de comparación",
      "Fin de comparación",
      "Días",
      "Variación (uds. o pp)",
      "Ventas netas / 30 días",
      "Absorción (% / 30 días)",
      "Meses de inventario",
      "Advertencia",
    ],
  ];
  for (const r of rows) {
    for (const c of r.recent) {
      const metrics = c === r.end;
      sheet.push([
        r.p.name,
        r.p.id,
        r.p.developer,
        r.p.zone,
        c.phase,
        c.model,
        types[c.kind],
        origin(c),
        c.source,
        r.p.source,
        c.observed,
        c.value,
        c.total,
        c.available,
        pct(c),
        c.note,
        periods[period],
        ...(metrics
          ? [
              r.start?.observed,
              r.end.observed,
              r.days || null,
              r.delta,
              r.rate,
              r.absorption,
              r.supply,
              [
                r.issue,
                r.decline ? "Revisar disminución" : "",
                c.origin === "catalog"
                  ? "Fecha de lectura sin corte de ventas"
                  : "",
              ]
                .filter(Boolean)
                .join(" · "),
            ]
          : Array(8).fill(null)),
      ]);
    }
  }
  const csv = sheet.map((row) => row.map(csvValue).join(",")).join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "Absorcion-Quito-" + dateHere() + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function Dropdown({
  name,
  current,
  set,
  items,
}: {
  name: string;
  current: string;
  set: (s: string) => void;
  items: Record<string, string>;
}) {
  return (
    <label
      className={"aq-drop" + (current && current !== "last" ? " marked" : "")}
    >
      <span>{items[current] || name}</span>
      <ChevronDown />
      <select
        aria-label={name}
        value={current}
        onChange={(e) => set(e.target.value)}
      >
        {Object.entries(items)
          .sort(([a], [b]) =>
            a === b
              ? 0
              : a === "" || a === "last"
                ? -1
                : b === "" || b === "last"
                  ? 1
                  : 0,
          )
          .map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
      </select>
    </label>
  );
}
function Trend({ r }: { r: Series }) {
  if (!r.start || r.issue) return null;
  const val = (c: Cut) => (c.kind === "available" ? c.value : (pct(c) ?? 0));
  const cap =
    r.end.kind === "available" ? Math.max(...r.recent.map(val), 1) : 100;
  const points = r.recent.map((c) => ({
    x: 6 + (288 * dayGap(r.start!.observed, c.observed)) / r.days,
    y: 74 - (68 * val(c)) / cap,
    c,
  }));
  const path = points
    .map(({ x, y }, i) => (i === 0 ? "M" : "L") + x + " " + y)
    .join(" ");
  return (
    <div className="aq-chart">
      <svg
        role="img"
        aria-label={
          "Evolución entre " +
          showDate(r.start.observed) +
          " y " +
          showDate(r.end.observed)
        }
        viewBox="0 0 300 82"
      >
        {[6, 40, 74].map((y) => (
          <line
            key={y}
            x1="6"
            x2="294"
            y1={y}
            y2={y}
            stroke="#dfe9e7"
            strokeWidth="1"
            strokeDasharray="4 3"
          />
        ))}
        <path d={path + " L294 74 L6 74 Z"} fill="#daf3e9" fillOpacity=".8" />
        <path d={path} fill="none" stroke="#00755d" strokeLinejoin="round" />
        {points.map(({ x, y, c }) => (
          <circle
            key={c.id}
            cx={x}
            cy={y}
            r={points.length > 40 ? 1.5 : 3}
            fill="#00755d"
          >
            <title>
              {showDate(c.observed)} · {displayValue(c)}
            </title>
          </circle>
        ))}
      </svg>
      <div className="between">
        <small>{showDate(r.start.observed)}</small>
        <small>{showDate(r.end.observed)}</small>
      </div>
    </div>
  );
}
function Detail({
  r,
  open,
}: {
  r: Series;
  open: () => void;
}) {
  const { p, end, progress, rate, absorption, supply, days, delta } = r;
  const pub = end.origin === "catalog",
    stock = end.kind === "available";
  return (
    <div className="aq-detail">
      {p.photo && (
        <img alt="" className="aq-cover" src={"./images/" + p.photo + ".webp"} />
      )}
      <div className="aq-detailBody">
        <div className="between">
          <h2>{p.name}</h2>
          <button onClick={open} className="textBtn">
            Ver ficha
          </button>
        </div>
        <small>
          {p.developer} · {p.zone}
        </small>
        <div className="aq-current">
          <div className="between">
            <b>{scope(end)}</b>
            <strong>
              {stock ? num(end.value) + " uds." : fmt(progress, " %")}
            </strong>
          </div>
          {progress !== null && (
            <div className="aq-progress">
              <i style={{ width: progress + "%" }} />
            </div>
          )}
          <div className="between">
            <span>
              {stock
                ? "Disponibilidad"
                : end.kind === "sales"
                  ? end.value + " de " + end.total + " vendidas"
                  : "Vendido según la fuente"}
            </span>
            {delta != null && (
              <b>{stock ? signed(delta) + " uds." : signed(r.pp!) + " pp"}</b>
            )}
          </div>
        </div>
        {rate != null && (
          <div className="aq-metrics">
            <div>
              <b>{fmt(rate)}</b>
              <small>uds. / 30 días</small>
            </div>
            <div>
              <b>{fmt(absorption, " %")}</b>
              <small>absorción</small>
            </div>
            <div>
              <b>{fmt(supply)}</b>
              <small>meses de stock</small>
            </div>
          </div>
        )}
        <Trend r={r} />
        {r.issue && r.issue !== "Falta otro corte" && (
          <p className="aq-warning">
            {r.issue}. Revisa las mediciones antes de compararlas.
          </p>
        )}
        {rate != null && (
          <p>
            {signed(delta!)}{" "}
            {Math.abs(delta!) === 1 ? "unidad neta" : "unidades netas"} en{" "}
            {days} {days === 1 ? "día" : "días"}.{" "}
            {supply !== null
              ? "La proyección supone un ritmo constante."
              : rate <= 0
                ? "Sin proyección con ritmo no positivo."
                : "Registra el saldo para estimar meses de stock."}
          </p>
        )}
        {r.decline && (
          <p className="aq-warning">
            La cifra bajó. Comprueba anulaciones o correcciones.
          </p>
        )}
        {dayGap(end.observed, dateHere()) > 90 && (
          <p className="aq-warning">Última medición hace más de 90 días.</p>
        )}
        <p className="aq-context">
          {pub
            ? "La fecha corresponde a la consulta del catálogo. El promotor no publica una fecha de corte de ventas."
            : stock
              ? "La disponibilidad puede cambiar por reservas, retiros o nuevas unidades."
              : rate == null
                ? "Registra dos cortes de ventas acumuladas en días distintos con la misma oferta para calcular el ritmo."
                : "Fuente de ventas · " + end.source}
        </p>
        <div className="aq-history">
          <div className="between">
            <h3>{pub ? "Historial de lecturas" : "Historial de cortes"}</h3>
            {pub && (
              <a target="_blank" rel="noreferrer" href={p.source}>
                Fuente <ExternalLink />
              </a>
            )}
          </div>
          {[...r.points].reverse().map((c) => (
            <div className="aq-event" key={c.id}>
              <div className="between">
                <b>{showDate(c.observed)}</b>
                <b>{displayValue(c)}</b>
              </div>
              <small>
                {origin(c)} · {c.source}
                {c.total ? " · " + c.total + " ofertadas" : ""}
                {c.available != null
                  ? " · " + c.available + " disponibles"
                  : ""}
              </small>
              {c.note && <p>{c.note}</p>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
const sortedOptions = (arr: string[], label: string) =>
  Object.fromEntries([
    ["", label],
    ...[...new Set(arr.filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "es"))
      .map((v) => [v, v]),
  ]);
type Props = {
  projects: Project[];
  cuts: Cut[];
  startId: string;
  open: (p: Project) => void;

  loading: boolean;
};
export function Absorption({
  projects,
  cuts,
  startId,
  open,

  loading,
}: Props) {
  const start = projects.find((p) => p.id === startId);
  const [q, search] = useState(start?.name || ""),
    [zone, setZone] = useState(""),
    [model, setModel] = useState(""),
    [metric, setMetric] = useState("");
  const [period, setPeriod] = useState("last"),
    [preferredSort, order] = useState(""),
    [selected, select] = useState("");
  const [method, help] = useState(false),
    [phone, showPhone] = useState(false);
  const all = useMemo(
    () => seriesFor(projects, cuts, "last"),
    [projects, cuts],
  );
  const sort =
    preferredSort ||
    (metric === "movement"
      ? "movement"
      : all.some((r) => r.rate !== null)
        ? "rate"
        : "name");
  const today = dateHere();
  const inPeriod = useMemo(() => {
    if (period === "last") return all;
    const input =
      period === "all"
        ? cuts
        : cuts.filter((c) => dayGap(c.observed, today) <= Number(period));
    return seriesFor(projects, input, period);
  }, [all, projects, cuts, today, period]);
  const rows = useMemo(() => {
    const terms = fold(q).split(" ").filter(Boolean);
    const by = inPeriod.filter(({ p, end, rate, pp }) => {
      if (zone && p.zone !== zone) return false;
      if (
        model === ":global"
          ? end.model || end.phase
          : model === ":phase"
            ? !end.phase || end.model
            : model === ":types"
              ? !end.model
              : model && end.model !== model
      )
        return false;
      if (
        metric === "rank"
          ? rate == null || rate < 0
          : metric === "movement"
            ? end.origin !== "catalog" || !pp
            : metric && end.kind !== metric
      )
        return false;
      const hay = fold(
        [
          p.name,
          p.developer,
          p.zone,
          p.registration,
          end.source,
          end.model,
          end.phase,
        ].join(" "),
      );
      return terms.every((t) => hay.includes(t));
    });
    const metricFor = (r: Series) =>
      sort === "movement"
        ? r.end.origin === "catalog"
          ? r.pp
          : null
        : sort === "pct"
          ? r.absorption
          : sort === "sold"
            ? r.progress
            : sort === "date"
              ? Date.parse(r.end.observed)
              : sort === "name"
                ? 0
                : r.rate;
    by.sort(
      (a, b) =>
        (metricFor(b) ?? -Infinity) - (metricFor(a) ?? -Infinity) ||
        a.p.name.localeCompare(b.p.name, "es") ||
        scope(a.end).localeCompare(scope(b.end), "es"),
    );
    return by;
  }, [inPeriod, q, model, zone, metric, sort]);
  const current = rows.find((r) => r.key === selected) || rows[0];
  const filtered = q || zone || model || metric || period !== "last";
  const measurable = rows.filter((r) => r.rate !== null);
  const sectors = sortedOptions(
    all.map((r) => r.p.zone),
    "Sector",
  );
  const choices = {
    "": "Alcance",
    ":global": "Proyecto completo",
    ":phase": "Torres y etapas",
    ":types": "Todas las tipologías",
    ...Object.fromEntries(
      all.filter((r) => r.end.model).map((r) => [r.end.model, r.end.model]),
    ),
  };
  const clear = () => {
    search("");
    setZone("");
    setModel("");
    setMetric("");
    order("");
    setPeriod("last");
  };
  const details = current ? (
    <Detail
      r={current}
      open={() => open(current.p)}
    />
  ) : null;
  const pace = measurable.length > 0;
  const countProjects = new Set(rows.map((r) => r.p.id)).size;
  return (
    <section className="aq-abs">
      <div className="aq-main">
        <div className="aq-hero">
          <div>
            <h1>Absorción inmobiliaria</h1>
            <p>Ventas y disponibilidad por proyecto, torre y tipología.</p>
          </div>
          <div className="aq-actions">
            <button className="textBtn" onClick={() => help(true)}>
              <BookOpen />
              Cómo se calcula
            </button>
            <button
              className="outline"
              disabled={!rows.length}
              onClick={() => exportSeries(rows, period)}
            >
              <Download />
              CSV
            </button>
          </div>
        </div>
        <div className="aq-strip">
          {[
            [Building2, countProjects, "Proyectos"],
            [Layers3, rows.length, "Series"],
            [TrendingUp, measurable.length, "Con ritmo medible"],
          ].map(([Icon, n, label]) => {
            const Glyph = Icon as typeof Activity;
            return (
              <div className="aq-stat" key={String(label)}>
                <Glyph />
                <div>
                  <strong>{loading ? "…" : String(n)}</strong>
                  <span>{String(label)}</span>
                </div>
              </div>
            );
          })}
          <div className="aq-hint">
            {metric === "movement" ? (
              <>
                <b>Cambios en el catálogo</b>
                <span>
                  Se compara el porcentaje publicado al inicio y al final del
                  período. El cambio se expresa en puntos porcentuales.
                </span>
              </>
            ) : pace ? (
              <>
                <b>Base de 30 días</b>
                <span>
                  Compara el ritmo en unidades o como porcentaje de la oferta
                  inicial.
                </span>
              </>
            ) : (
              <>
                <b>¿Cómo medir el ritmo?</b>
                <span>
                  Se necesitan dos cortes de ventas acumuladas de la misma
                  oferta.{" "}
                  <button onClick={() => help(true)}>Probar ejemplo</button>
                </span>
              </>
            )}
          </div>
        </div>
        <div className="aq-tools">
          <div className="aq-search">
            <Search />
            <input
              type="search"
              aria-label="Buscar series"
              placeholder="Proyecto, constructora o tipología"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          </div>
          <Dropdown
            name="Sector"
            items={sectors}
            set={setZone}
            current={zone}
          />
          <Dropdown
            name="Alcance"
            items={choices}
            set={setModel}
            current={model}
          />
          <Dropdown
            name="Medición"
            items={{
              "": "Todas las mediciones",
              rank: "Con ritmo comparable",
              movement: "Cambios publicados",
              ...types,
            }}
            set={(v) => {
              setMetric(v);
              order("");
            }}
            current={metric}
          />
          <Dropdown
            name="Período"
            items={periods}
            set={setPeriod}
            current={period}
          />
          {filtered && (
            <button className="textBtn" onClick={clear}>
              <X />
              Limpiar
            </button>
          )}
        </div>
        <div className="aq-columns">
          <div className="aq-data">
            <div className="aq-head">
              <h2>Seguimiento comercial</h2>
              <Dropdown
                name="Orden"
                current={sort}
                set={order}
                items={{
                  rate: "Mayor ritmo",
                  pct: "Mayor absorción",
                  sold: "Mayor % vendido",
                  movement: "Cambio publicado",
                  name: "Nombre",
                  date: "Más recientes",
                }}
              />
            </div>
            {rows.length > 0 ? (
              <div className="aq-grid">
                <div className="aq-row aq-title">
                  <span>Proyecto</span>
                  <span>Alcance</span>
                  <span>
                    {metric === "available" ? "Disponibles" : "Avance / saldo"}
                  </span>
                  <span>{pace ? "Uds. / 30 días" : "Medición"}</span>
                  <span>{pace ? "Absorción / 30 d" : "Última lectura"}</span>
                </div>
                {rows.map((r) => {
                  const { p, end, progress, rate } = r,
                    active = r.key === current?.key;
                  return (
                    <button
                      type="button"
                      className={"aq-row aq-rowBtn" + (active ? " active" : "")}
                      key={r.key}
                      aria-pressed={active}
                      onClick={() => {
                        select(r.key);
                        if (window.matchMedia("(max-width: 980px)").matches)
                          showPhone(true);
                      }}
                    >
                      <span className="aq-name">
                        {p.photo ? (
                          <img
                            loading="lazy"
                            alt=""
                            src={"./images/" + p.photo + ".webp"}
                          />
                        ) : (
                          <Building2 />
                        )}
                        <span>
                          <b>{p.name}</b>
                          <small>{p.zone}</small>
                        </span>
                      </span>
                      <span className="aq-scope">
                        {scope(end)}
                        <small>
                          {r.points.length}{" "}
                          {end.origin === "catalog"
                            ? r.points.length === 1
                              ? "lectura"
                              : "lecturas"
                            : r.points.length === 1
                              ? "corte"
                              : "cortes"}
                          {pace && " · " + showDate(end.observed)}
                        </small>
                      </span>
                      <span className="aq-amount">
                        {progress != null ? (
                          <>
                            <b>{num(progress)} %</b>
                            <span className="aq-progress">
                              <i style={{ width: progress + "%" }} />
                            </span>
                            {end.kind === "percent" && r.pp != null && (
                              <small>
                                {signed(r.pp)} pp en {r.days}{" "}
                                {r.days === 1 ? "día" : "días"}
                              </small>
                            )}
                          </>
                        ) : (
                          <b>{end.value} disp.</b>
                        )}
                      </span>
                      <span className="aq-pace">
                        {pace && rate != null ? (
                          <>
                            <b>{num(rate)}</b>
                            <small>
                              Base de {r.days} {r.days === 1 ? "día" : "días"}
                            </small>
                          </>
                        ) : pace ? (
                          <span className="aq-none">Sin calcular</span>
                        ) : (
                          <span className={"aq-tag " + end.kind}>
                            {end.kind === "sales"
                              ? "Pendiente"
                              : end.kind === "available"
                                ? "Stock"
                                : end.origin === "catalog"
                                  ? "Publicado"
                                  : "% declarado"}
                          </span>
                        )}
                      </span>
                      <span className="aq-last">
                        {pace && rate != null ? (
                          <>
                            <b>{fmt(r.absorption, " %")}</b>
                            <small>
                              {r.supply != null
                                ? fmt(r.supply, " meses")
                                : "Sin proyección"}
                            </small>
                          </>
                        ) : pace ? (
                          <span className="aq-none">
                            {end.kind === "sales"
                              ? "Pendiente"
                              : end.kind === "available"
                                ? "Solo saldo"
                                : "Solo avance"}
                          </span>
                        ) : (
                          showDate(end.observed)
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="aq-blank">
                <Activity />
                <h3>
                  {loading
                    ? "Cargando cortes…"
                    : metric === "rank"
                      ? "Aún faltan cortes comparables"
                      : metric === "movement"
                        ? "Sin cambios publicados para este período"
                        : "Sin mediciones para esta selección"}
                </h3>
                <p>
                  {metric === "rank"
                    ? "Necesitas dos fechas distintas de ventas netas acumuladas con el mismo total ofertado."
                    : metric === "movement"
                      ? "Se necesitan dos lecturas de catálogo con distinto porcentaje de venta. Prueba con un período más amplio."
                      : "Prueba con otro proyecto, sector o período."}
                </p>
                <button onClick={clear} className="textBtn">
                  Ver todo el seguimiento
                </button>
              </div>
            )}
          </div>
          {current && (
            <div className="aq-side" key={current.key}>
              {details}
            </div>
          )}
        </div>
      </div>
      {method && <Method close={() => help(false)} />}
      {phone && details && (
        <Modal title="Detalle de la serie" close={() => showPhone(false)}>
          {details}
        </Modal>
      )}
    </section>
  );
}
