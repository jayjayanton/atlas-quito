
import { useState } from "react";
import { Calculator } from "lucide-react";
import type { Cut } from "./lib/absorption";
import { analyze } from "./lib/absorption";
import { Modal } from "./panels";

export const num = (n: number) =>
  n.toLocaleString("es-EC", { maximumFractionDigits: 2 });
export const signed = (n: number) => (n > 0 ? "+" : "") + num(n);
export const scope = (c: Cut) =>
  [c.phase, c.model].filter(Boolean).join(" · ") || "Proyecto completo";
export const types = {
  sales: "Ventas acumuladas",
  percent: "Porcentaje vendido",
  available: "Disponibilidad",
};
export const origin = (c: Cut) =>
  c.origin === "catalog"
    ? "Catálogo web"
    : c.origin === "report"
      ? "Observación de campo"
      : "Corte manual";
export const displayValue = (c: Cut) =>
  num(c.value) +
  (c.kind === "percent"
    ? " %"
    : c.kind === "available"
      ? " disp."
      : " vendidas");
export function Method({ close }: { close: () => void }) {
  const [a, set] = useState(["40", "10", "16", "45", "24"]);
  const [total, first, last, days, stock] = a.map(Number);
  const sample: Cut = {
    project: "demo",
    id: "1",
    observed: "2020-01-01",
    source: "Ejemplo",
    phase: "",
    model: "Suite",
    kind: "sales",
    origin: "manual",
    total,
    value: first,
    note: "",
  };
  const valid =
    a.every(
      (v, i) =>
        v !== "" &&
        Number.isInteger(+v) &&
        +v >= 0 &&
        +v <= (i === 3 ? 3650 : 1e6),
    ) &&
    total >= Math.max(1, first, last + stock) &&
    days > 0;
  const example = valid
    ? analyze([
        sample,
        {
          ...sample,
          id: "2",
          observed: new Date(Date.parse(sample.observed) + days * 86400000)
            .toISOString()
            .slice(0, 10),
          value: last,
          available: stock,
        },
      ])
    : null;
  return (
    <Modal title="Cómo se calcula la absorción" close={close}>
      <div className="aq-method">
        <p>
          Se comparan dos cortes de ventas netas acumuladas con el mismo
          proyecto, etapa, tipología, fuente y total ofertado.
        </p>
        <h3>
          <Calculator /> Ejemplo interactivo
        </h3>
        <p>
          Modifica las cifras de un conjunto ficticio de suites. El ejemplo
          queda fuera del inventario y del CSV.
        </p>
        <div className="entry aq-sample">
          {[
            "Unidades ofertadas",
            "Vendidas al inicio",
            "Vendidas al cierre",
            "Días entre cortes",
            "Disponibles al cierre",
          ].map((l, i) => (
            <label key={l}>
              {l}
              <input
                type="number"
                min={i === 3 || i === 0 ? 1 : 0}
                value={a[i]}
                onChange={(e) =>
                  set(a.map((v, j) => (i === j ? e.target.value : v)))
                }
              />
            </label>
          ))}
        </div>
        {example ? (
          <div className="aq-example">
            <span>
              <strong>{num(example.rate!)} uds.</strong>por 30 días
            </span>
            <span>
              <strong>{num(example.absorption!)} %</strong>de la oferta
            </span>
            <span>
              <strong>
                {example.supply == null ? "—" : num(example.supply)}
              </strong>
              meses de stock
            </span>
          </div>
        ) : (
          <p className="aq-warning">
            Revisa las cantidades, los días y el total ofertado.
          </p>
        )}
        <p>
          <b>Ritmo neto.</b> La diferencia de ventas acumuladas se multiplica
          por 30 y se divide entre los días transcurridos. Las bajas pueden
          reflejar anulaciones o correcciones.
        </p>
        <p>
          <b>Absorción mensual.</b> El ritmo neto se divide entre el total
          ofertado y se expresa en porcentaje. Los resultados usan meses de 30
          días.
        </p>
        <p>
          <b>Meses de inventario.</b> Se divide el saldo disponible declarado al
          cierre entre el ritmo positivo. La estimación supone que el ritmo se
          mantiene.
        </p>
        <p>
          <b>Catálogo y disponibilidad.</b> La fecha de consulta puede diferir
          de la fecha real de las ventas. Los porcentajes se comparan en puntos
          porcentuales (pp). Una caída de disponibilidad por sí sola no
          demuestra una venta.
        </p>
        <p>
          Cada serie se analiza por separado. Compara intervalos similares y
          evita sumar el edificio con sus torres o tipologías.
        </p>
      </div>
    </Modal>
  );
}
