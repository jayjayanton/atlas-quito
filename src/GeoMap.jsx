
import { useEffect, useRef, useState } from "react";
import {
  Plus,
  Minus,
  Scan,
  Map,
  Satellite,
  Maximize,
  Minimize,
  Check,
  LocateFixed,
} from "lucide-react";
import { stageGroup } from "./lib/catalog";

let lib;
function loadMap() {
  if (!lib)
    lib = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "./lib/leaflet.js";
      script.onload = () => resolve(window.L);
      script.onerror = reject;
      document.head.appendChild(script);
    });
  return lib;
}
const inMap = (p) => p.lat !== null && p.lon !== null;
const coordinates = (p) => [p.lat, p.lon];
function clusters(map, projects) {
  const result = [];
  const dist =
    map.getZoom() >= 14
      ? 48
      : map.getZoom() >= 13
        ? 57
        : map.getSize().x < 560
          ? 49
          : 69;
  const visible = map.getBounds().pad(0.12);
  for (const p of projects) {
    if (!inMap(p) || !visible.contains(coordinates(p))) continue;
    const point = map.latLngToContainerPoint(coordinates(p));
    let group = result.find((g) => g.anchor.distanceTo(point) < dist);
    if (!group) {
      group = { anchor: point, items: [], x: 0, y: 0 };
      result.push(group);
    }
    group.items.push(p);
    group.x += p.lon;
    group.y += p.lat;
  }
  return result;
}
function bounds(map) {
  const b = map.getBounds();
  return [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()];
}
export default function GeoMap({
  items,
  selected,
  onSelect,
  onGroup,
  onBounds,
  area,
  clearArea,
  wide,
  setWide,
  hover,
}) {
  const root = useRef(),
    instance = useRef(),
    layer = useRef(),
    markers = useRef(),
    callbacks = useRef();
  callbacks.current = { onSelect, onGroup, onBounds, area };
  const [ready, setReady] = useState(false),
    [sat, setSat] = useState(false),
    [bad, setBad] = useState(false);
  const [revision, repaint] = useState(0);
  useEffect(() => {
    let active = true,
      observer;
    loadMap()
      .then((L) => {
        if (!active) return;
        const m = L.map(root.current, {
          zoomControl: false,
          attributionControl: false,
          minZoom: 10.5,
          maxZoom: 18,
          zoomSnap: 0.25,
          zoomDelta: 1,
          preferCanvas: true,
          maxBounds: [
            [-0.64, -78.97],
            [0.345, -77.99],
          ],
          maxBoundsViscosity: 0.9,
          scrollWheelZoom: true,
        });
        instance.current = m;
        m.createPane("backgroundMap").style.zIndex = "160";
        L.imageOverlay(
          "./quito-region.webp",
          [
            [-0.7031073524364867, -79.1015625],
            [0.3515602939922723, -77.87109375],
          ],
          { pane: "backgroundMap" },
        ).addTo(m);
        const core = L.imageOverlay(
          "./quito-base.webp",
          [
            [-0.5273363048115138, -78.75],
            [0.08789059053082508, -78.134765625],
          ],
          { pane: "backgroundMap" },
        ).addTo(m);
        m.setView([-0.19, -78.457], m.getSize().x < 520 ? 11.25 : 11.75);
        markers.current = L.layerGroup().addTo(m);
        m.on("moveend resize", () => {
          core.setOpacity(m.getZoom() >= 11.25 ? 1 : 0);
          repaint((x) => x + 1);
          if (callbacks.current.area) callbacks.current.onBounds(bounds(m));
        });
        observer = new ResizeObserver(() => m.invalidateSize({ pan: false }));
        observer.observe(root.current);
        setReady(true);
      })
      .catch(() => setBad(true));
    return () => {
      active = false;
      observer?.disconnect();
      instance.current?.remove();
      instance.current = null;
    };
  }, []);
  useEffect(() => {
    const m = instance.current;
    if (!ready || !m) return;
    const L = window.L;
    if (layer.current) layer.current.remove();
    setBad(false);
    const tiles = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/" +
        (sat ? "World_Imagery" : "World_Topo_Map") +
        "/MapServer/tile/{z}/{y}/{x}",
      { minZoom: sat ? 10 : 13, maxZoom: 18, keepBuffer: 1 },
    );
    let ok = 0,
      errors = 0;
    tiles.on("tileload", () => {
      ok++;
      setBad(false);
    });
    tiles.on("tileerror", () => {
      if (++errors > 2 && !ok) setBad(true);
    });
    layer.current = tiles.addTo(m);
    return () => {
      tiles.off();
      tiles.remove();
    };
  }, [sat, ready]);
  const fit = (data) => {
    const map = instance.current;
    if (!map) return;
    const coords = data.filter(inMap).map(coordinates);
    if (!coords.length) return;
    map.fitBounds(coords, { padding: [48, 66], maxZoom: 15, animate: false });
  };
  useEffect(() => {
    if (!ready || !instance.current) return;
    if (selected && inMap(selected))
      instance.current.setView(
        coordinates(selected),
        Math.max(14.75, instance.current.getZoom()),
        { animate: false },
      );
    else if (!area) {
      if (items.length >= 800)
        instance.current.setView(
          [-0.19, -78.457],
          instance.current.getSize().x < 520 ? 11.25 : 11.75,
          { animate: false },
        );
      else fit(items);
    }
  }, [ready, items, selected]);
  useEffect(() => {
    if (!ready) return;
    const map = instance.current,
      L = window.L;
    markers.current.clearLayers();
    const groups = clusters(
      map,
      selected ? items.filter((x) => x.id !== selected.id) : items,
    );
    if (selected && inMap(selected))
      groups.push({ items: [selected], x: selected.lon, y: selected.lat });
    for (const g of groups) {
      const n = g.items.length,
        first = g.items[0],
        single = n === 1;
      const highlight = g.items.some(
        (p) => p.id === hover || p.id === selected?.id,
      );
      const size = single ? 30 : n >= 60 ? 46 : n >= 15 ? 40 : 35;
      const kind = single ? "point " + stageGroup(first.stage) : "group";
      const icon = L.divIcon({
        className: "mark " + kind + (highlight ? " highlight" : ""),
        html: single ? "<span></span>" : String(n),
        iconSize: [size, size],
        iconAnchor: [size / 2, single ? size : size / 2],
      });
      const m = L.marker([g.y / n, g.x / n], {
        icon,
        keyboard: true,
        title: single ? first.name : n + " fichas",
        zIndexOffset: highlight ? 1500 : 0,
      }).addTo(markers.current);
      if (single) {
        const label = document.createElement("span");
        label.textContent = first.name + " · " + first.stage;
        m.bindTooltip(label, { offset: [0, -27], direction: "top" });
      }
      m.on("click", () => {
        if (single) return callbacks.current.onSelect(first);
        const extent = L.latLngBounds(g.items.map(coordinates));
        if (
          map.getZoom() >= 17 ||
          extent.getNorthEast().distanceTo(extent.getSouthWest()) < 12
        )
          return callbacks.current.onGroup(g.items);
        const next = Math.min(
          18,
          Math.max(
            map.getZoom() + 1,
            map.getBoundsZoom(extent, false, [96, 150]),
          ),
        );
        map.setView(extent.getCenter(), next);
      });
    }
  }, [items, ready, revision, selected, hover]);
  return (
    <section
      className={"mapArea" + (wide ? " wide" : "")}
      aria-label="Mapa de Quito"
    >
      <div ref={root} className="geo" />
      <div className="mapBar">
        <div className="mapstyle floating">
          <button className={!sat ? "on" : ""} onClick={() => setSat(false)}>
            <Map />
            Mapa
          </button>
          <button className={sat ? "on" : ""} onClick={() => setSat(true)}>
            <Satellite />
            Satélite
          </button>
        </div>
        <button
          className={"floating region" + (area ? " active" : "")}
          onClick={() => {
            if (area) clearArea();
            else if (instance.current) onBounds(bounds(instance.current));
          }}
        >
          {area ? <Check /> : <Scan />}Solo área visible
        </button>
      </div>
      <div className="zoom">
        <button
          className="floating fullscreen"
          aria-label="Alternar pantalla completa"
          onClick={() => setWide(!wide)}
        >
          {wide ? <Minimize /> : <Maximize />}
        </button>
        <div className="floating">
          <button
            aria-label="Acercar"
            onClick={() => instance.current?.zoomIn()}
          >
            <Plus />
          </button>
          <button
            aria-label="Alejar"
            onClick={() => instance.current?.zoomOut()}
          >
            <Minus />
          </button>
        </div>
        <button
          className="floating"
          title="Encuadrar resultados"
          aria-label="Encuadrar resultados"
          onClick={() => fit(items)}
        >
          <LocateFixed />
        </button>
      </div>
      {bad && (sat || instance.current?.getZoom() >= 12.75) && (
        <div className="maperror">
          Capa externa sin respuesta. Se muestra el mapa local.
        </div>
      )}
      <div className="legend floating">
        <span>
          <i className="dot building" />
          En obra
        </span>
        <span>
          <i className="dot complete" />
          Finalizado
        </span>
        <span>
          <i className="dot plan" />
          Proyectado
        </span>
        <span>
          <i className="dot unknown" />
          Por verificar
        </span>
      </div>
      <div className="credits">
        <a href="https://openfreemap.org" target="_blank" rel="noreferrer">
          OpenFreeMap
        </a>{" "}
        · © OpenMapTiles ·{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © OpenStreetMap
        </a>{" "}
        ·{" "}
        <a
          href="https://registry.opendata.aws/terrain-tiles/"
          target="_blank"
          rel="noreferrer"
        >
          Mapzen/USGS
        </a>
        {(sat || instance.current?.getZoom() >= 12.75) &&
          " · Esri y colaboradores"}
      </div>
    </section>
  );
}
