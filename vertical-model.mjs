// Floor-level observations and expressly hypothetical scenario calculations.
const num=v=>typeof v==='number'&&Number.isFinite(v);
const pos=v=>num(v)&&v>0;
const count=v=>Number.isInteger(v)&&v>=0;
export const median=xs=>{const s=xs.filter(num).sort((a,b)=>a-b);return s.length?(s[Math.floor((s.length-1)/2)]+s[Math.ceil((s.length-1)/2)])/2:null};
export function floorNumber(u){
 const k=String(u.floor??'').trim();
 if(u.group==='ground'||/^planta baja$/i.test(k))return 0;
 if(!/^-?\d+$/.test(k))return null;const f=Number(k);return Number.isInteger(f)&&Math.abs(f)<=100?f:null;
}
// Nominal floor categories; do not infer street-relative elevation or basement approval.
export const floorCategory=floor=>floor===null?'unknown':floor<0?'below':floor===0?'ground':'upper';
export function matchesFloor(floor,filter='all'){
 if(filter==='all')return true;
 if(['ground','upper','below','unknown'].includes(filter))return floorCategory(floor)===filter;
 if(/^floor:-?\d+$/.test(filter))return floor!==null&&floor===Number(filter.slice(6));
 return false;
}
export function floorFilterSummary(units){
 const counts={all:units.length,ground:0,upper:0,below:0,unknown:0},levels=new Map();
 for(const u of units){const f=floorNumber(u);counts[floorCategory(f)]++;if(f!==null)levels.set(f,(levels.get(f)||0)+1)}
 return {counts,levels:[...levels].sort(([a],[b])=>a-b)};
}
export function unitMetrics(u,{areaAssumption="none"}={}){
 const area=pos(u.area)?u.area:null,construction=pos(u.construction)?u.construction:null,outdoor=num(u.outdoor)&&u.outdoor>=0?u.outdoor:null,price=pos(u.price)?u.price:null;
 // The remainder is a proxy, not certified covered/sellable area.
 const totalBasis=u.areaBasis==="total_confirmada"||areaAssumption==="total";
 const subtractProxy=totalBasis&&area!==null&&outdoor!==null&&area>outdoor?area-outdoor:null;
 const coveredProxy=areaAssumption==="covered"&&area!==null?area:null;
 const proxy=subtractProxy??coveredProxy;
 return {area,construction,outdoor,price,covered:construction??proxy,coveredBasis:construction!==null?'construction':subtractProxy!==null?'area_minus_outdoor_proxy':coveredProxy!==null?'advertised_area_as_covered_proxy':null,
 priceTotal:price!==null&&area!==null?price/area:null,priceCovered:price!==null&&construction!==null?price/construction:null};
}
export function groupFloors(units,options={}){
 const g=new Map();
 for(const u of units){const f=floorNumber(u);if(f===null)continue;const key=JSON.stringify([u.project,u.block||'',f]);if(!g.has(key))g.set(key,{project:u.project,block:u.block||'',floor:f,units:[]});g.get(key).units.push(u)}
 return [...g.values()].map(r=>{const m=r.units.map(u=>unitMetrics(u,options));return {...r,n:r.units.length,areaCount:m.filter(x=>x.area!==null).length,areaSum:m.filter(x=>x.area!==null).reduce((s,x)=>s+x.area,0),coveredCount:m.filter(x=>x.covered!==null).length,proxyCount:m.filter(x=>x.coveredBasis&&x.coveredBasis!=='construction').length,coveredMedian:median(m.map(x=>x.covered)),areaMedian:median(m.map(x=>x.area)),outdoorMedian:median(m.map(x=>x.outdoor)),outdoorCount:m.filter(x=>x.outdoor!==null&&x.outdoor>0).length,knownOutdoor:m.filter(x=>x.outdoor!==null).length,priceTotalMedian:median(m.map(x=>x.priceTotal)),priceTotalCount:m.filter(x=>x.priceTotal!==null).length,priceCoveredMedian:median(m.map(x=>x.priceCovered)),priceCoveredCount:m.filter(x=>x.priceCovered!==null).length}}).sort((a,b)=>a.project.localeCompare(b.project)||a.block.localeCompare(b.block)||a.floor-b.floor);
}
const isoDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function validFloorCut(c){return c&&typeof c.project==='string'&&c.project.length>0&&typeof c.block==='string'&&Number.isInteger(c.floor)&&Math.abs(c.floor)<=100&&typeof c.beds==='string'&&/^(all|[1-9]\d?)$/.test(c.beds)&&typeof c.source==='string'&&c.source.trim().length>0&&isoDate(c.date)&&count(c.sold)&&count(c.total)&&c.total>0&&c.sold<=c.total}
export function floorAbsorption(cuts,scope){
 const own=cuts.filter(c=>validFloorCut(c)&&c.project===scope.project&&c.block===scope.block&&c.floor===scope.floor&&c.beds===scope.beds);
 const groups=new Map();for(const c of own){const key=c.source.trim();if(!groups.has(key))groups.set(key,[]);groups.get(key).push(c)}
 return [...groups].map(([source,rows])=>{
  const a=[...rows].sort((x,y)=>y.date.localeCompare(x.date)),latest=a[0],previous=a.find(x=>x.date<latest.date);
  const conflicts=d=>a.filter(x=>x.date===d.date).some(x=>x.total!==d.total||x.sold!==d.sold);
  const latestConflict=conflicts(latest),prevConflict=previous&&conflicts(previous);
  const days=previous?(Date.parse(latest.date)-Date.parse(previous.date))/86400000:null;
  const comparable=!latestConflict&&!prevConflict&&previous&&days>0&&latest.total===previous.total&&latest.sold>=previous.sold;
  const velocity=comparable?(latest.sold-previous.sold)*30/days:null;
  return {source,latest,previous:previous??null,conflict:!!(latestConflict||prevConflict),soldPct:latestConflict?null:100*latest.sold/latest.total,velocity,monthlyPct:velocity!==null?100*velocity/latest.total:null,days};
 }).sort((a,b)=>b.latest.date.localeCompare(a.latest.date)||a.source.localeCompare(b.source));
}
// Average of individual asking-price ratios, not a transaction price or a sum-of-areas ratio.
const mean=values=>values.length?values.reduce((s,v)=>s+v,0)/values.length:null;
export function comparableFloorSeries(cuts){
 const groups=new Map();
 for(const c of cuts.filter(validFloorCut)){
  const key=JSON.stringify([c.project,c.block,c.floor,c.beds]);
  if(!groups.has(key))groups.set(key,{scope:{project:c.project,block:c.block,floor:c.floor,beds:c.beds},cuts:[]});
  groups.get(key).cuts.push(c);
 }
 // A blank block could overlap a named block of the same project/floor/bedroom scope.
 const namedBlocks=new Set([...groups.values()].filter(g=>g.scope.block!=='').map(g=>JSON.stringify([g.scope.project,g.scope.floor,g.scope.beds])));
 const usable=[],excluded=[];
 for(const {scope,cuts:own} of groups.values()){
  if(scope.block===''&&namedBlocks.has(JSON.stringify([scope.project,scope.floor,scope.beds]))){excluded.push({...scope,reason:'bloque_no_desambiguado'});continue}
  const candidates=floorAbsorption(own,scope).filter(r=>r.monthlyPct!==null);
  if(!candidates.length){excluded.push({...scope,reason:'sin_dos_cortes_compatibles'});continue}
  const signature=r=>JSON.stringify([r.previous.date,r.latest.date,r.latest.total,r.previous.sold,r.latest.sold]);
  if(new Set(candidates.map(signature)).size>1){excluded.push({...scope,reason:'fuentes_no_coincidentes'});continue}
  const r=candidates[0];
  usable.push({...scope,...r,sources:candidates.map(x=>x.source),original:r.latest.total});
 }
 return {usable,excluded};
}
function aggregateFloorSeries(series){
 const original=series.reduce((sum,r)=>sum+r.original,0);
 const velocity=series.reduce((sum,r)=>sum+r.velocity,0);
 return {series:series.length,original,velocity:original?velocity:null,monthlyPct:original?100*velocity/original:null,
  soldDuring:series.reduce((sum,r)=>sum+r.latest.sold-r.previous.sold,0),
  since:series.length?series.map(r=>r.previous.date).sort()[0]:null,
  until:series.length?series.map(r=>r.latest.date).sort().at(-1):null,
  windowCount:new Set(series.map(r=>JSON.stringify([r.previous.date,r.latest.date]))).size};
}
export function floorPerformance(units,cuts,extra=[]){
 const series=comparableFloorSeries(cuts);
 const keys=[...new Set(['all','ground','upper','below','unknown',...extra])];
 const rows=keys.map(key=>{
  const selected=units.filter(u=>matchesFloor(floorNumber(u),key)),m=selected.map(u=>unitMetrics(u));
  const advertised=m.map(x=>x.priceTotal).filter(num),construction=m.map(x=>x.priceCovered).filter(num);
  const r=aggregateFloorSeries(series.usable.filter(x=>matchesFloor(x.floor,key)));
  return {key,n:selected.length,projects:new Set(selected.map(u=>u.project)).size,
   advertisedMean:mean(advertised),advertisedCount:advertised.length,constructionMean:mean(construction),constructionCount:construction.length,
   ...r,excluded:series.excluded.filter(x=>matchesFloor(x.floor,key)).length};
 });
 // Match ground vs upper within the same project, block, bedroom definition, source and date window.
 // For paired cohorts, weight each cohort equally after inventory-weighting the floors within it.
 const groups=new Map();
 for(const r of series.usable.filter(r=>r.floor>=0)){
  const key=JSON.stringify([r.project,r.block,r.beds,r.source,r.previous.date,r.latest.date]);
  if(!groups.has(key))groups.set(key,{ground:[],upper:[]});
  groups.get(key)[floorCategory(r.floor)].push(r);
 }
 const pairs=[...groups.values()].filter(g=>g.ground.length&&g.upper.length).map(g=>({
  ground:aggregateFloorSeries(g.ground),upper:aggregateFloorSeries(g.upper)
 }));
 const groundMean=mean(pairs.map(p=>p.ground.monthlyPct)),upperMean=mean(pairs.map(p=>p.upper.monthlyPct));
 return {rows,pairs:{count:pairs.length,groundMean,upperMean,difference:groundMean===null?null:groundMean-upperMean}};
}
export function estimateLevel({floor,sampled,cohort,unitsPerLevel,manualCovered=null,manualOutdoor=null,manualPrice=null,groundOffset=null,terrainOffset=null,levelHeight=3,monthlyPct=null,growthPct=0,horizon=0,priceAreaBasis="advertised_reference"}){
 const fallback=sampled||null;
 const choose=(own,all,manual)=>pos(manual)?{value:manual,basis:'manual'}:num(own)?{value:own,basis:'floor_sample'}:num(all)?{value:all,basis:'cohort_sample'}:{value:null,basis:'missing'};
 const covered=choose(fallback?.coveredMedian,cohort?.coveredMedian,manualCovered);
 const outdoor=num(manualOutdoor)&&manualOutdoor>=0?{value:manualOutdoor,basis:'manual'}:choose(fallback?.outdoorMedian,cohort?.outdoorMedian,null);
 const price=choose(fallback?.priceTotalMedian,cohort?.priceTotalMedian,manualPrice);
 const n=count(unitsPerLevel)&&unitsPerLevel>0?unitsPerLevel:null;
 const z=num(groundOffset)&&pos(levelHeight)&&Number.isInteger(floor)?groundOffset+floor*levelHeight:null;
 const total=covered.value!==null&&outdoor.value!==null?covered.value+outdoor.value:null;
 const rate=num(monthlyPct)&&monthlyPct>=0&&monthlyPct<=100?monthlyPct:null;
 const referenceArea=choose(fallback?.areaMedian,cohort?.areaMedian,null);
 const billable=priceAreaBasis==="total"?total:priceAreaBasis==="covered"?covered.value:referenceArea.value;
 const future=price.value!==null&&num(growthPct)&&growthPct>-100&&num(horizon)&&horizon>=0?price.value*Math.pow(1+growthPct/100,horizon/12):null;
 return{floor,unitsPerLevel:n,coveredPerUnit:covered.value,coveredBasis:covered.basis,outdoorPerUnit:outdoor.value,outdoorBasis:outdoor.basis,priceM2:price.value,priceBasis:price.basis,streetRelative:z,terrainRelative:z!==null&&num(terrainOffset)?z-terrainOffset:null,
 coveredLevel:n!==null&&covered.value!==null?n*covered.value:null,outdoorLevel:n!==null&&outdoor.value!==null?n*outdoor.value:null,totalLevel:n!==null&&total!==null?n*total:null,monthlyPct:rate,units30:n!==null&&rate!==null?n*rate/100:null,futurePriceM2:future,priceAreaBasis,billableArea:billable,unitAsk:billable!==null&&price.value!==null?billable*price.value:null,futureUnitAsk:billable!==null&&future!==null?billable*future:null};
}
export function cohortStats(units,options={}){const m=units.map(u=>unitMetrics(u,options));return {areaMedian:median(m.map(x=>x.area)),coveredMedian:median(m.map(x=>x.covered)),outdoorMedian:median(m.map(x=>x.outdoor)),priceTotalMedian:median(m.map(x=>x.priceTotal))}}
export function projectRate(soldPct,months){return num(soldPct)&&soldPct>=0&&soldPct<=100&&pos(months)?Math.min(100,soldPct/months):null}
