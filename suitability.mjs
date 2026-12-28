import {initBenchmarks} from "./benchmark-ui.mjs?v=crossreference3";
import {criteria,validPoint,offsets,shift,makeGrid,parseOSM,evaluate,terrain,economics} from "./suitability-model.mjs";
const $=id=>document.getElementById(id), num=id=>$(id).value.trim()===""?NaN:Number($(id).value),
 fmt=(n,d=1)=>Number.isFinite(n)?n.toLocaleString("es-EC",{maximumFractionDigits:d,minimumFractionDigits:0}):"—",
 val=(n,d=1)=>Number.isFinite(n)?n.toFixed(d):"—", money=n=>Number.isFinite(n)?"USD "+fmt(n,2):"—";
const mk=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
function metric(container,label,value){const e=mk("div",undefined,"metric");e.append(mk("strong",value),mk("span",label));container.append(e)}
function color(s){return s>=80?"#076956":s>=60?"#8abf85":s>=40?"#e8a044":"#b23c45"}
const weights=Object.fromEntries(criteria.map(c=>[c.key,c.weight]));
for(const c of criteria){const label=mk("label",c.label,"weight"),input=mk("input");input.type="number";input.min="0";input.max="100";input.step="1";input.value=c.weight;input.setAttribute("aria-label","Peso de "+c.label);label.append(input);$("weights").append(label);input.addEventListener("input",()=>{weights[c.key]=Math.min(100,Math.max(0,Number(input.value)||0));if(resultData)renderResults()})}
const map=L.map("map",{minZoom:10,maxZoom:18}).setView([-0.190,-78.484],12);
map.createPane("backgroundMap").style.zIndex="160";
L.imageOverlay("./quito-region.webp",[[-0.7031073524364867,-79.1015625],[0.3515602939922723,-77.87109375]],{pane:"backgroundMap",attribution:"Base de referencia Atlas Quito"}).addTo(map);
L.imageOverlay("./quito-base.webp",[[-0.5273363048115138,-78.75],[0.08789059053082508,-78.134765625]],{pane:"backgroundMap"}).addTo(map);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
const marker=L.circleMarker([-0.19,-78.484],{radius:9,color:"#fff",weight:3,fillColor:"#163c61",fillOpacity:1}).addTo(map).bindTooltip("Centro de consulta");
const gridLayer=L.layerGroup().addTo(map),boundary=L.layerGroup().addTo(map),projectLayer=L.layerGroup();
let resultData=null,rows=[],choice="center",run=0,busy=false,abort=null,projectRecords=[];
function clear(message){run++;abort?.abort();abort=null;busy=false;resultData=null;rows=[];choice="center";gridLayer.clearLayers();boundary.clearLayers();$("results").hidden=true;$("calculate").disabled=false;$("status").textContent=message||"Parámetros modificados. Calcula de nuevo."}
function center(){return {lat:num("lat"),lon:num("lon")}}
const benchmark=initBenchmarks({map,initial:center()});
function inQuito(p){return validPoint(p)&&p.lat>=-0.65&&p.lat<=0.25&&p.lon>=-78.9&&p.lon<=-78.05}
function updateCenter(p,pan=false){if(!validPoint(p))return;$("confirmFile").checked=false;$("lat").value=p.lat.toFixed(6);$("lon").value=p.lon.toFixed(6);marker.setLatLng([p.lat,p.lon]);if(pan)map.setView([p.lat,p.lon],Math.max(12,map.getZoom()));benchmark.setFocus(p);clear()}
map.on("click",e=>{$("project").value="";updateCenter({lat:e.latlng.lat,lon:e.latlng.lng})});
for(const id of ["lat","lon","study","services","road"]){$(id).addEventListener("change",()=>{$("confirmFile").checked=false;if(["lat","lon"].includes(id)){const p=center();$("project").value="";if(validPoint(p)){marker.setLatLng([p.lat,p.lon]);map.panTo([p.lat,p.lon]);benchmark.setFocus(p)}}clear()})}
(async()=>{try{const res=await fetch("./inventory.json");if(!res.ok)throw Error();const {projects}=await res.json();projectRecords=projects.filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&inQuito(p)).sort((a,b)=>a.name.localeCompare(b.name,"es"));for(let i=0;i<projectRecords.length;i++){const p=projectRecords[i],option=mk("option",p.name+" · "+(p.zone||"")+" ("+(p.precision||"precisión sin confirmar")+")");option.value=String(i);$("project").append(option);const dot=L.circleMarker([p.lat,p.lon],{radius:4,weight:1,color:"#fff",fillColor:"#163c61",fillOpacity:.85,bubblingMouseEvents:false});dot.bindTooltip(mk("span",p.name+" · "+(p.zone||"")));dot.on("click",()=>{$("project").value=String(i);updateCenter({lat:p.lat,lon:p.lon},true)});projectLayer.addLayer(dot)}}catch{$("project").options[0].textContent="Inventario no disponible; marca un punto"}})();
$("showProjects").addEventListener("change",()=>{$("showProjects").checked?projectLayer.addTo(map):projectLayer.remove()});
$("project").addEventListener("change",()=>{if($("project").value!==""){const p=projectRecords[Number($("project").value)];updateCenter({lat:p.lat,lon:p.lon},true)}});
function bbox(p,extent){const sw=shift(p,-extent,-extent),ne=shift(p,extent,extent);return [sw.lat,sw.lon,ne.lat,ne.lon].map(v=>v.toFixed(6)).join(",")}
function queryUrl(p,study,service,road){return "https://overpass.private.coffee/api/interpreter?data="+encodeURIComponent(query(p,study+Math.max(service,road)+600))}
function query(p,extent){const b=bbox(p,extent);return `[out:json][timeout:45];way["highway"~"^(motorway|trunk|primary|secondary)(_link)?$"](${b});out geom; (nwr["amenity"="school"](${b});nwr["amenity"="hospital"](${b});nwr["healthcare"="hospital"](${b});nwr["shop"="mall"](${b});nwr["place"~"^(city|town|village|suburb)$"](${b});nwr["tourism"~"^(attraction|museum|viewpoint|theme_park|zoo)$"](${b}););out center;`}
$("calculate").addEventListener("click",async()=>{
 const p=center(),study=num("study"),service=num("services"),road=num("road");
 if(!inQuito(p)){$("status").textContent="Introduce coordenadas dentro del área de estudio de Quito y sus valles.";return}
 if(!criteria.some(c=>weights[c.key]>0)){$("status").textContent="Activa al menos un criterio.";return}
 clear();const id=++run;busy=true;$("calculate").disabled=true;$("status").textContent="Consultando la red vial y los servicios de OpenStreetMap. Puede tardar hasta 55 segundos…";
 const controller=new AbortController();abort=controller;const timer=setTimeout(()=>controller.abort(),55000);
 try{
 const res=await fetch(queryUrl(p,study,service,road),{signal:controller.signal});
 if(!res.ok)throw Error("Respuesta HTTP "+res.status);
 const raw=await res.json(),data=parseOSM(raw);
 if(id!==run)return;
 resultData={p,study,service,road,data,time:raw.osm3s?.timestamp_osm_base||new Date().toISOString(),source:"OpenStreetMap / Overpass Private.coffee"};
 choice="center";renderResults();
 map.fitBounds(L.latLng(p.lat,p.lon).toBounds(study*2.25));
 }catch(e){if(id===run){$("status").textContent="No se pudo completar la consulta OSM. No se generaron puntajes. Reintenta más tarde. "+(e.name==="AbortError"?"Tiempo de espera agotado.":e.message)}}
 finally{clearTimeout(timer);if(id===run){busy=false;abort=null;$("calculate").disabled=false}}
});
$("openQuery").onclick=()=>{const p=center();if(!inQuito(p)){$("status").textContent="Coordenadas fuera del área de estudio.";return}window.open(queryUrl(p,num("study"),num("services"),num("road")),"_blank","noopener,noreferrer")};
$("loadFile").onclick=async()=>{const p=center(),study=num("study"),service=num("services"),road=num("road"),file=$("osmFile").files[0];if(!inQuito(p)||!file||!$("confirmFile").checked){$("status").textContent="Selecciona archivo JSON y confirma que corresponde a la consulta exacta.";return}
 clear();const id=run;try{const raw=JSON.parse(await file.text()),data=parseOSM(raw);if(id!==run)return;resultData={p,study,service,road,data,time:raw.osm3s?.timestamp_osm_base||"Fecha no indicada",source:"Archivo OSM aportado por usuario; cobertura no verificada"};renderResults();map.fitBounds(L.latLng(p.lat,p.lon).toBounds(study*2.25));}catch(e){if(id===run)$("status").textContent="No se pudo leer el archivo OSM: "+e.message}};
function renderResults(){
 if(!resultData)return;
 const {p,study,service,road,data,time}=resultData;
 const grid=makeGrid(p,study),points=[{...p,id:"center"},...grid.filter(c=>c.x!==0||c.y!==0)]; // center counts once
 rows=evaluate(points,data,weights,service,road);
 const centerRow=rows[0],all=[{...centerRow,id:"center"},...rows.slice(1)],ranked=all.filter(x=>x.score!==null).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
 $("results").hidden=false;gridLayer.clearLayers();boundary.clearLayers();
 L.circle([p.lat,p.lon],{radius:study,color:"#163c61",weight:1,dashArray:"5 5",fill:false,interactive:false}).addTo(boundary);
 for(const r of all){if(r.score===null)continue;const a=shift(r,-225,-225),b=shift(r,225,225);const rect=L.rectangle([[a.lat,a.lon],[b.lat,b.lon]],{color:color(r.score),weight:1,fillOpacity:.55,bubblingMouseEvents:false}).addTo(gridLayer);rect.bindTooltip((r.id==="center"?"Centro":r.id)+" · "+fmt(r.score)+"/100");rect.on("click",()=>{choice=r.id;renderDetail(r);});}marker.bringToFront();
 $("metrics").replaceChildren();metric($("metrics"),"Centro de consulta",centerRow.score===null?"Sin pesos":fmt(centerRow.score)+"/100");metric($("metrics"),"Mejor celda",ranked[0]?fmt(ranked[0].score)+"/100":"—");metric($("metrics"),"Centros evaluados",String(all.length));metric($("metrics"),"Datos OSM (UTC)",time.startsWith("Fecha")?"Sin fecha":time.slice(0,10));
 $("ranking").replaceChildren();
 ranked.slice(0,10).forEach((r,i)=>{const tr=mk("tr"),link=mk("button",r.id==="center"?"Centro de consulta":r.id+" · "+val(r.lat,4)+", "+val(r.lon,4));link.onclick=()=>{map.panTo([r.lat,r.lon]);choice=r.id;renderDetail(r)};const td=mk("td");td.append(link);tr.append(mk("td",String(i+1)),td,mk("td",fmt(r.score)),mk("td",r.raw.roads===null?"Fuera del radio":fmt(r.raw.roads,0)));$("ranking").append(tr)});
 $("csv").disabled=!ranked.length;renderDetail(rows.find(r=>r.id===choice)||centerRow);
 $("status").textContent=ranked.length?`${resultData.source.startsWith("Archivo")?"Archivo importado (cobertura no verificada)":"Consulta completada"} · ${data.roads.length} segmentos de vía, ${data.schools.length} escuelas, ${data.hospitals.length} hospitales cartografiados. Ajusta los pesos sin repetir la consulta.`:"Activa al menos un peso para ordenar las celdas.";
}
function renderDetail(r){
 $("detailTitle").textContent=(r.id==="center"?"Centro de consulta":r.id)+" · "+(r.score===null?"Sin puntaje":fmt(r.score)+"/100");
 $("details").replaceChildren();
 const nearby=projectRecords.filter(p=>Math.hypot(...offsets(p,r))<=1000); if(projectRecords.length){const counts=mk("p",nearby.length+" fichas del inventario del 12/12/2026 a 1 km (pueden incluir duplicados y posiciones aproximadas). Contexto de oferta, no demanda.","muted");$("details").append(counts)}
 const use=mk("button","Usar ubicación como referencia del terreno","secondary");use.onclick=()=>{$("parcel").value=val(r.lat,6)+", "+val(r.lon,6)+" · "+(r.id==="center"?"Centro":r.id);$("parcel").scrollIntoView({behavior:"smooth",block:"center"});$("parcel").focus({preventScroll:true})};$("details").append(use);
 const compare=mk("button","Comparar proyectos alrededor de esta celda","secondary");compare.onclick=()=>{benchmark.setFocus(r,r.id==="center"?"Centro de consulta":"Celda "+r.id);$("comparables").scrollIntoView({behavior:"smooth",block:"start"})};$("details").append(compare);
 for(const c of criteria){const part=r.parts[c.key],el=mk("div",undefined,"part"),left=mk("div"),raw=r.raw[c.key];left.append(mk("b",c.label),mk("small",c.kind==="count"?fmt(raw,0)+" encontrados · máx. "+r.max[c.key]:raw===null?"Sin registro dentro del radio":fmt(raw,0)+" m"));const bar=mk("div",undefined,"bar"),fill=mk("span");fill.style.width=part.score+"%";bar.append(fill);left.append(bar);el.append(left,mk("span",fmt(part.score)+"/100"),mk("small",fmt(part.contribution)+" pts"));$("details").append(el)}
}
function csvValue(v){let t=String(v??"");if(/^[=+@]/.test(t)||(t.startsWith("-")&&!Number.isFinite(Number(t))))t="'"+t;return '"'+t.replaceAll('"','""')+'"'}
$("csv").onclick=()=>{if(!resultData)return;const {study,service,road,time,source}=resultData,sorted=[...rows].filter(r=>r.score!==null).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
 const header=["puesto","celda","latitud","longitud","puntaje","radio_estudio_m","radio_servicios_m","radio_vias_m","fuente","fecha_datos","max_escuelas","max_hospitales",...criteria.flatMap(c=>[c.key+"_valor",c.key+"_peso_pct",c.key+"_puntaje",c.key+"_aporte"])];
 const data=sorted.map((r,i)=>[i+1,r.id,r.lat,r.lon,r.score.toFixed(4),study,service,road,source,time,r.max.schools,r.max.hospitals,...criteria.flatMap(c=>[r.raw[c.key]??"",r.parts[c.key].weight*100,r.parts[c.key].score,r.parts[c.key].contribution])]);
 const url=URL.createObjectURL(new Blob(["\ufeff"+[header,...data].map(row=>row.map(csvValue).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));const a=mk("a");a.href=url;a.download="Atlas-Quito-Aptitud.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
const terrainIds=["street","front","middle","rear","depth","levelHeight","elevationSource"];
function drawProfile(t){
 const canvas=$("profile"),ctx=canvas.getContext("2d"),w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);ctx.font=Math.max(17,Math.min(28,720/Math.max(1,canvas.clientWidth)*12))+"px system-ui";ctx.fillStyle="#596972";
 if(!t){ctx.fillText("Ingresa las cotas y la distancia del lote",25,h/2);return}
 const xs=[120,350,580],min=Math.min(0,...t.levels)-1,max=Math.max(0,...t.levels)+1,Y=z=>35+(max-z)/(max-min)*(h-105);
 ctx.strokeStyle="#829490";ctx.setLineDash([8,5]);ctx.beginPath();ctx.moveTo(40,Y(0));ctx.lineTo(w-25,Y(0));ctx.stroke();ctx.setLineDash([]);ctx.fillText("Calle 0 m",15,Y(0)+34);
 ctx.beginPath();ctx.moveTo(xs[0],Y(t.levels[0]));for(let i=1;i<3;i++)ctx.lineTo(xs[i],Y(t.levels[i]));ctx.lineTo(xs[2],h-50);ctx.lineTo(xs[0],h-50);ctx.closePath();ctx.fillStyle="#dcebe3";ctx.fill();
 ctx.beginPath();ctx.moveTo(xs[0],Y(t.levels[0]));for(let i=1;i<3;i++)ctx.lineTo(xs[i],Y(t.levels[i]));ctx.lineWidth=3;ctx.strokeStyle="#006956";ctx.stroke();ctx.lineWidth=1;
 for(let i=0;i<3;i++){const y=Y(t.levels[i]);ctx.beginPath();ctx.arc(xs[i],y,5,0,2*Math.PI);ctx.fillStyle="#006956";ctx.fill();ctx.fillStyle="#172c34";ctx.textAlign="center";ctx.fillText((t.levels[i]>0?"+":"")+fmt(t.levels[i],2)+" m",xs[i],y-13);ctx.fillText(["Frente","Centro","Fondo"][i],xs[i],h-22)}
 ctx.textAlign="start";
}
function renderTerrain(){
 const t=terrain(Object.fromEntries(terrainIds.filter(x=>x!=="elevationSource").map(id=>[id,num(id)])));drawProfile(t);$("terrainMetrics").replaceChildren();
 if(!t){$("terrainAdvice").textContent="Completa las cuatro cotas. La distancia y altura entre niveles permiten calcular indicadores complementarios.";return}
 metric($("terrainMetrics"),"Media de 3 cotas vs. calle",fmt(t.mean,2)+" m");metric($("terrainMetrics"),"Desnivel interno",fmt(t.relief,2)+" m");metric($("terrainMetrics"),"Pendiente frente–fondo",t.slope===null?"Falta distancia":fmt(t.slope,2)+" %");metric($("terrainMetrics"),"Máx. sobre la calle",fmt(t.positive,2)+" m");metric($("terrainMetrics"),"Máx. bajo la calle",fmt(t.negative,2)+" m");metric($("terrainMetrics"),"Desnivel / altura entre niveles",t.equivalent===null?"Falta altura":fmt(t.equivalent,2)+"×");
 $("terrainAdvice").textContent=(t.rise>0?"Pendiente ascendente hacia el fondo: estudiar escalonamiento, terrazas y acceso desde calle; evaluar excavación, contenciones e iluminación de subsuelos.":t.rise<0?"Pendiente descendente hacia el fondo: estudiar niveles escalonados, terrazas y posible exposición a luz natural; verificar riesgos y normativa.":"Sin pendiente neta frente–fondo; revisar desniveles intermedios y accesos.")+" Fuente: "+$("elevationSource").value+"."+(t.slope===null?" Ingresa la distancia real frente–fondo para calcular la pendiente.":"")+" No se determina un número aprobable de pisos.";
}
for(const id of terrainIds)$(id).addEventListener("input",renderTerrain);
new ResizeObserver(()=>renderTerrain()).observe($("profile"));
$("example").onclick=()=>{Object.entries({street:0,front:0,middle:1,rear:3,depth:"",levelHeight:3}).forEach(([id,v])=>$(id).value=v);$("elevationSource").value="Ejemplo ilustrativo";$("parcel").value="Ejemplo de cotas del audio";renderTerrain();$("terrainAdvice").textContent="Ejemplo: calle 0 m, frente supuesto 0 m, centro +1 m, fondo +3 m. Ingresa una distancia real frente–fondo para calcular pendiente. La distancia no se mencionó en el audio."};
const econIds=["base","extraFloors","areaPerFloor","efficiency","land"];
function renderEconomics(){const values=Object.fromEntries(econIds.map(id=>[id,num(id)])),e=values.extraFloors<=20?economics(values):null;$("economics").replaceChildren();if(!e)return;metric($("economics"),"Área adicional hipotética",fmt(e.increment,2)+" m²");metric($("economics"),"Área vendible total",fmt(e.total,2)+" m²");metric($("economics"),"Costo suelo/m² base",money(e.baseline));metric($("economics"),"Costo suelo/m² alternativa",money(e.scenario));metric($("economics"),"Reducción de costo unitario de suelo",fmt(e.savings,2)+" %")}
for(const id of econIds)$(id).addEventListener("input",renderEconomics);
$("print").onclick=()=>window.print();
renderTerrain();renderEconomics();

$("terrainVertical").onclick=e=>{e.preventDefault();const q=new URLSearchParams();const p=center();if(validPoint(p)){q.set("lat",p.lat);q.set("lon",p.lon);q.set("radius","3000")}const street=num("street"),middle=num("middle"),height=num("levelHeight");if(Number.isFinite(street)&&Number.isFinite(middle)){q.set("terrain",middle-street);q.set("point","Centro")}if(Number.isFinite(height)&&height>0)q.set("height",height);location.href="./arquitectura.html?"+q.toString()+"#escenario"};
