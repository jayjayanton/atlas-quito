import {validPoint,offsets} from "./suitability-model.mjs";
const positive=n=>typeof n==="number"&&Number.isFinite(n)&&n>0;
const pct=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0&&n<=100;
const whole=n=>Number.isInteger(n)&&n>=0;
export const stageGroup=s=>["Entregado","Terminado"].includes(s)?"complete":["En construcción","En acabados"].includes(s)?"building":["Sin construir","En planos","Anunciado"].includes(s)?"plan":"unknown";
export function latestBy(items,key,date="observed"){
 const groups=new Map();
 for(const x of items){if(typeof x[date]!=="string"||!Number.isFinite(Date.parse(x[date])))continue;const k=key(x),prev=groups.get(k);
 if(!prev||x[date]>prev[date])groups.set(k,x);}
 return [...groups.values()];
}
export function selectComparables(projects,center,radius,{stage="all",developer="all",source="portfolio",beds="all",unitBedsIds=[]}={}){
 if(!validPoint(center)||!positive(radius))return [];
 const linked=new Set(projects.flatMap(p=>p.registrations||[])),ids=new Set();
 return projects.filter(p=>{
 if(!p?.id||ids.has(p.id))return false;ids.add(p.id);
 return validPoint(p)&&(!p.registration||!linked.has(p.registration))&&(source==="all"||p.feed!=="registro")&&(stage==="all"||stage==="documented"&&stageGroup(p.stage)!=="unknown"||stageGroup(p.stage)===stage)&&(developer==="all"||p.developer===developer)&&(beds==="all"||(p.types||[]).some(t=>t.beds===Number(beds))||unitBedsIds.includes(p.id));
 }).map(p=>({...p,distance:Math.hypot(...offsets(p,center))})).filter(p=>p.distance<=radius).sort((a,b)=>a.distance-b.distance||a.name.localeCompare(b.name,"es"));
}
function validCut(c){
 if(typeof c.observed!=="string"||!Number.isFinite(Date.parse(c.observed)))return false;
 if(c.kind==="percent")return pct(c.value);
 if(!whole(c.value))return false;
 if(c.kind==="sales")return whole(c.total)&&c.total>0&&c.value<=c.total&&(c.available==null||whole(c.available)&&c.available+c.value<=c.total);
 if(c.kind==="available")return c.total==null||whole(c.total)&&c.total>0&&c.value<=c.total;
 return false;
}
export function readingsFor(project,cuts,market){
 const own=cuts.filter(c=>c.project===project.id&&validCut(c));
 // Preserve distinct sources, phases and typologies; suppress same-date contradictions, do not average percentages.
 const buckets=new Map();
 for(const c of own){const k=JSON.stringify([c.kind,c.origin,c.source,c.phase||"",c.model||""]);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(c)}
 const readings=[];
 for(const a of buckets.values()){
 const latest=[...a].sort((x,y)=>y.observed.localeCompare(x.observed))[0],same=a.filter(x=>x.observed===latest.observed);
 const conflict=same.some(x=>x.value!==latest.value||x.total!==latest.total||x.available!==latest.available);
 const sold=conflict?null:latest.kind==="percent"?latest.value:latest.kind==="sales"?100*latest.value/latest.total:null;
 const open=conflict?null:latest.kind==="available"?latest.value:latest.kind==="sales"&&whole(latest.available)?latest.available:null;
 const openPct=open!==null&&positive(latest.total)?100*open/latest.total:null;
 const older=a.filter(x=>x.observed<latest.observed).sort((x,y)=>y.observed.localeCompare(x.observed))[0];
 const priorConflict=older&&a.filter(x=>x.observed===older.observed).some(x=>x.value!==older.value||x.total!==older.total||x.available!==older.available);
 const days=older?(Date.parse(latest.observed)-Date.parse(older.observed))/86400000:0;
 // Mirror documented absorption rule: only manually documented sale counts with unchanged total; percentages alone are not velocity.
 const velocity=!conflict&&!priorConflict&&latest.kind==="sales"&&latest.origin==="manual"&&older&&days>0&&older.total===latest.total&&latest.value>=older.value?(latest.value-older.value)*30/days:null;
 readings.push({...latest,sold,unconfirmedRemainder:sold===null?null:100-sold,open,openPct,velocity,conflict});
 }
 const latestUnits=latestBy(market.filter(m=>m.project===project.id&&Array.isArray(m.units)),()=>project.id)[0];
 const latestStatus=latestBy(market.filter(m=>m.project===project.id&&typeof m.status==="string"),()=>project.id)[0];
 // A list of announced unit IDs is not the total stock nor proof of sales.
 const status=latestStatus?.status||project.commercial||project.availability||"";
 const hasOffer=latestUnits?.units?.length>0||project.availability==="Sí"||/catálogo de disponibles|en venta/i.test(status);
 const soldOut=readings.some(c=>c.sold===100&&!c.phase&&!c.model)||/vendido según|^vendido$/i.test(status);
 const contradiction=soldOut&&hasOffer?"Oferta anunciada y señal de venta total; confirmar con el promotor.":null;
 return {readings,contradiction,listed:latestUnits?new Set(latestUnits.units.map(String)).size:null,listedDate:latestUnits?.observed||"",status,statusDate:latestStatus?.observed||""}
}
export function offeredPrice(p,beds="all"){const models=(p.types||[]).filter(t=>beds==="all"||t.beds===Number(beds));const prices=models.map(t=>t.price).filter(positive);return prices.length?Math.min(...prices):beds==="all"&&positive(p.projectPrice)?p.projectPrice:null}
export function unitSamples(units,comparables,{group="all",beds="all",project="all"}={}){
 const allowed=new Set(comparables.map(p=>p.id));
 return units.filter(u=>allowed.has(u.project)&&(project==="all"||u.project===project)&&(group==="all"||u.group===group)&&(beds==="all"||u.beds===Number(beds)));
}
export function summarizeComparables(rows,market,cuts,architectures,units){
 const stages={complete:0,building:0,plan:0,unknown:0};let sold=0,available=0,listed=0,architecture=0,samples=0;
 const archIds=new Set(architectures.map(a=>a.project)),unitIds=new Set(units.map(a=>a.project));
 for(const p of rows){stages[stageGroup(p.stage)]++;const r=readingsFor(p,cuts,market);if(r.readings.some(c=>c.sold!==null))sold++;if(r.readings.some(c=>c.openPct!==null))available++;if(r.listed!==null)listed++;if(archIds.has(p.id))architecture++;if(unitIds.has(p.id))samples++}
 return {count:rows.length,stages,sold,available,listed,architecture,samples,developers:new Set(rows.map(p=>p.developer).filter(Boolean)).size};
}
