import {selectComparables,readingsFor,stageGroup} from './benchmark-model.mjs';
import {floorNumber,unitMetrics,groupFloors,matchesFloor,floorFilterSummary,floorPerformance,floorAbsorption,validFloorCut,cohortStats,estimateLevel,projectRate} from './vertical-model.mjs?v=4';
import {crossrefTypologies,crossrefAdvertised,applyLocationReview} from './crossref-model.mjs';
const $=id=>document.getElementById(id),mk=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
const fmt=(v,d=1)=>typeof v==='number'&&Number.isFinite(v)?v.toLocaleString('es-EC',{maximumFractionDigits:d}):'—',usd=v=>v===null||!Number.isFinite(v)?'—':'$'+fmt(v,0),pct=v=>v===null||!Number.isFinite(v)?'—':fmt(v,1)+' %';
const val=id=>{const s=$(id).value.trim();return s!==''&&Number.isFinite(Number(s))?Number(s):null};
const fl=f=>f===0?'PB':f<0?'Nivel '+f:'Piso '+f;
const basis=b=>({manual:'Supuesto ingresado',floor_sample:'Mediana del nivel',cohort_sample:'Mediana del bloque (proxy)',missing:'Sin datos'}[b]||b);
const query=new URLSearchParams(location.search);
let catalog={projects:[],cuts:[],market:[]},docs={buildings:[],units:[],unlocatedUnits:[],retrieved:''},projectIndex=new Map(),eligible=[],unitRows=[],floors=[],scenario=[],scenarioMeta={},cuts=[];
const floorOverrides=new Map();
const storeKey='atlas-quito-floor-cuts-v1';
function localRead(){try{const a=JSON.parse(localStorage.getItem(storeKey)||'[]');return Array.isArray(a)?a.filter(validFloorCut):[]}catch{return[]}}
cuts=localRead();
function localSave(){try{localStorage.setItem(storeKey,JSON.stringify(cuts));return true}catch{return false}}
function msg(id,t,err=false){$(id).textContent=t;$(id).classList.toggle('v-error',err)}
function link(label,url){try{const u=new URL(url);if(!['https:','http:'].includes(u.protocol))throw Error();const a=mk('a',label);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a}catch{return mk('span','Sin enlace')}}
function optionList(id,items,initial){const s=$(id),old=initial??s.value;s.replaceChildren();for(const [v,t] of items){const o=mk('option',t);o.value=v;s.append(o)}if(items.some(([v])=>v===old))s.value=old}
function metric(target,title,value){const d=mk('div',undefined,'metric');d.append(mk('strong',String(value)),mk('span',title));target.append(d)}
function td(text,sub,cls){const d=mk('td',text,cls);if(sub)d.append(mk('small',sub));return d}
function empty(table,text,cols){const row=mk('tr'),d=td(text);d.colSpan=cols;row.append(d);$(table).append(row)}
function csvCell(v){let s=String(v??'');if(/^[=+@]/.test(s)||s.startsWith('-')&&!Number.isFinite(Number(s)))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
function download(name,content,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=mk('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function csv(name,head,data){download(name,'\ufeff'+[head,...data].map(a=>a.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8')}
async function read(url,ms=8000){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(url,{signal:c.signal,credentials:'omit'});if(!r.ok)throw Error();return await r.json()}finally{clearTimeout(t)}}
const projectName=id=>projectIndex.get(id)?.name||id;
const projectLabel=p=>p.name+' · '+p.developer;
const allAds=()=>[...docs.units,...(docs.unlocatedUnits||[])];
const blocksFor=id=>[...new Set([...allAds().filter(u=>u.project===id).map(u=>u.block||''),...cuts.filter(c=>c.project===id).map(c=>c.block)])].sort();
function projectsOptions(id,all=false,selection){optionList(id,[...(all?[['all','Todos los proyectos']]:[]),...eligible.map(p=>[p.id,projectLabel(p)])],selection)}
function chooseBlocks(id,project,all=false,selection){const blocks=project==='all'?[]:blocksFor(project);optionList(id,[...(all?[['all','Todos los bloques']]:[]),...(blocks.length?blocks.map(b=>[b===''?'_none':b,b||'Sin bloque publicado']):[['_none','Sin bloque publicado']])],selection)}
const actualBlock=v=>v==='_none'?'':v;
function refreshEligible(initial=false){
 const lat=val('vLat'),lon=val('vLon'),radius=Number($('vRadius').value),stage=$('vStage').value;
 const base=catalog.projects.filter(p=>p.feed!=='registro');
 const invalidGeo=radius>0&&(lat===null||lon===null||Math.abs(lat)>90||Math.abs(lon)>180);
 eligible=invalidGeo?[]:radius>0?selectComparables(base,{lat,lon},radius,{stage,source:'portfolio'}):base.filter(p=>stage==='all'||stageGroup(p.stage)===stage);
 eligible.sort((a,b)=>a.name.localeCompare(b.name,'es'));
 $('vRadius').setCustomValidity(invalidGeo?'Introduce coordenadas válidas para usar un radio.':'');
 $('geoSummary').textContent='Ubicación y radio · '+(radius>0?(radius<1000?fmt(radius,0)+' m':fmt(radius/1000,1)+' km'):'todo el catálogo');
 if(invalidGeo){$('geoControls').open=true;msg('geoFilterStatus','Introduce latitud y longitud válidas o selecciona Todo el catálogo.',true)}
 else msg('geoFilterStatus',radius>0?'Radio aplicado alrededor de las coordenadas ingresadas.':'Sin restricción geográfica.');
 projectsOptions('vProject',true,initial&&query.get('project')?query.get('project'):undefined);
 const docsIds=new Set(docs.units.map(u=>u.project)),preferred=eligible.find(p=>p.id===(query.get('project')||'uribe:aquarela'))||eligible.find(p=>docsIds.has(p.id))||eligible[0];
 projectsOptions('sProject',false,initial?preferred?.id:undefined);
 optionList('cProject',catalog.projects.filter(p=>p.feed!=='registro').sort((a,b)=>a.name.localeCompare(b.name,'es')).map(p=>[p.id,projectLabel(p)]),initial?preferred?.id:undefined);
 chooseBlocks('vBlock',$('vProject').value,true);
 chooseBlocks('sBlock',$('sProject').value,false,initial&&$('sProject').value==='uribe:aquarela'?'Violette':undefined);
 if(invalidGeo)msg('floorComment','Introduce latitud y longitud válidas o selecciona Todo el catálogo.',true);
 renderObservations();renderScenario();
}
function adExport(rows,name){csv(name,['proyecto_id','proyecto','promotor','sector','etapa','lat_proyecto','lon_proyecto','lat_original_catalogo','lon_original_catalogo','lat_punto_fuente','lon_punto_fuente','bloque','ref_captura','base_identidad','nivel_anunciado','nivel_numerico','tipo_unidad','dormitorios','construccion_m2','area_anunciada_m2','definicion_area','balcon_m2','terraza_jardin_m2','exterior_m2','precio_anunciado_usd','precio_por_m2_anunciado','precio_por_m2_construccion','parqueo','fuente_comercial','ficha_promotor','linea_fuente_indice','fecha_consulta','tipo_evidencia','cota_calle_verificada','venta_verificada'],rows.map(u=>{const p=projectIndex.get(u.project),m=unitMetrics(u);return[u.project,p?.name,p?.developer,p?.zone,p?.stage,p?.lat,p?.lon,p?.catalogLat??p?.lat,p?.catalogLon??p?.lon,u.lat,u.lon,u.block,u.ref,u.identityBasis||'referencia_captura',u.floor,floorNumber(u),u.unitClass||'sin_clasificar',u.beds,m.construction,m.area,u.areaBasis,u.balcony,u.terraceGarden,m.outdoor,m.price,m.priceTotal,m.priceCovered,u.parking,u.source,p?.source,u.sourceLine,u.observedDate||docs.retrieved,'anuncio','no','no']}))}
function renderCrossCoverage(){
 const allAds=[...docs.units,...(docs.unlocatedUnits||[])],types=crossrefTypologies(catalog.projects),refs=crossrefAdvertised(catalog.projects,catalog.market||[]),m=$('crossMetrics');m.replaceChildren();
 const byClass=k=>types.filter(t=>t.propertyClass===k).length,houseRef=refs.filter(r=>r.propertyClass==='casa').length;
 metric(m,'Anuncios de apartamentos con nivel',docs.units.length);metric(m,'Anuncios sin nivel nominal',docs.unlocatedUnits?.length||0);metric(m,'Proyectos con anuncios por piso',new Set(docs.units.map(u=>u.project)).size);metric(m,'Tipologías agregadas del catálogo',types.length);metric(m,'VIS/VIP sin tipo físico confirmado',byClass('vis_vip_tipo_fisico_no_confirmado'));metric(m,'Referencias de casas del catálogo',houseRef);
 const audit=docs.crossReference,duplicates=Object.values(audit?.sourceAudit||{}).reduce((n,s)=>n+s.duplicates,0);
 $('crossNote').textContent='Cruce base '+(audit?.catalogDate||'12/12/2026')+'; '+duplicates+' coincidencias exactas consolidadas en la ampliación. Los anuncios no son unidades físicas inequívocas, disponibilidad confirmada ni ventas. Los '+houseRef+' códigos de casas no son departamentos. Qapital: coordenadas comerciales aproximadas revisadas; el punto previo del catálogo se conserva en CSV. La fuente de anuncios no define homogéneamente si el área incluye exteriores.';
 const t=$('crossRows');t.replaceChildren();const ids=new Set([...allAds.map(u=>u.project),...refs.map(r=>r.project)]);
 for(const id of [...ids].sort((a,b)=>projectName(a).localeCompare(projectName(b),'es'))){const p=projectIndex.get(id),known=docs.units.filter(u=>u.project===id),unknown=(docs.unlocatedUnits||[]).filter(u=>u.project===id),src=mk('td');for(const url of [...new Set([...known,...unknown].map(u=>u.source))])src.append(link('Anuncios ↗',url),mk('small',''));if(p?.source)src.append(link('Promotor ↗',p.source));const tr=mk('tr');tr.append(td(projectName(id),p?.developer),td(String(known.length)),td(String(unknown.length)),td(String(types.filter(x=>x.project===id).length)),td(String(refs.filter(x=>x.project===id&&x.propertyClass==='casa').length)),src);t.append(tr)}
 $('typeDownload').disabled=!types.length;$('refDownload').disabled=!refs.length;$('allAdDownload').disabled=!allAds.length;$('auditDownload').disabled=!audit;
 $('typeDownload').onclick=()=>csv('Atlas-Quito-Tipologias-Catalogo.csv',['proyecto_id','proyecto','promotor','sector','etapa','fuente_feed','fuente','fecha_ficha','lat','lon','ref_tipologia','tipo_publicado','clase_inmueble','dormitorios','area_min_m2','area_max_m2','precio_tipologia_usd','nivel','tipo_evidencia'],types.map(t=>[t.project,t.projectName,t.developer,t.zone,t.stage,t.feed,t.source,t.observed,t.lat,t.lon,t.typologyRef,t.label,t.propertyClass,t.beds,t.min,t.max,t.price,t.floor,t.evidence]));
 $('refDownload').onclick=()=>csv('Atlas-Quito-Referencias-Viviendas.csv',['proyecto_id','proyecto','promotor','sector','fuente','fecha','referencia_publicada','clase_inmueble','nivel','tipo_evidencia'],refs.map(r=>[r.project,r.projectName,r.developer,r.zone,r.source,r.observed,r.reference,r.propertyClass,r.floor,r.evidence]));
 $('allAdDownload').onclick=()=>adExport(allAds,'Atlas-Quito-Anuncios-Apartamentos-Cruce.csv');
 $('auditDownload').onclick=()=>download('Atlas-Quito-Auditoria-Cruce.json',JSON.stringify({...audit,locationReview:docs.locationReview,activeCatalog:{projects:catalog.projects.length,types:types.length,advertisedRefs:refs.length}},null,2),'application/json');
}
function selectedUnits(){
 const ids=new Set(eligible.map(p=>p.id)),project=$('vProject').value,block=$('vBlock').value,beds=$('vBeds').value;
 return allAds().filter(u=>ids.has(u.project)&&(project==='all'||u.project===project)&&(block==='all'||(u.block||'')===actualBlock(block))&&(beds==='all'||u.beds===Number(beds)));
}
const actualRates=(f,beds=$('vBeds').value)=>floorAbsorption(cuts,{project:f.project,block:f.block,floor:f.floor,beds});
function rateCell(f,short=false){const d=mk('td');const rates=actualRates(f);if(!rates.length){d.textContent='Sin cortes';return d}
 for(const r of rates){const e=mk('div');e.append(mk('b',r.conflict?'Conflicto de cortes':r.monthlyPct!==null?pct(r.monthlyPct)+' / 30 d':r.soldPct!==null?pct(r.soldPct)+' vendido':'Sin tasa'));
 e.append(mk('small',(r.velocity!==null?fmt(r.velocity,2)+' unidades/30 d · ':'')+r.latest.date+' · '+r.source+(r.previous?' · desde '+r.previous.date:'')));if(r.monthlyPct===null&&!r.conflict)e.append(mk('small','Sin dos cortes comparables'));d.append(e)}
 return d}
const floorLabels={all:'Todos',ground:'Planta baja',upper:'Pisos superiores',below:'Niveles inferiores',unknown:'Sin nivel publicado'};
let floorFilter=query.get('level')||'all';
function renderFloorFilter(base,tracked){
 const {counts,levels}=floorFilterSummary(base),choices=new Map(levels);
 for(const c of tracked)if(!choices.has(c.floor))choices.set(c.floor,0);
 if(/^floor:-?\d+$/.test(floorFilter)&&!choices.has(Number(floorFilter.slice(6))))choices.set(Number(floorFilter.slice(6)),0);
 const options=[...Object.entries(floorLabels).map(([key,label])=>[key,label+' ('+fmt(counts[key],0)+')']),...[...choices].sort(([a],[b])=>a-b).map(([floor,n])=>['floor:'+floor,fl(floor)+' ('+fmt(n,0)+')'])];
 if(!options.some(([key])=>key===floorFilter))floorFilter='all';
 optionList('vFloor',options,floorFilter);
 const sum=$('vFloorSummary');sum.replaceChildren();
 for(const [key,label] of Object.entries(floorLabels)){
  const b=mk('button',undefined,'floor-filter-button');b.type='button';b.setAttribute('aria-pressed',String(floorFilter===key));b.append(mk('strong',fmt(counts[key],0)),mk('span',label));
  b.onclick=()=>{floorFilter=key;renderObservations();[...sum.children].find(x=>x.getAttribute('aria-pressed')==='true')?.focus()};sum.append(b);
 }
}
function renderPerformance(base,tracked){
 const perf=floorPerformance(base,tracked,floorFilter.startsWith('floor:')?[floorFilter]:[]);
 const table=$('vFloorPerformance');table.replaceChildren();
 for(const r of perf.rows){
  const label=floorLabels[r.key]||fl(Number(r.key.slice(6))),tr=mk('tr');
  if(r.key===floorFilter)tr.className='floor-performance-selected';
  const priced=(value,n)=>td(usd(value),n?fmt(n,0)+' anuncios con precio y área':'Sin datos');
  const caption=r.series?(r.since+' → '+r.until+' · '+r.windowCount+' ventana(s)'):'Sin dos cortes compatibles';
  tr.append(td(label),td(fmt(r.n,0),fmt(r.projects,0)+(r.projects===1?' proyecto':' proyectos')),priced(r.advertisedMean,r.advertisedCount),priced(r.constructionMean,r.constructionCount),
   td(r.monthlyPct===null?'Sin evidencia':pct(r.monthlyPct),r.series?fmt(r.velocity,2)+' unidades / 30 d':null),
   td(r.series?fmt(r.series,0)+' / '+fmt(r.original,0):'—',caption+(r.excluded?' · '+r.excluded+(r.excluded===1?' serie excluida':' series excluidas'):'')));
  const labels=['Categoría','Anuncios','USD/m² anunciado','USD/m² construcción','Absorción / 30 días','Series / oferta inicial'];
  [...tr.cells].forEach((cell,i)=>cell.dataset.label=labels[i]);table.append(tr);
 }
 const p=perf.pairs,result=$('vPairResult');result.replaceChildren();
 result.append(mk('b','¿Se vende más rápido la planta baja?'));
 if(!p.count)result.append(mk('p','Aún no se puede determinar: faltan dos cortes compatibles para ambas categorías en el mismo proyecto, bloque, tipología, fuente y período. Los precios pedidos no demuestran velocidad de venta.'));
 else result.append(mk('p','En '+fmt(p.count,0)+' comparación(es) emparejada(s): planta baja '+pct(p.groundMean)+' / 30 días; pisos superiores '+pct(p.upperMean)+' / 30 días. Diferencia PB − superiores: '+(p.difference>0?'+':'')+fmt(p.difference,2)+' puntos porcentuales. '+(p.count===1?'Una sola comparación: no generalizar.':'Resultado observacional; no demuestra preferencia causal.')));
 $('floorPerformanceCsv').disabled=!base.length&&!tracked.length;
 $('floorPerformanceCsv').onclick=()=>csv('Atlas-Quito-Comparativo-Categorias-Nivel.csv',['categoria','anuncios','proyectos','precio_pedido_promedio_m2_anunciado','n_precio_anunciado','precio_pedido_promedio_m2_construccion','n_precio_construccion','absorcion_pct_oferta_original_30_dias','ventas_normalizadas_30_dias','series_compatibles','unidades_originales','ventas_incrementales_en_cortes','inicio_min','fin_max','ventanas_distintas','series_excluidas','pares_pb_superiores','pb_tasa_media_emparejada','superior_tasa_media_emparejada','diferencia_pb_superior_pp','evidencia'],perf.rows.map(r=>[floorLabels[r.key]||fl(Number(r.key.slice(6))),r.n,r.projects,r.advertisedMean,r.advertisedCount,r.constructionMean,r.constructionCount,r.monthlyPct,r.velocity,r.series,r.series?r.original:null,r.series?r.soldDuring:null,r.since,r.until,r.windowCount,r.excluded,p.count,p.groundMean,p.upperMean,p.difference,'precios_pedidos_y_cortes_aportados_no_ventas_verificadas']));
}
function renderObservations(){
 const base=selectedUnits();
 const ids=new Set(eligible.map(p=>p.id)),pid=$('vProject').value,block=$('vBlock').value,beds=$('vBeds').value;
 const tracked=cuts.filter(c=>ids.has(c.project)&&(pid==='all'||c.project===pid)&&(block==='all'||c.block===actualBlock(block))&&c.beds===beds);
 renderFloorFilter(base,tracked);renderPerformance(base,tracked);
 unitRows=base.filter(u=>matchesFloor(floorNumber(u),floorFilter));floors=groupFloors(unitRows);
 const unknown=unitRows.filter(u=>floorNumber(u)===null).length;
 msg('vFloorStatus',fmt(unitRows.length,0)+' de '+fmt(base.length,0)+' anuncios en la selección. '+(unknown?fmt(unknown,0)+' sin nivel nominal: disponibles en Unidades y fuentes de respaldo y en el CSV; no se asignan a un piso. ':'')+'Nivel nominal, no cota comprobada respecto a calle o terreno.');
 if(floorFilter==='unknown')$('unitDetails').open=true;
 // Include a tracked floor even if no public unit advert was captured.
 for(const c of tracked.filter(c=>matchesFloor(c.floor,floorFilter))){
 if(!floors.some(f=>f.project===c.project&&f.block===c.block&&f.floor===c.floor))floors.push({project:c.project,block:c.block,floor:c.floor,units:[],n:0,areaCount:0,areaSum:0,coveredCount:0,proxyCount:0,coveredMedian:null,outdoorMedian:null,outdoorCount:0,knownOutdoor:0,priceTotalMedian:null,priceTotalCount:0,priceCoveredMedian:null,priceCoveredCount:0});
 }
 floors.sort((a,b)=>projectName(a.project).localeCompare(projectName(b.project))||a.block.localeCompare(b.block)||a.floor-b.floor);
 const m=$('vMetrics');m.replaceChildren();metric(m,'Proyectos con datos en la selección',new Set([...unitRows,...floors].map(u=>u.project)).size);metric(m,'Anuncios en la selección',unitRows.length);metric(m,'Niveles / bloques con datos',floors.length);metric(m,'Niveles con dos cortes compatibles',floors.filter(f=>actualRates(f).some(r=>r.monthlyPct!==null)).length);
 const table=$('vFloors');table.replaceChildren();
 for(const f of floors){const tr=mk('tr');tr.append(td(projectName(f.project)+' · '+fl(f.floor),f.block||'Sin bloque publicado'),td(String(f.n)),td(f.areaCount?fmt(f.areaSum):'—',f.areaCount?'Suma de '+f.areaCount+' anuncios; no total de piso':null),td(fmt(f.coveredMedian),f.coveredCount?f.coveredCount+' muestras · '+f.proxyCount+' proxy(s)':null),td(fmt(f.outdoorMedian),f.knownOutdoor?f.outdoorCount+' con exterior / '+f.knownOutdoor+' datos':null),td(usd(f.priceTotalMedian),f.priceTotalCount+' cocientes individuales'),td(usd(f.priceCoveredMedian),f.priceCoveredCount+' con construcción publicada'),rateCell(f));table.append(tr)}
 if(!floors.length)empty('vFloors','Sin datos por nivel para los filtros seleccionados. No implica ausencia de oferta.',8);
 if(!(Number($('vRadius').value)>0&&(val('vLat')===null||val('vLon')===null||Math.abs(val('vLat'))>90||Math.abs(val('vLon'))>180)))msg('floorComment','PB y pisos numéricos según anuncios, no cotas verificadas. Medianas por bloque y nivel; el precio incluye los componentes que anuncie la fuente (p. ej. parqueo). El área anunciada no se presume cubierta ni total.');
 const uTable=$('vUnits');uTable.replaceChildren();for(const u of unitRows){const m=unitMetrics(u),tr=mk('tr'),src=mk('td');src.append(link((u.sourceType||'Portal')+' ↗',u.source),mk('small','Consulta '+(u.observedDate||docs.retrieved)+' · '+(u.ref||'')));tr.append(td(projectName(u.project),u.block||'Sin bloque'),td(floorNumber(u)===null?'Sin nivel publicado':u.floor??fl(floorNumber(u))),td(fmt(u.beds,0)),td(fmt(m.construction,2)),td(fmt(m.area,2)),td(fmt(m.outdoor,2)),td(usd(m.price)),td(usd(m.priceTotal)),td(usd(m.priceCovered)),src);uTable.append(tr)}
 if(!unitRows.length)empty('vUnits','Sin anuncios documentados.',10);
 const a=$('vArchitecture');a.replaceChildren();for(const b of docs.buildings.filter(a=>ids.has(a.project)&&(pid==='all'||pid===a.project))){const e=mk('div',undefined,'bench-arch');e.append(mk('b',b.label),mk('p',b.description),link(b.sourceType+' ↗',b.source));a.append(e)}
 const bars=$('priceBars');bars.replaceChildren();const priced=floors.filter(f=>f.priceTotalMedian!==null).slice(0,24);if(priced.length){bars.append(mk('h3','Precio pedido mediano por m² anunciado'));const max=Math.max(...priced.map(f=>f.priceTotalMedian));for(const f of priced){const row=mk('div',undefined,'v-bar'),track=mk('div',undefined,'v-bar-track'),span=mk('span');span.style.width=(100*f.priceTotalMedian/max)+'%';track.append(span);row.append(mk('span',projectName(f.project)+' '+(f.block||'')+' · '+fl(f.floor)),track,mk('b',usd(f.priceTotalMedian)));bars.append(row)}}
 $('unitDownload').disabled=!unitRows.length;$('floorDownload').disabled=!floors.length;
}
function scenarioScope(){return{project:$('sProject').value,block:actualBlock($('sBlock').value),beds:$('vBeds').value}}
function scopeUnits(scope){return docs.units.filter(u=>u.project===scope.project&&(u.block||'')===scope.block&&(scope.beds==='all'||u.beds===Number(scope.beds)))}
function resetScenarioRange(){const u=scopeUnits(scenarioScope()).map(floorNumber).filter(Number.isInteger);if(u.length){$('sFirst').value=Math.min(...u);$('sLast').value=Math.max(...u)}}
function rateForProject(p,block){
 if(!p)return null;const r=readingsFor(p,catalog.cuts||[],catalog.market||[]).readings;
 // Project-wide figures are not allocated to a specific block as observations.
 const c=r.filter(x=>x.sold!==null&&!x.conflict&&!x.model&&(!x.phase||x.phase===block));
 const exact=c.filter(x=>x.phase===block&&block),pool=exact.length?exact:c.filter(x=>!x.phase);
 return pool.length===1?pool[0]:null;
}
function renderScenario(){
 const scope=scenarioScope(),p=projectIndex.get(scope.project),samples=scopeUnits(scope),areaAssumption=$('sAreaAssumption').value,g=groupFloors(samples,{areaAssumption}),cohort=cohortStats(samples,{areaAssumption});
 $('sBasis').textContent=samples.length?samples.length+' anuncios del mismo proyecto y bloque; dormitorios: '+(scope.beds==='all'?'todos':scope.beds)+'. Niveles sin muestra usan la mediana del bloque.':'Sin ejemplos de este bloque/tipología: ingresa áreas y precio manualmente. No se imputa desde otro proyecto.';
 const mode=$('sRateMode').value,cut=rateForProject(p,scope.block);$('durationLabel').hidden=mode!=='project';$('sRate').disabled=mode==='project';
 const rate=mode==='project'?projectRate(cut?.sold??null,val('sMonths')):val('sRate');
 $('rateEvidence').textContent=mode==='project'?(cut?'Avance '+pct(cut.sold)+' · '+(cut.phase||'todo el proyecto')+' · '+cut.observed+' · '+cut.source+'. Tasa media hipotética: '+pct(rate)+' / 30 días; no mide ventas del nivel.':'Sin porcentaje compatible y no contradictorio. Usa una tasa editable.'):(mode==='observed'?'Usa la tasa histórica de un corte compatible por nivel cuando hay exactamente una fuente con tasa utilizable; si falta o es ambigua, aplica ':'Supuesto editable: ')+pct(rate)+' de oferta inicial / 30 días. Los ajustes de cada nivel prevalecen.';
 const lo=val('sFirst'),hi=val('sLast'),n=val('sUnits'),height=val('sHeight'),growth=val('sGrowth'),horizon=val('sHorizon'),manualCovered=val('sCovered'),manualOutdoor=val('sOutdoor'),manualPrice=val('sPrice');
 const invalid=!p||!Number.isInteger(lo)||!Number.isInteger(hi)||lo<-20||hi>100||hi<lo||hi-lo>60||!Number.isInteger(n)||n<1||n>200||height===null||height<=0||height>10||growth===null||growth<=-100||growth>100||horizon===null||horizon<0||horizon>120||manualCovered!==null&&manualCovered<=0||manualOutdoor!==null&&manualOutdoor<0||manualPrice!==null&&manualPrice<=0||mode!=='project'&&(rate===null||rate<0||rate>100)||mode==='project'&&(val('sMonths')===null||val('sMonths')<=0);
 const rows=$('sRows'),profile=$('sProfile'),metrics=$('sMetrics');rows.replaceChildren();profile.replaceChildren();metrics.replaceChildren();scenario=[];
 $('scenarioDownload').disabled=invalid;if(invalid){msg('sError','Revisa el proyecto y los valores: hasta 61 niveles, 1–200 unidades, cotas válidas, horizonte 0–120 meses.',true);return}msg('sError','');
 scenarioMeta={...scope,groundOffset:val('sGround'),terrainOffset:val('sTerrain'),point:$('sPoint').value,levelHeight:height,unitsPerLevel:n,rateMode:mode,projectCut:mode==='project'?cut:null,elapsedMonths:mode==='project'?val('sMonths'):null,growthPct:growth,horizon,manualCovered,manualOutdoor,manualPrice,areaAssumption,sourceDate:docs.retrieved};
 for(let floor=lo;floor<=hi;floor++){
 const sampled=g.find(x=>x.floor===floor),rates=actualRates({...scope,floor},scope.beds),key=JSON.stringify([scope.project,scope.block,scope.beds,floor]),adjust=floorOverrides.get(key)||{};
 const validRates=rates.filter(r=>r.monthlyPct!==null&&r.monthlyPct>=0&&r.monthlyPct<=100);
 const prior=mode==='observed'&&validRates.length===1?validRates[0]:null;
 const levelRate=adjust.rate??prior?.monthlyPct??rate,rateBasis=adjust.rate!=null?'ajuste_explicito_nivel':prior?'tasa_historica_misma_planta_extrapolada':mode==='project'?'avance_proyecto_duracion_supuesta':'supuesto_general';
 const e=estimateLevel({floor,sampled,cohort,unitsPerLevel:adjust.units??n,manualCovered,manualOutdoor,manualPrice,groundOffset:scenarioMeta.groundOffset,terrainOffset:scenarioMeta.terrainOffset,levelHeight:height,monthlyPct:levelRate,growthPct:growth,horizon,priceAreaBasis:areaAssumption==='none'?'advertised_reference':areaAssumption});
 scenario.push({...e,rateBasis,priorSource:prior?.source,priorDate:prior?.latest.date,unitBasis:adjust.units!=null?'ajuste_explicito_nivel':'supuesto_general',sampleCount:sampled?.n||0,cohortCount:samples.length,sources:[...new Set([...(sampled?.units||[]),...samples].map(u=>u.source))].join(' | '),rates});
 const rateText=adjust.rate!=null?'Ajuste nivel':prior?'Extrapolación de corte anterior':mode==='project'?'Proyecto / duración supuesta':'Supuesto general';
 const control=mk('td',undefined,'level-adjust');
 for(const [field,label,max,min,step] of [['units','Unidades',200,1,'1'],['rate','Tasa %',100,0,'any']]){const l=mk('label',label),input=mk('input');input.type='number';input.min=min;input.max=max;input.step=step;input.placeholder=field==='units'?String(n):levelRate==null?'—':String(Number(levelRate.toFixed(2)));input.value=adjust[field]??'';input.setAttribute('aria-label',fl(floor)+' '+label);input.onchange=()=>{const v=input.value.trim()===''?null:Number(input.value);if(v!==null&&(!Number.isFinite(v)||v<min||v>max||field==='units'&&!Number.isInteger(v))){input.setCustomValidity('Valor fuera de rango');input.reportValidity();return}floorOverrides.set(key,{...adjust,[field]:v});renderScenario()};l.append(input);control.append(l)}

 const tr=mk('tr');tr.append(td(fl(floor),sampled?sampled.n+' anuncio(s)':'Nivel simulado'),control,td(fmt(e.streetRelative)+' / '+fmt(e.terrainRelative),'Cotas estimadas'),td(fmt(e.coveredLevel),basis(e.coveredBasis),'est-text'),td(fmt(e.outdoorLevel)+' / '+fmt(e.totalLevel),basis(e.outdoorBasis),'est-text'),td(usd(e.priceM2)+' / '+usd(e.futurePriceM2),basis(e.priceBasis),'est-text'),td(usd(e.unitAsk)+' / '+usd(e.futureUnitAsk),'Área usada: '+fmt(e.billableArea)+' m² · '+(e.priceAreaBasis==='advertised_reference'?'mediana anunciada':e.priceAreaBasis==='covered'?'cubierta supuesta':'total supuesto'),'est-text'),td(pct(e.monthlyPct),e.units30!==null?fmt(e.units30,2)+' unidades / 30 d · '+rateText:'Sin base','est-text'),rateCell({...scope,floor}));rows.append(tr);
 }
 const completeSum=key=>scenario.every(e=>e[key]!==null)?scenario.reduce((s,e)=>s+e[key],0):null;
 metric(metrics,'Niveles simulados',scenario.length);metric(metrics,'Unidades supuestas',completeSum('unitsPerLevel'));metric(metrics,'Área cubierta estimada (m²)',fmt(completeSum('coveredLevel'),0));metric(metrics,'Área exterior estimada (m²)',fmt(completeSum('outdoorLevel'),0));metric(metrics,'Ventas hipotéticas / 30 días',fmt(completeSum('units30'),2));
 const max=Math.max(1,...scenario.map(e=>e.coveredLevel||0));for(const e of [...scenario].reverse()){const row=mk('div',undefined,'v-level '+(e.floor===0?'ground':e.floor<0?'below':'')),block=mk('div',e.coveredLevel!==null?fmt(e.coveredLevel,0)+' m²':'Sin área','v-level-block');block.style.width=e.coveredLevel!==null?Math.max(22,100*e.coveredLevel/max)+'%':'100%';row.append(mk('b',fl(e.floor)),block,mk('span',e.streetRelative!==null?'calle '+fmt(e.streetRelative)+' m':'cota —'));profile.append(row)}
}
function renderCuts(){const table=$('cutRows');table.replaceChildren();for(const [i,c] of cuts.entries()){const tr=mk('tr'),action=mk('td'),b=mk('button','Eliminar');b.type='button';b.onclick=()=>{cuts.splice(i,1);const ok=localSave();msg('cutsStatus',ok?'Corte eliminado.':'Corte eliminado de la sesión; no se pudo guardar.',!ok);afterCuts()};action.append(b);tr.append(td(projectName(c.project),c.block||'Sin bloque'),td(fl(c.floor)),td(c.beds==='all'?'Todas':c.beds),td(c.date),td(c.sold+' / '+c.total),td(c.source),action);table.append(tr)}if(!cuts.length)empty('cutRows','Todavía no hay cortes por nivel. No se ha inferido la absorción de los anuncios.',7)}
function afterCuts(){chooseBlocks('vBlock',$('vProject').value,true);chooseBlocks('sBlock',$('sProject').value,false);renderCuts();renderObservations();renderScenario()}
function addCuts(incoming){const key=c=>JSON.stringify([c.project,c.block,c.floor,c.beds,c.date,c.sold,c.total,c.source]);const known=new Set(cuts.map(key));let added=0;for(const c of incoming){if(!known.has(key(c))){cuts.push(c);known.add(key(c));added++}}return added}
$('cutForm').onsubmit=e=>{e.preventDefault();const c={project:$('cProject').value,block:$('cBlock').value.trim(),floor:val('cFloor'),beds:$('cBeds').value,date:$('cDate').value,total:val('cTotal'),sold:val('cSold'),source:$('cSource').value.trim()};if(!validFloorCut(c)){msg('cutsStatus','Corte inválido: ventas no pueden superar unidades originales; completa la fuente y fecha.',true);return}const added=addCuts([c]),ok=localSave();msg('cutsStatus',added?(ok?'Corte guardado en este navegador.':'Corte añadido a la sesión; exporta para conservarlo.'):'Corte idéntico ya registrado.',!ok);afterCuts()};
$('cutsImport').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>2e6)throw Error();const a=JSON.parse(await f.text());if(!Array.isArray(a)||a.length>5000||!a.every(validFloorCut))throw Error();const n=addCuts(a),ok=localSave();msg('cutsStatus',n+' cortes nuevos importados.'+(ok?'':' No se pudo guardar en el navegador.'),!ok);afterCuts()}catch{msg('cutsStatus','Archivo inválido. Usa el JSON exportado con cortes válidos.',true)}finally{e.target.value=''}};
$('cutsDownload').onclick=()=>download('Atlas-Quito-Cortes-Nivel.json',JSON.stringify(cuts,null,2),'application/json');
$('cutsCsv').onclick=()=>csv('Atlas-Quito-Cortes-Nivel.csv',['proyecto_id','bloque','nivel','dormitorios','fecha','vendidas_acumuladas','oferta_original','fuente_declarada','tipo_evidencia'],cuts.map(c=>[c.project,c.block,c.floor,c.beds,c.date,c.sold,c.total,c.source,'corte_aportado_por_usuario']));
$('unitDownload').onclick=()=>adExport(unitRows,'Atlas-Quito-Arquitectura-Observaciones.csv');
$('floorDownload').onclick=()=>csv('Atlas-Quito-Arquitectura-Niveles.csv',['proyecto_id','bloque','nivel','dormitorios_filtro','muestras','area_anunciada_parcial_m2','area_cubierta_mediana_proxy_m2','numero_proxies','exterior_mediana_m2','precio_mediano_m2_anunciado','precio_mediano_m2_construccion','precio_anunciado_n','precio_construccion_n','ventas_pct_corte','velocidad_30_dias_corte','absorcion_pct_oferta_original_30_dias','fecha_corte','fecha_anterior','fuente_corte','conflicto','fuentes_anuncios','fecha_consulta'],floors.flatMap(f=>{const rate=actualRates(f);return(rate.length?rate:[null]).map(r=>[f.project,f.block,f.floor,$('vBeds').value,f.n,f.areaCount?f.areaSum:null,f.coveredMedian,f.proxyCount,f.outdoorMedian,f.priceTotalMedian,f.priceCoveredMedian,f.priceTotalCount,f.priceCoveredCount,r?.soldPct,r?.velocity,r?.monthlyPct,r?.latest.date,r?.previous?.date,r?.source,r?.conflict,[...new Set(f.units.map(u=>u.source))].join(' | '),docs.retrieved])}));
$('scenarioDownload').onclick=()=>csv('Atlas-Quito-Arquitectura-Escenario.csv',['tipo_evidencia','proyecto_referencia_id','bloque','dormitorios','nivel','n_muestras_nivel','n_muestras_bloque','unidades_supuesto','base_unidades','cota_pb_vs_calle_supuesto_m','cota_terreno_vs_calle_supuesto_m','punto_terreno','altura_entrepiso_supuesto_m','nivel_vs_calle_estimado_m','nivel_vs_terreno_estimado_m','area_cubierta_unidad_est_m2','base_area_cubierta','area_exterior_unidad_est_m2','base_exterior','supuesto_definicion_area','area_m2_usada_precio_unidad','area_vendible_cubierta_nivel_est_m2','area_exterior_nivel_est_m2','area_total_nivel_est_m2','precio_m2_anunciado_base','base_precio','crecimiento_anual_supuesto_pct','horizonte_meses','precio_m2_futuro_escenario','precio_unidad_base_escenario','precio_unidad_futuro_escenario','absorcion_pct_30d_supuesto','unidades_30d_supuesto','metodo_tasa','base_tasa_nivel','fuente_corte_nivel','fecha_corte_nivel','ventas_pct_proyecto_fuente','fecha_pct_proyecto','fuente_pct_proyecto','meses_supuesto','fuentes_anuncios','fecha_consulta'],scenario.map(e=>{const m=scenarioMeta,c=m.projectCut;return['escenario_no_etiqueta',m.project,m.block,m.beds,e.floor,e.sampleCount,e.cohortCount,e.unitsPerLevel,e.unitBasis,m.groundOffset,m.terrainOffset,m.point,m.levelHeight,e.streetRelative,e.terrainRelative,e.coveredPerUnit,e.coveredBasis,e.outdoorPerUnit,e.outdoorBasis,m.areaAssumption,e.billableArea,e.coveredLevel,e.outdoorLevel,e.totalLevel,e.priceM2,e.priceBasis,m.growthPct,m.horizon,e.futurePriceM2,e.unitAsk,e.futureUnitAsk,e.monthlyPct,e.units30,m.rateMode,e.rateBasis,e.priorSource,e.priorDate,c?.sold,c?.observed,c?.source,m.elapsedMonths,e.sources,m.sourceDate]}));
function resetMarketScope(){
 $('vLat').value='';$('vLon').value='';$('vRadius').value='0';$('vStage').value='all';$('vBeds').value='all';
 floorFilter='all';refreshEligible();$('vProject').value='all';chooseBlocks('vBlock','all',true,'all');renderObservations();renderScenario();
 $('geoControls').open=false;
}
$('resetMarketFilters').onclick=()=>{resetMarketScope();msg('guideExampleStatus','');$('vProject').focus()};
$('loadGuideExample').onclick=()=>{
 resetMarketScope();
 const p='uribe:aquarela',block='Violette';
 if(!eligible.some(x=>x.id===p)||!docs.units.some(u=>u.project===p&&u.block===block&&u.beds===2)){msg('guideExampleStatus','El ejemplo no está disponible en el catálogo cargado.',true);return}
 $('vProject').value=p;chooseBlocks('vBlock',p,true,block);$('vBeds').value='2';floorFilter='all';renderObservations();renderScenario();
 msg('guideExampleStatus','Ejemplo cargado: '+fmt(unitRows.length,0)+' anuncios de Aquarela, bloque Violette, 2 dormitorios. No se crearon cortes de ventas.');
 $('comparar').scrollIntoView({block:'start'});$('vProject').focus({preventScroll:true});
};
for(const id of ['vLat','vLon','vRadius','vStage'])$(id).addEventListener('change',()=>refreshEligible());
$('vProject').onchange=()=>{chooseBlocks('vBlock',$('vProject').value,true);renderObservations()};
$('vFloor').onchange=()=>{floorFilter=$('vFloor').value;renderObservations()};
$('vBlock').onchange=renderObservations;$('vBeds').onchange=()=>{renderObservations();renderScenario()};
$('sProject').onchange=()=>{chooseBlocks('sBlock',$('sProject').value);resetScenarioRange();renderScenario()};$('sBlock').onchange=()=>{resetScenarioRange();renderScenario()};
for(const id of ['sFirst','sLast','sUnits','sGround','sHeight','sTerrain','sPoint','sAreaAssumption','sCovered','sOutdoor','sPrice','sRateMode','sRate','sMonths','sGrowth','sHorizon'])$(id).addEventListener('input',renderScenario);
$('printVertical').onclick=()=>print();
(async()=>{
 for(const [id,k] of [['vLat','lat'],['vLon','lon'],['sGround','ground'],['sTerrain','terrain'],['sHeight','height']])if(query.has(k)&&query.get(k)!==''&&Number.isFinite(Number(query.get(k))))$(id).value=query.get(k);
 if(["Frente","Centro","Fondo","Otro punto"].includes(query.get("point"))) $("sPoint").value=query.get("point");
 if(query.has('radius')&&['0','500','1000','2000','3000','5000','10000'].includes(query.get('radius')))$('vRadius').value=query.get('radius');
 if(['all','1','2','3','4'].includes(query.get('beds')))$('vBeds').value=query.get('beds');
 if(Number($('vRadius').value)>0||query.has('lat')||query.has('lon'))$('geoControls').open=true;
 const [live,local,ref]=await Promise.allSettled([read('https://atlas-quito-inmobiliario.sleek-buddy-0300.chatgpt.site/api/catalog',6000),read('./inventory.json'),read('./benchmark-data.json?v=2026-12-28-crossref')]);
 const good=x=>x?.canEdit===false&&Array.isArray(x.projects)&&x.projects.length&&!x.reports?.length;
 if(live.status==='fulfilled'&&good(live.value)){catalog=live.value;msg('catalogState','Catálogo público en línea · fechas individuales según fuente.')}
 else if(local.status==='fulfilled'&&good(local.value)){catalog=local.value;msg('catalogState','Copia pública 12/12/2026 · no inventario en tiempo real.')}
 else{msg('catalogState','No se pudo cargar el catálogo.',true);return}
 if(ref.status==='fulfilled'&&Array.isArray(ref.value.units)&&Array.isArray(ref.value.buildings)){docs=ref.value;$('catalogState').textContent+=' '+docs.units.length+' anuncios con nivel; consulta '+docs.retrieved+'.'}else $('catalogState').textContent+=' No se pudieron cargar las fichas arquitectónicas.';
 catalog={...catalog,projects:applyLocationReview(catalog.projects,docs.locationReview)};projectIndex=new Map(catalog.projects.map(p=>[p.id,p]));renderCrossCoverage();refreshEligible(true);$('resetMarketFilters').disabled=false;$('loadGuideExample').disabled=!docs.units.some(u=>u.project==='uribe:aquarela'&&u.block==='Violette'&&u.beds===2)||!projectIndex.has('uribe:aquarela');if(!$('sProject').value)return;resetScenarioRange();renderScenario();renderCuts();
})();
