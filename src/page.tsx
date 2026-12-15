import { Sales } from "./Sales";
import { classify, levels, type Reading } from "./lib/evidence";
import { catalog } from "./publicData";
import { useEffect, useState, useRef, useMemo, useCallback } from "react";
import {
  Map,
  LockKeyhole,
  Layers3,
  TrendingUp,
  Building2,
  Table2,
  Database,
  ChevronDown,
  ChevronRight,
  Search,
  Download,
  ArrowUpDown,
  MapPin,
  SlidersHorizontal,
  Bookmark,
  X,
  House,
  List,
  MapPinned,
} from "lucide-react";
import type { Project, Report, Sync, Model } from "./lib/catalog";
import {
  labels,
  fold,
  showDate,
  stageGroup,
  stages,
  usd,
  summarize,
  feeds,
  grouped,
  isPortfolio,
} from "./lib/catalog";
import { Modal, Details, Card, SourcePanel, Chip } from "./panels";
import GeoMap from "./GeoMap";
import { Absorption } from "./Absorption";
import type { Cut } from "./lib/absorption";

type Data = {
  projects: Project[];
  reports: Report[];
  cuts?: Cut[];
  market?: Reading[];
  logs: Sync[];
  offline?: boolean;
  preview?: boolean;
  canEdit?: boolean;
};
const empty = {
  q: "",
  stage: "",
  zone: "",
  model: "",
  feed: "",
  developer: "",
  beds: "",
  min: "",
  max: "",
  minArea: "",
  maxArea: "",
  year: "",
  availability: "",
  evidence: "",
  pending: "",
};
type Filters = typeof empty;
const distinct = (a: string[]) =>
  [...new Set(a.filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
const privateFeeds = feeds
  .filter((k) => k !== "registro")
  .sort((a, b) => labels[a].localeCompare(labels[b], "es"));
const count = (n: number) => n.toLocaleString("es-EC");
const chosen = [
  "sparta",
  "alvarez-quiari",
  "bentho-dreams",
  "qapital",
  "eks-miit",
  "ryp-alcazar-de-alicante",
  "lafuente",
  "botaniqo",
  "savec-gerona-puembo",
  "baluarte-edificio-oziel",
  "brb-residencias-victoria",
  "pixel",
  "iqon",
  "magnus",
  "aquarela",
  "castle-rock",
  "musk",
  "qondesa",
  "rubik",
];
function rank(p: Project) {
  const i = chosen.indexOf(p.photo || "");
  return i >= 0
    ? i
    : p.photo
      ? 20
      : p.feed === "local"
        ? 30
        : p.feed === "campo"
          ? -1
          : 40;
}
function filterType(t: Model, f: Filters, projectPrice?: number) {
  const value = t.price ?? projectPrice;
  return (
    (!f.model || t.label === f.model) &&
    (!f.beds || t.beds === Number(f.beds)) &&
    (!f.min || (value != null && value >= Number(f.min))) &&
    (!f.max || (value != null && value <= Number(f.max))) &&
    (!f.minArea || (t.max ?? t.min ?? 0) >= Number(f.minArea)) &&
    (!f.maxArea || (t.min !== null && t.min <= Number(f.maxArea)))
  );
}
function download(items: Project[], reports: Report[], filters: Filters) {
  const rows: unknown[][] = [
    [
      "ID",
      "Proyecto",
      "Promotor",
      "Sector",
      "Dirección",
      "Etapa",
      "Fecha de ficha",
      "Latitud",
      "Longitud",
      "Precisión",
      "Segmento o producto",
      "Dormitorios",
      "m² desde",
      "m² hasta",
      "Precio por tipología USD",
      "Precio del proyecto desde USD",
      "Precio Trivo desde USD",
      "Referencia de Trivo",
      "Consulta manual del precio del promotor",
      "Nivel",
      "Evidencia comercial",
      "Conflicto",
      "Próximo paso",
      "Anuncio del promotor",
      "Vendido según promotor (sin fecha de corte)",
      "Registros VIS/VIP vinculados",
      "Viviendas registradas",
      "Disponibilidad declarada",
      "Fuente",
      "URL",
      "Nota",
      "Observaciones de campo",
    ],
  ];
  for (const p of items) {
    const seen = reports
      .filter((o) => o.project === p.id)
      .map((o) =>
        [
          o.observed,
          o.source,
          o.stage,
          o.model,
          o.price ? usd(o.price) : "",
          o.available != null ? o.available + " disp." : "",
          o.note,
        ]
          .filter(Boolean)
          .join(" · "),
      )
      .join(" | ");
    const models = p.types.filter((t) =>
      filterType(t, filters, p.projectPrice),
    );
    for (const m of models.length ? models : [null])
      rows.push([
        p.id,
        p.name,
        p.developer,
        p.zone,
        p.address,
        p.stage,
        p.asOf,
        p.lat,
        p.lon,
        p.precision,
        m?.label,
        m?.beds,
        m?.min,
        m?.max,
        m?.price,
        p.projectPrice,
        p.referencePrice,
        p.referenceUrl,
        p.feed === "ryp" ? "2026-12-12" : "",
        p.evidence?.level,
        p.evidence?.signal,
        p.evidence?.conflict,
        p.evidence?.next,
        p.commercial,
        p.sold,
        p.registrations?.join(" | "),
        m?.units,
        p.availability,
        labels[p.feed],
        p.source,
        p.note,
        seen,
      ]);
  }
  const csv = rows
    .map((row) =>
      row
        .map((v) => {
          const s =
            typeof v === "string" && /^\s*[=+\-@]/.test(v)
              ? "'" + v
              : String(v ?? "");
          return '"' + s.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "Atlas-Quito-" + new Date().toISOString().slice(0, 10) + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
const blank: Data = { projects: [], reports: [], logs: [] };
function SectorTable({
  items,
  inspect,
}: {
  items: Project[];
  inspect: (zone: string) => void;
}) {
  const zones = new globalThis.Map<string, Project[]>();
  for (const p of items) {
    if (!zones.has(p.zone)) zones.set(p.zone, []);
    zones.get(p.zone)!.push(p);
  }
  return (
    <table className="inventory zones">
      <thead>
        <tr>
          <th>Sector o parroquia</th>
          <th>Fichas</th>
          <th>En obra</th>
          <th>Finalizadas</th>
          <th>Proyectadas</th>
          <th>Por verificar</th>
          <th>Con precio</th>
          <th>Promotores</th>
        </tr>
      </thead>
      <tbody>
        {[...zones]
          .sort((a, b) => b[1].length - a[1].length)
          .map(([zone, ps]) => {
            const totals = { complete: 0, plan: 0, building: 0, unknown: 0 };
            for (const p of ps) totals[stageGroup(p.stage)]++;
            return (
              <tr key={zone} onClick={() => inspect(zone)}>
                <td>
                  <button>
                    {zone}
                    <ChevronRight />
                  </button>
                </td>
                <td>
                  <b>{ps.length}</b>
                </td>
                <td>{totals.building}</td>
                <td>{totals.complete}</td>
                <td>{totals.plan}</td>
                <td>{totals.unknown}</td>
                <td>{ps.filter((p) => summarize(p).price !== null).length}</td>
                <td>{distinct(ps.map((p) => p.developer)).length}</td>
              </tr>
            );
          })}
      </tbody>
    </table>
  );
}
export default function Page() {
  const [data, setData] = useState<Data>(blank);
  const canEdit = false;
  const [loading, setLoading] = useState(true),
    syncing = loading || data.preview,
    [toast, say] = useState("");
  const [tab, changeTab] = useState("Explorar"),
    [dialog, modal] = useState(""),
    [active, choose] = useState("");
  const [saved, bookmark] = useState<string[]>([]),
    [savedOnly, only] = useState(false),
    [sort, order] = useState("Destacados");
  const [hover, setHover] = useState(""),
    [wide, setWide] = useState(false),
    [mobile, view] = useState("Mapa");
  const [f, filter] = useState(empty),
    [draft, edit] = useState(empty);
  const [limit, more] = useState(40),
    [area, restrict] = useState<number[] | null>(null);
  const [summary, showSummary] = useState(false);
  const [overlap, group] = useState<Project[]>([]);
  const scroller = useRef<HTMLDivElement>(null);
  const timer = useRef(0),
    loadId = useRef(0);
  const notify = useCallback((s: string) => {
    say(s);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => say(""), 5100);
  }, []);
  const load = useCallback(async () => {
    const id = ++loadId.current;
    setLoading(true);
    try {
      const payload = (await catalog(snapshot => {
        if (id !== loadId.current) return;
        setData({ ...(snapshot as Data), preview: true });
        setLoading(false);
      })) as Data;
      if (id === loadId.current) setData(payload);
      return payload;
    } catch {
      notify("No se pudo consultar la base. Vuelve a intentarlo.");
    } finally {
      if (id === loadId.current) setLoading(false);
    }
  }, [notify]);
  useEffect(() => {
    try {
      bookmark(JSON.parse(localStorage.getItem("atlas-quito:saved") || "[]"));
    } catch {}
    void load();
  }, [load]);
  const projects = useMemo(() => {
    const byId = new globalThis.Map<string, Report[]>();
    for (const o of data.reports) {
      if (!byId.has(o.project)) byId.set(o.project, []);
      byId.get(o.project)!.push(o);
    }
    return classify(data.projects, data.cuts, data.market).map((p) => {
      const reports = byId.get(p.id);
      if (!reports) return p;
      const update = reports.find(
          (o) => o.stage && o.observed >= (p.asOf || ""),
        ),
        pos = reports.find((o) => o.lat != null);
      return {
        ...p,
        stage: update?.stage || p.stage,
        ...(pos
          ? { lat: pos.lat!, lon: pos.lon!, precision: "Observación de campo" }
          : {}),
      };
    });
  }, [data]);
  const selected = projects.find((p) => p.id === active);
  const fields = useMemo(
    () => ({
      zone: distinct(projects.map((p) => p.zone)),
      model: distinct(projects.flatMap((p) => p.types.map((t) => t.label))),
      developer: distinct(projects.map((p) => p.developer)),
      stage: stages.filter((s) => projects.some((p) => p.stage === s)),
      year: distinct(projects.map((p) => p.asOf?.slice(0, 4) || "")).reverse(),
    }),
    [projects],
  );
  const filtered = useMemo(() => {
    const words = fold(f.q).split(" ").filter(Boolean);
    const matches = (
      f.evidence && !f.feed && !savedOnly ? grouped(projects) : projects
    ).filter((p) => {
      if (
        (savedOnly && !saved.includes(p.id)) ||
        (f.evidence && p.evidence?.level !== Number(f.evidence)) ||
        (f.stage && p.stage !== f.stage) ||
        (f.zone && p.zone !== f.zone) ||
        (f.feed === "privadas"
          ? !isPortfolio(p)
          : f.feed && p.feed !== f.feed) ||
        (f.developer && !fold(p.developer).includes(fold(f.developer))) ||
        (f.year && p.asOf?.slice(0, 4) !== f.year) ||
        (f.availability && p.availability !== f.availability)
      )
        return false;
      if (
        f.pending &&
        p.stage !== "Por verificar" &&
        p.availability !== "Por verificar" &&
        p.lat != null &&
        p.precision !== "sector"
      )
        return false;
      if (
        (f.model || f.beds || f.min || f.max || f.minArea || f.maxArea) &&
        !p.types.some((t) => filterType(t, f, p.projectPrice))
      )
        return false;
      if (!words.length) return true;
      const hay = fold(
        [
          p.name,
          p.zone,
          p.developer,
          p.address,
          p.canton,
          p.registration,
          ...p.types.map((t) => t.label),
        ].join(" "),
      );
      return words.every((w) => hay.includes(w));
    });
    const visible = f.feed || savedOnly ? matches : grouped(matches);
    if (!(f.model || f.beds || f.min || f.max || f.minArea || f.maxArea))
      return visible;
    return visible.map((p) => ({
      ...p,
      types: p.types.filter((t) => filterType(t, f, p.projectPrice)),
    }));
  }, [projects, f, savedOnly, saved]);
  const items = useMemo(() => {
    const a = area
      ? filtered.filter(
          (p) =>
            p.lat !== null &&
            p.lon !== null &&
            p.lat >= area[0] &&
            p.lon >= area[1] &&
            p.lat <= area[2] &&
            p.lon <= area[3],
        )
      : filtered.slice();
    return a.sort((x, y) => {
      if (sort === "Nombre") return x.name.localeCompare(y.name, "es");
      if (sort === "Menor precio")
        return (
          (summarize(x).price ?? Infinity) - (summarize(y).price ?? Infinity)
        );
      if (sort === "Destacados" && rank(x) !== rank(y))
        return rank(x) - rank(y);
      return (y.asOf || "").localeCompare(x.asOf || "");
    });
  }, [filtered, area, sort]);
  useEffect(() => {
    more(40);
    scroller.current?.scrollTo(0, 0);
  }, [f, sort, savedOnly, tab, area]);
  // Keep a direct link to the dashboard without disturbing the other views.
  useEffect(() => {
    const followLink = () => {
      if (
        window.location.hash === "#absorcion" ||
        window.location.hash === "#ventas"
      ) {
        changeTab(window.location.hash === "#ventas" ? "Ventas" : "Absorción");
        focusProject("");
        choose("");
        modal("");
      }
    };
    followLink();
    window.addEventListener("hashchange", followLink);
    return () => window.removeEventListener("hashchange", followLink);
  }, []);
  function setTab(s: string) {
    const loc = window.location;
    if (
      s === "Ventas" ||
      loc.hash === "#ventas" ||
      s === "Absorción" ||
      loc.hash === "#absorcion"
    ) {
      window.history.replaceState(
        window.history.state,
        "",
        loc.pathname +
          loc.search +
          (s === "Absorción" ? "#absorcion" : s === "Ventas" ? "#ventas" : ""),
      );
    }
    changeTab(s);
  }
  function switchTab(s: string) {
    choose("");
    setWide(false);
    setTab(s);
    modal("");
    setHover("");
  }
  function pick(p: Project) {
    modal("");
    choose(p.id);
    setWide(false);
    setHover("");
    setTab("Explorar");
  }
  function toggle(id: string) {
    const ids = saved.includes(id)
      ? saved.filter((x) => x !== id)
      : [...saved, id];
    bookmark(ids);
    try {
      localStorage.setItem("atlas-quito:saved", JSON.stringify(ids));
    } catch {}
  }
  function reset() {
    filter(empty);
    choose("");
    only(false);
    restrict(null);
    modal("");
    setHover("");
  }
  function change(k: keyof Filters, v: string) {
    choose("");
    filter({ ...f, [k]: v });
    restrict(null);
    setHover("");
  }
  function openFilters() {
    edit(f);
    modal("Filtros");
  }
  function mapGroup(records: Project[]) {
    group(records);
    modal("Proyectos en esta ubicación");
  }
  const [track, focusProject] = useState("");
  const nav = ["Explorar", "Inventario", "Ventas", "Absorción", "Fuentes"];
  const activeFilters = Object.values(f).filter(Boolean).length;
  const extra = Object.keys(f).filter(
    (k) =>
      !["zone", "stage", "model", "q", "feed"].includes(k) &&
      f[k as keyof Filters],
  ).length;
  const partial = data.logs.some((log) => log.status === "error");
  const options = {
    zone: ["Sector", MapPin],
    stage: ["Etapa", Layers3],
    model: ["Tipología", House],
  } as const;
  const counts = useMemo(() => {
    const out: Record<string, number> = { privadas: 0 };
    for (const p of projects) {
      out[p.feed] = (out[p.feed] || 0) + 1;
      if (isPortfolio(p)) out.privadas++;
    }
    return out;
  }, [projects]);
  const feedOptions = (
    <>
      <option value="">Todas las fuentes</option>
      <option value="privadas">Portafolios privados ({counts.privadas})</option>
      <optgroup label="Constructoras">
        {privateFeeds.map((k) => (
          <option key={k} value={k}>
            {labels[k]} ({counts[k] || 0})
          </option>
        ))}
      </optgroup>
      <optgroup label="Otras fuentes">
        {(["registro", "local", "campo"] as const)
          .filter((k) => k !== "campo" || canEdit)
          .map((k) => (
            <option key={k} value={k}>
              {labels[k]} ({count(counts[k] || 0)})
            </option>
          ))}
      </optgroup>
    </>
  );
  const filters = (
    <>
      <div className="search">
        <Search />
        <input
          aria-label="Buscar"
          placeholder="Buscar proyecto, sector o promotor" enterKeyHint="search"
          value={f.q}
          onChange={(e) => change("q", e.target.value)}
        />
        {f.q && (
          <button onClick={() => change("q", "")} aria-label="Borrar búsqueda">
            <X />
          </button>
        )}
      </div>
      <label className={"selectBox companyBox" + (f.feed ? " has" : "")}>
        <Building2 />
        <span>
          {f.feed === "privadas"
            ? "Portafolios privados"
            : labels[f.feed as keyof typeof labels] || "Fuente"}
        </span>
        <ChevronDown />
        <select
          aria-label="Constructoras"
          value={f.feed}
          onChange={(e) => change("feed", e.target.value)}
        >
          {feedOptions}
        </select>
      </label>
      {(Object.keys(options) as (keyof typeof options)[]).map((k) => {
        const [label, Icon] = options[k];
        return (
          <label className={"selectBox" + (f[k] ? " has" : "")} key={k}>
            <Icon />
            <span>{f[k] || label}</span>
            <ChevronDown />
            <select
              aria-label={label}
              value={f[k]}
              onChange={(e) => change(k, e.target.value)}
            >
              <option value="">Todo · {label}</option>
              {fields[k].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        );
      })}
      <button
        aria-label="Más filtros"
        className={"outline moreFilter" + (extra ? " has" : "")}
        onClick={openFilters}
      >
        <SlidersHorizontal />
        <span>Más filtros</span>
        {extra > 0 && <b>{extra}</b>}
      </button>
      <button
        className={"icon savedFilter" + (savedOnly ? " saved" : "")}
        onClick={() => {
          only(!savedOnly);
          choose("");
        }}
        title="Solo guardados"
        aria-label="Solo guardados"
        aria-pressed={savedOnly}
      >
        <Bookmark />
      </button>
      {(activeFilters > 0 || savedOnly || area) && (
        <button className="textBtn reset" onClick={reset}>
          Limpiar
        </button>
      )}
      <button
        className="download"
        aria-label="Exportar CSV"
        disabled={!items.length}
        onClick={() => download(items, data.reports, f)}
      >
        <Download />
        Exportar CSV
      </button>
    </>
  );
  const moreButton = items.length > limit && (
    <button className="outline loadMore" onClick={() => more((n) => n + 60)}>
      Mostrar más fichas
    </button>
  );
  const missing = (
    <div className="empty">
      <MapPinned />
      <h3>
        {loading
          ? "Cargando inventario…"
          : !data.projects.length
            ? "Sin conexión con el inventario"
            : savedOnly && !saved.length
              ? "Aún no hay guardados"
              : "Sin coincidencias"}
      </h3>
      {!loading && (
        <button
          className="textBtn"
          onClick={() => (!data.projects.length ? load() : reset())}
        >
          {!data.projects.length ? "Reintentar" : "Ver todos los proyectos"}
        </button>
      )}
    </div>
  );
  return (
    <main>
      <header>
        <button
          className="brand"
          onClick={() => {
            switchTab("Explorar");
            reset();
            view("Mapa");
          }}
        >
          <img alt="" src="./favicon.svg?v=2" />
          Atlas <span>Quito</span>
        </button>
        <nav aria-label="Vistas del atlas">
          {nav.map((name, i) => {
            const Icon = [Map, Table2, Building2, TrendingUp, Database][i];
            return (
              <button
                key={name}
                aria-current={tab === name ? "page" : undefined}
                className={tab === name ? "current" : ""}
                onClick={() => {
                  focusProject("");
                  switchTab(name);
                }}
              >
                <Icon />
                {name}
                {name === "Fuentes" && partial && !syncing && <i />}
              </button>
            );
          })}
        </nav>
        <div className="tools">
          <a
            className="sessionLink"
            href="https://atlas-quito-inmobiliario.sleek-buddy-0300.chatgpt.site/signin-with-chatgpt?return_to=%2F"
            target="_blank"
            rel="noopener noreferrer"
            title="Acceso de edición para el propietario"
          >
            <LockKeyhole />
            Administrar
          </a>
        </div>
      </header>
      {data.offline && (
        <div className="offline" role="status">
          Copia del 12 dic 2026 · {data.preview ? "Actualizando…" : "Sin conexión al catálogo"}
        </div>
      )}
      {tab === "Ventas" ? (
        <Sales
          projects={projects}
          open={(p) => {
            reset();
            pick(p);
            view("Lista");
          }}
          loading={loading}
        />
      ) : tab === "Absorción" ? (
        <Absorption
          key={track}
          projects={projects}
          cuts={data.cuts || []}
          startId={track}
          loading={loading}
          open={(p) => {
            reset();
            pick(p);
            view("Lista");
          }}
        />
      ) : (
        tab !== "Fuentes" && <section className="filters">{filters}</section>
      )}
      {tab === "Explorar" && (
        <section
          className={
            "explore " +
            (selected ? "examining " : "") +
            (mobile === "Mapa" ? "mapMobile " : "") +
            (wide ? "wideMode" : "")
          }
        >
          <aside>
            {selected ? (
              <Details
                key={selected.id}
                p={selected}
                linked={projects.filter(
                  (p) =>
                    p.registration &&
                    selected.registrations?.includes(p.registration),
                )}
                inspect={pick}
                back={() => choose("")}
                analyze={() => {
                  focusProject(selected.id);
                  switchTab("Absorción");
                }}
                reports={data.reports.filter((r) => r.project === selected.id)}
                saved={saved.includes(selected.id)}
                save={() => toggle(selected.id)}
              />
            ) : (
              <>
                <div className="paneHead">
                  <h1>
                    {savedOnly ? "Guardados" : "Proyectos"}
                    <span aria-live="polite">{loading ? "…" : count(items.length)}</span>
                  </h1>
                  <label className="order">
                    <ArrowUpDown />
                    {sort}
                    <ChevronDown />
                    <select
                      aria-label="Ordenar proyectos"
                      value={sort}
                      onChange={(e) => order(e.target.value)}
                    >
                      {[
                        "Destacados",
                        "Nombre",
                        "Más recientes",
                        "Menor precio",
                      ].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="scroll" ref={scroller}>
                  {items.slice(0, limit).map((p) => (
                    <Card
                      key={p.id}
                      p={p}
                      select={() => pick(p)}
                      hover={setHover}
                      saved={saved.includes(p.id)}
                      save={() => toggle(p.id)}
                    />
                  ))}
                  {!items.length && missing}
                  {moreButton}
                </div>
              </>
            )}
          </aside>
          <GeoMap
            items={filtered}
            selected={selected}
            onSelect={pick}
            onGroup={mapGroup}
            area={area}
            onBounds={restrict}
            clearArea={() => restrict(null)}
            wide={wide}
            setWide={setWide}
            hover={hover}
          />
          {!selected && (
            <button
              className="mobileView"
              onClick={() => view(mobile === "Lista" ? "Mapa" : "Lista")}
            >
              {mobile === "Lista" ? (
                <>
                  <Map />
                  Ver mapa
                </>
              ) : (
                <>
                  <List />
                  {loading ? "Cargando proyectos…" : "Ver lista · " + count(items.length)}
                </>
              )}
            </button>
          )}
        </section>
      )}
      {tab === "Inventario" && (
        <section className="sheet">
          <div className="paneHead">
            <h1>
              Inventario<span aria-live="polite">{loading ? "…" : count(items.length)}</span>
            </h1>
            <small>
              {f.feed === "privadas"
                ? "Portafolios residenciales de " +
                  privateFeeds.length +
                  " constructoras"
                : f.feed
                  ? labels[f.feed as keyof typeof labels]
                  : "Los registros VIS/VIP vinculados se agrupan con su proyecto"}
            </small>
            <button
              className="outline groupBy"
              onClick={() => showSummary(!summary)}
            >
              <Layers3 />
              {summary ? "Ver fichas" : "Por sector"}
            </button>
          </div>
          <div className="scroll">
            {summary ? (
              <SectorTable
                items={items}
                inspect={(v) => {
                  filter({ ...f, zone: v });
                  showSummary(false);
                }}
              />
            ) : (
              <table className="inventory">
                <thead>
                  <tr>
                    <th>
                      <button onClick={() => order("Nombre")}>
                        Proyecto <ArrowUpDown />
                      </button>
                    </th>
                    <th>Promotor</th>
                    <th>Sector</th>
                    <th>Etapa</th>
                    <th>Producto</th>
                    <th>
                      <button onClick={() => order("Menor precio")}>
                        USD desde <ArrowUpDown />
                      </button>
                    </th>
                    <th>
                      <button onClick={() => order("Más recientes")}>
                        Fecha de ficha <ArrowUpDown />
                      </button>
                    </th>
                    <th>Evidencia de ventas</th>
                    <th>Fuente</th>
                  </tr>
                </thead>
                <tbody>
                  {items.slice(0, limit).map((p) => (
                    <tr key={p.id} onClick={() => pick(p)}>
                      <td>
                        <button>{p.name}</button>
                        {p.registration && <small>{p.registration}</small>}
                        {p.registrations && (
                          <small>Con registros VIS/VIP</small>
                        )}
                      </td>
                      <td>{p.developer}</td>
                      <td>{p.zone}</td>
                      <td>
                        <Chip stage={p.stage} />
                      </td>
                      <td>
                        {distinct(p.types.map((t) => t.label)).join(", ") ||
                          "—"}
                      </td>
                      <td>
                        {summarize(p).price ? usd(summarize(p).price!) : "—"}
                        {p.feed === "ryp" && (
                          <small>Promotor · 12 dic 2026</small>
                        )}
                        {p.referencePrice && (
                          <small>Trivo · {usd(p.referencePrice)}</small>
                        )}
                      </td>
                      <td>{showDate(p.asOf)}</td>
                      <td>
                        N{p.evidence?.level} · {p.evidence?.signal}
                        <small>{p.evidence?.conflict}</small>
                      </td>
                      <td>{labels[p.feed]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {!items.length && missing}
            {!summary && moreButton}
          </div>
        </section>
      )}
      {tab === "Fuentes" && (
        <div className="sourceWrap">
          <SourcePanel
            projects={projects}
            logs={data.logs}
            loading={syncing}

            inspect={(feed) => {
              reset();
              filter({ ...empty, feed });
              showSummary(false);
              switchTab("Inventario");
            }}
          />
        </div>
      )}
      {dialog && (
        <Modal close={() => modal("")} title={dialog}>
          {dialog === "Filtros" ? (
            <form
              className="entry"
              onSubmit={(e) => {
                e.preventDefault();
                filter(draft);
                restrict(null);
                choose("");
                modal("");
              }}
            >
              <div className="mobileFilters">
                {(["zone", "stage", "model"] as const).map((k) => (
                  <label key={k}>
                    {options[k][0]}
                    <select
                      value={draft[k]}
                      onChange={(e) => edit({ ...draft, [k]: e.target.value })}
                    >
                      <option value="">Todos</option>
                      {fields[k].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <label>
                Fuente
                <select
                  value={draft.feed}
                  onChange={(e) => edit({ ...draft, feed: e.target.value })}
                >
                  {feedOptions}
                </select>
              </label>
              <label>
                Promotor
                <input
                  placeholder="Elige un promotor"
                  list="devs"
                  value={draft.developer}
                  onChange={(e) =>
                    edit({ ...draft, developer: e.target.value })
                  }
                />
                <datalist id="devs">
                  {fields.developer.map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>
              </label>
              <div className="pair">
                <label>
                  Año de ficha
                  <select
                    value={draft.year}
                    onChange={(e) => edit({ ...draft, year: e.target.value })}
                  >
                    <option value="">Cualquier año</option>
                    {fields.year.map((y) => (
                      <option key={y}>{y}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Dormitorios
                  <select
                    value={draft.beds}
                    onChange={(e) => edit({ ...draft, beds: e.target.value })}
                  >
                    <option value="">Cualquiera</option>
                    {[0, 1, 2, 3, 4, 5].map((y) => (
                      <option key={y}>{y}</option>
                    ))}
                  </select>
                </label>
              </div>
              {(
                [
                  ["min", "max", "Precio publicado (USD)"],
                  ["minArea", "maxArea", "Superficie (m²)"],
                ] as const
              ).map(([a, b, label]) => (
                <div key={a}>
                  <b>{label}</b>
                  <div className="pair">
                    <input
                      type="number"
                      min={0}
                      step="any"
                      aria-label={label + " mínimo"}
                      placeholder="Desde"
                      value={draft[a]}
                      onChange={(e) => edit({ ...draft, [a]: e.target.value })}
                    />
                    <input
                      type="number"
                      step="any"
                      min={draft[a] || 0}
                      aria-label={label + " máximo"}
                      placeholder="Hasta"
                      value={draft[b]}
                      onChange={(e) => edit({ ...draft, [b]: e.target.value })}
                    />
                  </div>
                </div>
              ))}
              <small>
                Los precios de portada corresponden al proyecto completo.
                Confirma el valor de la tipología seleccionada con el promotor.
              </small>
              <label>
                Evidencia de ventas
                <select
                  value={draft.evidence}
                  onChange={(e) => edit({ ...draft, evidence: e.target.value })}
                >
                  {levels.map((s, i) => (
                    <option key={i} value={i || ""}>
                      {i ? "N" + i + " · " : ""}
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Disponibilidad declarada VIS / VIP
                <select
                  value={draft.availability}
                  onChange={(e) =>
                    edit({ ...draft, availability: e.target.value })
                  }
                >
                  <option value="">Sin filtro</option>
                  {["Sí", "No", "Por verificar"].map((y) => (
                    <option key={y}>{y}</option>
                  ))}
                </select>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!draft.pending}
                  onChange={(e) =>
                    edit({ ...draft, pending: e.target.checked ? "1" : "" })
                  }
                />
                Solo fichas pendientes de verificación
              </label>
              <div className="actions">
                <button type="button" onClick={reset}>
                  Limpiar todo
                </button>
                <button className="primary">Aplicar filtros</button>
              </div>
            </form>
          ) : dialog === "Proyectos en esta ubicación" ? (
            <div className="overlap">
              {overlap.map((p) => (
                <button key={p.id} onClick={() => pick(p)}>
                  {p.name} · {p.zone}
                  <ChevronRight />
                </button>
              ))}
            </div>
          ) : null}
        </Modal>
      )}
      {toast && (
        <div role="status" className="toast">
          {toast}
          <button aria-label="Cerrar aviso" onClick={() => say("")}>
            <X />
          </button>
        </div>
      )}
    </main>
  );
}
