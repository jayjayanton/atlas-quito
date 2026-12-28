import {selectComparables,readingsFor,offeredPrice,unitSamples,summarizeComparables,stageGroup} from "./benchmark-model.mjs";
import {applyLocationReview} from "./crossref-model.mjs";
const $=id=>document.getElementById(id),mk=(t,x,c)=>{const n=document.createElement(t);if(x!==undefined)n.textContent=x;if(c)n.className=c;return n};
const fmt=(v,d=2)=>typeof v==="number"&&Number.isFinite(v)?v.toLocaleString("es-EC",{maximumFractionDigits:d}):"—";
const usd=v=>typeof v==="number"&&Number.isFinite(v)?"$"+fmt(v,0):"—";
const stageColors={complete:"#006956",building:"#d78a38",plan:"#3479a9",unknown:"#87939a"};
const pct=v=>v===null?"—":fmt(v)+" %";
function link(label,url){try{const u=new URL(url);if(!["https:","http:"].includes(u.protocol))throw Error();const a=mk("a",label);a.href=u.href;a.target="_blank";a.rel="noopener noreferrer";return a}catch{return mk("span","Sin enlace publicado")}}
function metric(el,label,v){const card=mk("div",undefined,"metric");card.append(mk("strong",String(v)),mk("span",label));el.append(card)}
function csvCell(v){let s=String(v??"");if(/^[=+@]/.test(s)||s.startsWith("-")&&!Number.isFinite(Number(s)))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
function save(name,head,rows){const url=URL.createObjectURL(new Blob(["\ufeff"+[head,...rows].map(r=>r.map(csvCell).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));const a=mk("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
async function readJson(url,wait=15000){const c=new AbortController(),timer=setTimeout(()=>c.abort(),wait);try{const r=await fetch(url,{signal:c.signal,credentials:"omit"});if(!r.ok)throw Error("HTTP "+r.status);return await r.json()}finally{clearTimeout(timer)}}
function cutLabel(c){return [c.phase||"Proyecto",c.model,c.source,c.observed].filter(Boolean).join(" · ")}
export function initBenchmarks({map,initial}){
 let focus=initial,focusName="Centro de consulta",catalog=null,records={buildings:[],units:[],retrieved:""},origin="",rows=[],samples=[],chosen="",limit=25,benchOverlay=L.layerGroup(),benchVisible=false,loading=true;
 const fields=["benchRadius","benchStage","benchDeveloper","benchScope","benchBeds","unitProject","unitLevel"];
 function filters(){return{stage:$("benchStage").value,developer:$("benchDeveloper").value,source:$("benchScope").value,beds:$("benchBeds").value,unitBedsIds:records.units.filter(u=>u.beds===Number($("benchBeds").value)).map(u=>u.project)}}
 function sourceStatus(){return origin+(records.retrieved?" · Referentes documentales consultados "+records.retrieved:" · Faltan fichas arquitectónicas adicionales.")}
 function verticalUrl(project=""){const q=new URLSearchParams({lat:focus.lat,lon:focus.lon,radius:$("benchRadius").value,beds:$("benchBeds").value});if(project)q.set("project",project);return "./arquitectura.html?"+q.toString()}
 function describe(p){return readingsFor(p,catalog?.cuts||[],catalog?.market||[])}
 function readingLines(p,kind){
 const d=describe(p),container=mk("div",undefined,"bench-signals");
 if(kind==="sold"){
 for(const c of d.readings.filter(c=>c.sold!==null||c.conflict)){
 const t=mk("div");t.append(mk("b",c.conflict?"Conflicto de lecturas":pct(c.sold)+" vendido"),mk("small",cutLabel(c)));
 if(c.sold!==null)t.append(mk("small","Remanente no confirmado: "+pct(c.unconfirmedRemainder)));
 if(c.velocity!==null)t.append(mk("small",fmt(c.velocity)+" ventas/30 días (cortes compatibles)"));container.append(t)}
 }else{
 for(const c of d.readings.filter(c=>c.open!==null)){const t=mk("div");t.append(mk("b",fmt(c.open,0)+" disponibles"+(c.openPct!==null?" · "+pct(c.openPct):" · sin porcentaje")),mk("small",cutLabel(c)));container.append(t)}
 if(d.listed!==null)container.append(mk("div",d.listed+" unidades anunciadas · "+d.listedDate));
 if(d.status&&d.status!=="Por verificar")container.append(mk("small",d.status+(d.statusDate?" · "+d.statusDate:" · sin fecha específica")));if(d.contradiction)container.append(mk("b",d.contradiction,"bench-warning"));
 }
 if(!container.childElementCount)container.append(mk("span","Sin evidencia publicada","muted"));return container
 }
 function refreshMap(){
 benchOverlay.clearLayers();if(!benchVisible||!focus||!Number.isFinite(focus.lat)||!Number.isFinite(focus.lon))return;
 L.circle([focus.lat,focus.lon],{radius:Number($("benchRadius").value),color:"#3479a9",weight:2,fill:false,dashArray:"7 4",interactive:false}).addTo(benchOverlay);
 for(const p of rows){const dot=L.circleMarker([p.lat,p.lon],{radius:5,weight:1,color:"#fff",fillColor:stageColors[stageGroup(p.stage)],fillOpacity:.9,bubblingMouseEvents:false});dot.bindTooltip(mk("span",p.name+" · "+p.stage));dot.on("click",()=>{chosen=p.id;renderDetail(p);$("benchDetail").scrollIntoView({behavior:"smooth",block:"center"})});dot.addTo(benchOverlay)}
 }
 function renderDetail(p){
 $("benchDetail").hidden=!p;if(!p)return;
 $("benchDetailTitle").textContent=p.name+" · "+p.developer;const b=$("benchDetailBody");b.replaceChildren();
 b.append(mk("p",p.zone+" · "+p.stage+" · "+fmt(p.distance/1000)+" km · precisión: "+(p.precision||"sin confirmar")+(p.asOf?" · fecha ficha "+p.asOf:"")));
 const sources=mk("div",undefined,"bench-actions");sources.append(link("Ficha de origen ↗",p.source));const vertical=mk("a","Analizar arquitectura y niveles ↗");vertical.href=verticalUrl(p.id);sources.append(vertical);if(p.brochure)sources.append(link("Folleto ↗",p.brochure));if(p.referenceUrl)sources.append(link("Referencia comercial ↗",p.referenceUrl));b.append(sources);
 const arc=records.buildings.filter(a=>a.project===p.id);
 if(arc.length){for(const a of arc){const e=mk("div",undefined,"bench-arch");e.append(mk("b",a.label+" · "+a.sourceType));const nums=[a.levels!=null?a.levels+" niveles (sin homologar)":null,a.above!=null?a.above+" pisos según fuente":null,a.below!=null?a.below+" subsuelos":null,a.residences!=null?a.residences+" residencias":null,a.completion!=null?"Finalización: "+a.completion:null].filter(Boolean);if(nums.length)e.append(mk("p",nums.join(" · ")));e.append(mk("p",a.description));if(a.levelsNote)e.append(mk("small",a.levelsNote));e.append(link("Documento de respaldo ↗",a.source));if(a.secondarySource){e.append(mk("p",a.secondaryNote),link("Segunda fuente ↗",a.secondarySource))}b.append(e)}}else b.append(mk("p","No se ha documentado la distribución vertical de este proyecto. Revisar folleto, planos y secciones.", "muted"));
 const typ=(p.types||[]).filter(t=>filters().beds==="all"||t.beds===Number(filters().beds));
 if(typ.length){const heading=mk("h3","Tipologías registradas");const ul=mk("ul");for(const t of typ)ul.append(mk("li",[t.label,t.beds!=null?t.beds+" dorm.":null,t.min!=null?fmt(t.min)+(t.max&&t.max!==t.min?"–"+fmt(t.max):"")+" m²":null,t.price!=null?usd(t.price):null].filter(Boolean).join(" · ")));b.append(heading,ul)}
 const u=records.units.filter(u=>u.project===p.id);
 if(u.length){const button=mk("button","Ver "+u.length+" muestras por nivel","secondary");button.onclick=()=>{$("unitProject").value=p.id;renderUnits();$("unitProject").scrollIntoView({behavior:"smooth",block:"center"})};b.append(button)}
 b.append(mk("p","Cotas de calle y vivienda: no verificadas. No se infiere viabilidad de subsuelos por la altura nominal.", "muted"));
 }
 function renderUnits(){
 const ids=new Set(rows.map(p=>p.id)),withUnits=new Set(records.units.filter(u=>ids.has(u.project)).map(u=>u.project)),sel=$("unitProject"),prev=sel.value;
 sel.replaceChildren(mk("option","Todos los comparables"));sel.options[0].value="all";
 for(const p of rows.filter(p=>withUnits.has(p.id))){const o=mk("option",p.name);o.value=p.id;sel.append(o)}
 if([...sel.options].some(o=>o.value===prev))sel.value=prev;
 samples=unitSamples(records.units,rows,{group:$("unitLevel").value,beds:filters().beds,project:sel.value});
 const d=$("unitSummary");d.replaceChildren();metric(d,"Muestras anunciadas",samples.length);metric(d,"Planta baja",samples.filter(u=>u.group==="ground").length);metric(d,"Pisos superiores",samples.filter(u=>u.group==="upper").length);metric(d,"Subsuelo habitable verificado",samples.filter(u=>u.group==="below").length);
 const body=$("unitRows");body.replaceChildren();
 for(const u of samples){const p=rows.find(p=>p.id===u.project),tr=mk("tr"),src=mk("td");src.append(link((u.sourceType||"Portal")+" ↗",u.source),mk("small",records.retrieved+" · consulta de fuente indexada"));
 const name=mk("td",p.name+(u.block?" · "+u.block:""));if(typeof u.lat==="number"&&typeof u.lon==="number")name.append(mk("small","Punto fuente: "+fmt(u.lat,5)+", "+fmt(u.lon,5)));tr.append(name,mk("td",u.floor),mk("td",fmt(u.beds,0)),mk("td",fmt(u.construction)),mk("td",fmt(u.area)),mk("td",fmt(u.outdoor)),mk("td",usd(u.price)),mk("td",u.parking||"No consta"),src);body.append(tr)}
 $("unitNote").textContent=samples.length?"Referencias sintéticas de captura (no identificadores de unidad salvo cuando la fuente los publica). Valores anunciados; no se verificó vigencia ni cota de calle. Las superficies de construcción pueden estar redondeadas. Los filtros espaciales usan la ficha de proyecto, no el punto de cada bloque.":"Sin muestras por piso con estos filtros. Cambia el centro, aumenta el radio o elige otro nivel; no implica falta de departamentos.";
 $("unitExport").disabled=!samples.length;
 }
 function render(){
 $("openVertical").href=verticalUrl();
 $("benchLocation").textContent=focusName+" · "+fmt(focus.lat,6)+", "+fmt(focus.lon,6)+" · radio "+Number($("benchRadius").value)/1000+" km";
 if(!catalog){$("benchStatus").textContent=loading?"Cargando catálogo público…":"Inventario no disponible.";return}
 rows=selectComparables(catalog.projects,focus,Number($("benchRadius").value),filters());
 const totals=summarizeComparables(rows,catalog.market||[],catalog.cuts||[],records.buildings,records.units);
 $("benchStatus").textContent=sourceStatus();const d=$("benchMetrics");d.replaceChildren();
 metric(d,"Fichas comparables",totals.count);metric(d,"Promotores distintos",totals.developers);metric(d,"Terminadas / entregadas",totals.stages.complete);metric(d,"En obra / acabados",totals.stages.building);metric(d,"Planificadas",totals.stages.plan);metric(d,"Etapa por verificar",totals.stages.unknown);metric(d,"Con % vendido publicado",totals.sold);metric(d,"Con % disponible documentado",totals.available);metric(d,"Con muestras por nivel",totals.samples);
 const body=$("benchRows");body.replaceChildren();
 for(const p of rows.slice(0,limit)){
 const tr=mk("tr"),name=mk("td"),button=mk("button",p.name);button.onclick=()=>{chosen=p.id;renderDetail(p);$("benchDetail").scrollIntoView({behavior:"smooth",block:"center"})};name.append(button,mk("small",p.developer),link("Fuente ↗",p.source));
 const status=mk("td",p.stage),dot=mk("span",undefined,"bench-dot");dot.style.background=stageColors[stageGroup(p.stage)];status.prepend(dot);status.append(mk("small",p.zone+" · "+(p.precision||"sin precisión")));
 const sold=mk("td"),offer=mk("td"),arch=mk("td");sold.append(readingLines(p,"sold"));offer.append(readingLines(p,"open"));
 const a=records.buildings.some(a=>a.project===p.id),u=records.units.filter(u=>u.project===p.id).length;arch.textContent=a||u?(a?"Documento":"")+(a&&u?" · ":"")+(u?u+" muestras por piso":""):"Sin ficha vertical";
 const price=mk("td",usd(offeredPrice(p,filters().beds)));price.append(mk("small",p.asOf||"Sin fecha individual"));
 tr.append(name,mk("td",fmt(p.distance/1000)+" km"),status,sold,offer,price,arch);body.append(tr)}
 $("benchCount").textContent=rows.length?"Mostrando "+Math.min(rows.length,limit)+" de "+rows.length+" fichas ordenadas por distancia.":"No hay fichas comparables con los filtros aplicados.";
 $("benchMore").hidden=rows.length<=limit;$("benchExport").disabled=!rows.length;
 const p=rows.find(p=>p.id===chosen);renderDetail(p);
 renderUnits();refreshMap();
 }
 function setFocus(p,label="Centro de consulta"){if(!p||!Number.isFinite(p.lat)||!Number.isFinite(p.lon))return;focus={lat:p.lat,lon:p.lon};focusName=label;chosen="";limit=25;render()}
 for(const f of fields){$(f).addEventListener("change",()=>{if(f==="unitProject"||f==="unitLevel")renderUnits();else{limit=25;chosen="";render()}})}
 $("benchMore").onclick=()=>{limit+=25;render()};
 $("showBenchMap").onclick=()=>{benchVisible=!benchVisible;$("showBenchMap").textContent=benchVisible?"Ocultar comparables del mapa":"Ver comparables en mapa";if(benchVisible){benchOverlay.addTo(map);refreshMap();map.fitBounds(L.latLng(focus.lat,focus.lon).toBounds(Number($("benchRadius").value)*2.2));$("map").scrollIntoView({behavior:"smooth",block:"center"})}else benchOverlay.remove()};
 $("benchExport").onclick=()=>{
 const header=["proyecto_id","proyecto","promotor","sector","lat","lon","precision","etapa","distancia_m","fuente_ficha","fecha_ficha","precio_desde_usd","tipo_medicion","torre_etapa","tipologia","fuente_medicion","fecha_medicion","vendido_pct_declarado","remanente_no_confirmado_pct","disponibles_unidades","disponibles_pct_documentado","ventas_30_dias_cortes_compatibles","conflicto","discrepancia_comercial","unidades_anunciadas","fecha_unidades_anunciadas","estado_comercial","fecha_estado","fuente_catalogo","referencia_lat","referencia_lon","radio_m"];
 const data=rows.flatMap(p=>{const r=describe(p);return (r.readings.length?r.readings:[null]).map(c=>[p.id,p.name,p.developer,p.zone,p.lat,p.lon,p.precision,p.stage,p.distance.toFixed(1),p.source,p.asOf,offeredPrice(p,filters().beds),c?.kind,c?.phase,c?.model,c?.source,c?.observed,c?.sold,c?.unconfirmedRemainder,c?.open,c?.openPct,c?.velocity,c?.conflict,r.contradiction,r.listed,r.listedDate,r.status,r.statusDate,origin,focus.lat,focus.lon,$("benchRadius").value])});
 save("Atlas-Quito-Comparables.csv",header,data)};
 $("unitExport").onclick=()=>save("Atlas-Quito-Muestras-Verticales.csv",["proyecto_id","bloque","referencia_captura","planta_anunciada","grupo","dormitorios","construccion_m2","area_anunciada_m2","terraza_jardin_m2","precio_pedido_usd","parqueo","fuente","tipo_fuente","lat_punto_fuente","lon_punto_fuente","fecha_consulta_indice","cota_calle_verificada","disponibilidad_actual_verificada"],samples.map(u=>[u.project,u.block,u.ref,u.floor,u.group,u.beds,u.construction,u.area,u.outdoor,u.price,u.parking,u.source,u.sourceType||"Portal inmobiliario",u.lat,u.lon,u.observedDate||records.retrieved,"No","No"]));
 (async()=>{
 const [live,docs]=await Promise.allSettled([readJson("https://atlas-quito-inmobiliario.sleek-buddy-0300.chatgpt.site/api/catalog",9000),readJson("./benchmark-data.json?v=2026-12-28-crossref",8000)]);
 if(docs.status==="fulfilled"&&Array.isArray(docs.value.buildings)&&Array.isArray(docs.value.units))records=docs.value;
 try{if(live.status==="fulfilled"&&live.value.canEdit===false&&live.value.projects?.length&&!(live.value.reports?.length)){catalog=live.value;origin="Catálogo público en línea · fechas individuales según fuente";}else throw Error()}
 catch{try{catalog=await readJson("./inventory.json");origin="Copia pública del 12/12/2026 (no disponibilidad en tiempo real)";}catch{catalog=null}}
 loading=false;if(catalog){catalog={...catalog,projects:applyLocationReview(catalog.projects,records.locationReview)};for(const dev of [...new Set(catalog.projects.map(p=>p.developer).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"es"))){const option=mk("option",dev);option.value=dev;$("benchDeveloper").append(option)}}render()
 })();
 return {setFocus};
}
