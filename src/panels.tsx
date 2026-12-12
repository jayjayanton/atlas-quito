import { Signal } from "./Sales";
import { historyFor } from "./publicData";
import { useState, useRef, useEffect } from "react";
import type { ReactNode } from "react";
import {
  X,
  ChevronLeft,
  ExternalLink,
  MapPin,
  Bookmark,
  RefreshCw,
  NotebookPen,
  TrendingUp,
  Database,
} from "lucide-react";
import {
  labels,
  sources,
  feeds,
  showDate,
  stageGroup,
  usd,
  surface,
  summarize,
  rangeName,
} from "./lib/catalog";
import type { Project, Stage, Sync, Report, Feed } from "./lib/catalog";

export function Chip({ stage }: { stage: Stage }) {
  return (
    <span className={"chip " + stageGroup(stage)}>
      <i className="dot" />
      {stage}
    </span>
  );
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      aria-label={title}
    >
      <div className="dialogBody">
        <div className="modalTitle">
          <h2>{title}</h2>
          <button className="icon" onClick={close} aria-label="Cerrar">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Card({
  p,
  select,
  saved,
  save,
  hover,
}: {
  p: Project;
  select: () => void;
  saved: boolean;
  save: () => void;
  hover: (v: string) => void;
}) {
  const { price, area, largest } = summarize(p);
  const hasOpenMin = p.types.some((t) => t.min !== null && t.max === null);
  return (
    <article
      className="card"
      onMouseEnter={() => hover(p.id)}
      onMouseLeave={() => hover("")}
    >
      <button className="showCard" onClick={select}>
        {p.photo ? (
          <img
            className="thumb"
            src={"./images/" + p.photo + ".webp"}
            alt=""
            loading="lazy"
          />
        ) : null}
        <span className="cardData">
          <strong>{p.name}</strong>
          <span className="developer">{p.developer}</span>
          <span className="location">
            <MapPin />
            {p.zone}
          </span>
          <span className="bottomline">
            <Chip stage={p.stage} />
            {price ? (
              <span>
                {p.projectPrice ? "Desde " : ""}
                {usd(price)}
              </span>
            ) : area ? (
              <span>
                {hasOpenMin
                  ? "≥ " + area
                  : area !== largest
                    ? area + "–" + largest
                    : area}{" "}
                m²
              </span>
            ) : null}
          </span>
        </span>
      </button>
      <button
        onClick={save}
        className={"icon bookmark" + (saved ? " saved" : "")}
        title={saved ? "Quitar de guardados" : "Guardar proyecto"}
        aria-label={saved ? "Quitar de guardados" : "Guardar proyecto"}
        aria-pressed={saved}
      >
        <Bookmark />
      </button>
    </article>
  );
}
export function Details({
  p,
  linked,
  inspect,
  back,
  observe,
  analyze,
  reports,
  saved,
  save,
}: {
  p: Project;
  linked: Project[];
  inspect: (p: Project) => void;
  back: () => void;
  observe?: () => void;
  analyze: () => void;
  reports: Report[];
  saved: boolean;
  save: () => void;
}) {
  const [history, setHistory] = useState<{ date: string; data: Project }[]>([]);
  const [error, failed] = useState(false);
  useEffect(() => {
    let live = true;
    failed(false);
    setHistory([]);
    historyFor(p)
      .then((data) => {
        if (live) setHistory(data as { date: string; data: Project }[]);
      })
      .catch(() => failed(true));
    return () => {
      live = false;
    };
  }, [p.id]);
  return (
    <div className="details">
      <div className="backRow">
        <button onClick={back}>
          <ChevronLeft />
          Volver a resultados
        </button>
        <button
          className={"icon" + (saved ? " saved" : "")}
          aria-label="Guardar proyecto"
          onClick={save}
        >
          <Bookmark />
        </button>
      </div>
      {p.photo && (
        <img
          className="detailImg"
          src={"./images/" + p.photo + ".webp"}
          alt={p.name}
        />
      )}
      <div className="detailBody">
        <Chip stage={p.stage} />
        <h2>{p.name}</h2>
        <p>{p.developer}</p>
        {p.evidence && (
          <div className="ev-detail">
            <Signal e={p.evidence} />
            <b>Próximo paso</b>
            <p>{p.evidence.next}</p>
          </div>
        )}
        {(p.commercial || p.projectPrice || p.sold) && (
          <section className="marketInfo">
            {p.projectPrice && (
              <>
                <strong>Desde {usd(p.projectPrice)}</strong>
                <small>
                  Precio inicial del proyecto. Consulta el valor de cada
                  tipología.
                </small>
              </>
            )}
            {p.feed === "ryp" && (
              <small>
                Precio del promotor consultado el 12 dic 2026. Requiere
                confirmación manual.
              </small>
            )}
            {p.referencePrice && p.referenceUrl && (
              <>
                <a href={p.referenceUrl} target="_blank" rel="noreferrer">
                  Trivo · Desde {usd(p.referencePrice)}{" "}
                  <ExternalLink size={14} />
                </a>
                {p.referencePrice !== p.projectPrice && (
                  <small className="priceNotice">
                    Los precios difieren. Confirma la etapa, el metraje y la
                    vigencia con el promotor.
                  </small>
                )}
              </>
            )}
            {p.commercial && <p>{p.commercial}</p>}
            {p.sold && (
              <>
                <b>Vendido según el promotor</b>
                <strong>{p.sold}</strong>
                <small>
                  El promotor no indica la fecha de corte. Los porcentajes no
                  permiten calcular ventas mensuales.
                </small>
              </>
            )}
          </section>
        )}
        <button type="button" className="outline aq-link" onClick={analyze}>
          <TrendingUp />
          Ver absorción
        </button>
        <div className="line">
          <MapPin />
          <div>
            <b>{p.zone}</b>
            <p>
              {p.address !== p.zone ? p.address + " · " : ""}
              {p.canton || "Quito"}
            </p>
            {p.lat != null && p.lon != null ? (
              <a
                target="_blank"
                rel="noreferrer"
                href={
                  "https://www.google.com/maps/search/?api=1&query=" +
                  p.lat +
                  "," +
                  p.lon
                }
              >
                {p.lat.toFixed(5)}, {p.lon.toFixed(5)} <ExternalLink />
              </a>
            ) : (
              "Sin coordenadas"
            )}
            <small>Ubicación referencial · {p.precision}</small>
          </div>
        </div>
        <div className="line">
          <Database />
          <div>
            <b>{labels[p.feed]}</b>
            <p>{p.registration}</p>
            {p.source && (
              <a target="_blank" rel="noreferrer" href={p.source}>
                Consultar fuente <ExternalLink />
              </a>
            )}
            <small>
              {p.registration ? "Registro" : "Fecha de la ficha"} ·{" "}
              {showDate(p.asOf)}
            </small>
          </div>
        </div>
        {(p.brochure || p.otherSource) && (
          <div className="extraSources">
            {p.brochure && (
              <a href={p.brochure} target="_blank" rel="noreferrer">
                Folleto del proyecto <ExternalLink />
              </a>
            )}
            {p.otherSource && (
              <a href={p.otherSource} target="_blank" rel="noreferrer">
                Referencia adicional <ExternalLink />
              </a>
            )}
          </div>
        )}
        {linked.length > 0 && (
          <section className="linkedRecords">
            <h3>Registros VIS/VIP vinculados</h3>
            <p>
              Los precios declarados pueden corresponder a otras etapas, fechas
              o viviendas.
            </p>
            {linked.map((q) => (
              <button key={q.id} onClick={() => inspect(q)}>
                <b>{q.registration}</b>
                <span>
                  {showDate(q.asOf)}
                  {summarize(q).price
                    ? " · Desde " + usd(summarize(q).price!)
                    : ""}
                </span>
              </button>
            ))}
          </section>
        )}
        {p.note && <p className="remark">{p.note}</p>}
        {p.types.length > 0 && (
          <>
            <h3>{p.registration ? "Viviendas registradas" : "Tipologías"}</h3>
            <div className="typeTable">
              <table>
                <thead>
                  <tr>
                    <th>Tipo</th>
                    <th>Área</th>
                    <th>USD</th>
                    {p.registration && <th>Uds.</th>}
                  </tr>
                </thead>
                <tbody>
                  {p.types.map((t, i) => (
                    <tr key={i}>
                      <td>{rangeName(t)}</td>
                      <td>{surface(t)}</td>
                      <td>{t.price ? usd(t.price) : "—"}</td>
                      {p.registration && <td>{t.units || "—"}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {p.registration && (
          <p className="remark">
            Disponibilidad según el registro · {p.availability}. Las cantidades
            corresponden a viviendas registradas. Confirma el stock y los
            precios con el promotor.
          </p>
        )}
        {observe && (
          <button className="primary fill" onClick={observe}>
            <NotebookPen />
            Añadir observación
          </button>
        )}
        <h3>Historial de la ficha</h3>
        {reports.map((o) => (
          <div key={o.id} className="event">
            <b>
              {showDate(o.observed)} · {o.source}
            </b>
            <p>
              {[
                o.stage,
                o.model,
                o.price ? usd(o.price) : null,
                o.available !== undefined ? o.available + " disponibles" : null,
                o.lat !== undefined ? "Ubicación actualizada" : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p>{o.note}</p>
          </div>
        ))}
        {history.map((h) => (
          <details key={h.date + history.indexOf(h)} className="event">
            <summary>
              {showDate(h.date)} · {h.data.stage}
            </summary>
            <p>
              {h.data.name} · {h.data.address}
            </p>
            {[
              ...new Set(
                h.data.types.map((t) =>
                  [
                    rangeName(t),
                    surface(t),
                    t.price ? usd(t.price) : "",
                    t.units ? t.units + " uds." : "",
                  ]
                    .filter(Boolean)
                    .join(" · "),
                ),
              ),
            ].map((s) => (
              <small key={s}>{s}</small>
            ))}
            {h.data.projectPrice && (
              <small>Precio de portada · {usd(h.data.projectPrice)}</small>
            )}
            {h.data.referencePrice && (
              <small>Precio en Trivo · {usd(h.data.referencePrice)}</small>
            )}
            {h.data.commercial && <small>{h.data.commercial}</small>}
            {h.data.sold && (
              <small>Vendido según promotor · {h.data.sold}</small>
            )}
            {h.data.availability && (
              <small>Disponibilidad · {h.data.availability}</small>
            )}
          </details>
        ))}
        {error && <p>El historial no está disponible ahora.</p>}
      </div>
    </div>
  );
}
export function SourcePanel({
  projects,
  logs,
  loading,
  refresh,
  inspect,
}: {
  projects: Project[];
  logs: Sync[];
  loading: boolean;
  refresh?: () => void;
  inspect: (feed: Feed) => void;
}) {
  return (
    <div className="sources">
      <div className="between">
        <h2>Fuentes de datos</h2>
        {refresh && (
          <button className="primary" disabled={loading} onClick={refresh}>
            <RefreshCw className={loading ? "rotate" : ""} />
            {loading ? "Consultando…" : "Actualizar ahora"}
          </button>
        )}
      </div>
      <p>
        El sistema consulta {feeds.length} fuentes cuando el administrador abre
        la aplicación si pasaron 24 horas desde la última revisión. Solo guarda
        una nueva versión cuando detecta cambios. El inventario inicial se
        recopiló el 12 de diciembre de 2026. Los portafolios privados incluyen{" "}
        {feeds.length - 1} constructoras. Se revisan los campos indicados en
        cada fuente. Los metrajes, las fotos y los detalles complementarios
        requieren comprobación manual. En la vista general, las coincidencias
        verificadas con VIS/VIP se muestran dentro del proyecto. Consulta el
        registro para ver las fichas originales.
      </p>
      {(Object.keys(labels) as Feed[]).map((feed) => {
        const log = logs.find((l) => l.feed === feed),
          url = sources[feed as keyof typeof sources];
        const list = projects.filter((p) => p.feed === feed);
        if (!list.length && !url) return null;
        return (
          <article key={feed}>
            <div className="between">
              <h3>{labels[feed]}</h3>
              <button
                className="textBtn inspectSource"
                onClick={() => inspect(feed)}
              >
                Ver {list.length.toLocaleString("es-EC")} fichas
              </button>
            </div>
            <p>
              {
                {
                  registro:
                    "Quito y Rumiñahui. Una ficha por número de registro con coordenadas verificadas en la fuente. Incluye registros históricos, precios declarados y viviendas registradas. Un conjunto puede tener varios registros. VIS y VIP son segmentos de vivienda de interés social y público.",
                  alpha:
                    "Directorio del promotor. Se revisan nombres, direcciones y etapas. Las tipologías y ubicaciones se recopilaron de las fichas y del mapa inicial.",
                  uribe:
                    "Directorio residencial de Quito. Se revisan los proyectos y las categorías de obra. Las ubicaciones son aproximaciones al sector de la ficha.",
                  alvarez:
                    "Proyectos residenciales. Se revisan el precio de portada, el sector, las coordenadas y el plazo de entrega. Una entrega futura no confirma el inicio de obra.",
                  bentho:
                    "Se revisan el catálogo y las cifras de venta publicadas para cada proyecto. Se conserva la separación por torre o etapa. El promotor no indica la fecha de corte.",
                  eks: "Se revisan las categorías de venta y entrega de los proyectos residenciales. Los cruces de calles son referencias aproximadas.",
                  ryp: "El sitio del promotor no admite una lectura automática fiable. Sus seis precios se verificaron el 12 dic 2026. Se actualizan por separado cinco referencias de Trivo. Alcázar de Valencia requiere revisión manual.",
                  savec:
                    "Galería de proyectos entregados y presencia de Gerona en el catálogo. Los años corresponden a entregas y el mapa usa referencias de sector.",
                  baluarte:
                    "Se revisan direcciones y anuncios de entrega. Los importes de reserva se excluyen del precio de venta.",
                  brb: "Se revisan los avisos de reserva y entrega de las viviendas de Quito sur. Los puntos representan el sector. Amanda espera verificación de ubicación.",
                  local:
                    "Selección de proyectos con fuente individual y revisión manual. Las coordenadas por sector son orientativas.",
                  campo:
                    "Fichas creadas en esta aplicación. Las observaciones se conservan junto a los datos originales.",
                }[feed]
              }
            </p>
            {url && (
              <>
                <a href={url} target="_blank" rel="noreferrer">
                  {feed === "ryp"
                    ? "Abrir portafolio del promotor"
                    : "Abrir fuente"}{" "}
                  <ExternalLink />
                </a>
                <small>
                  {log?.success
                    ? (feed === "ryp"
                        ? "Última lectura de Trivo · "
                        : "Última lectura correcta · ") +
                      new Date(log.success).toLocaleString("es-EC", {
                        timeZone: "America/Guayaquil",
                      })
                    : "Versión inicial del 12 dic 2026"}
                </small>
                <p className={log?.status === "error" ? "warn" : ""}>
                  {loading
                    ? "Actualizando…"
                    : log?.message || "Lectura inicial"}
                </p>
              </>
            )}
          </article>
        );
      })}
      <h3>Cómo interpretar las cifras</h3>
      <p>
        Las etapas y precios reflejan lo publicado en cada fuente. Las unidades
        registradas y la disponibilidad declarada requieren confirmación antes
        de estimar ventas. Los estados ausentes en una nueva lectura se
        conservan para revisión. Las notas de campo tienen su propio historial.
      </p>
    </div>
  );
}
