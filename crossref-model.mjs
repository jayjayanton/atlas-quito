// Exact joins by catalogue project ID; aggregate typologies are never unit-level observations.
const validPoint=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
export function propertyClass(label){
 const l=String(label??'').trim().toLowerCase();
 if(['departamento','suite','estudio'].includes(l))return 'apartamento';
 if(l==='casa')return 'casa';
 if(l==='oficina')return 'oficina';
 if(['vis','vip'].includes(l))return 'vis_vip_tipo_fisico_no_confirmado';
 return 'sin_clasificar';
}
export function crossrefTypologies(projects){
 return projects.flatMap(p=>(p.types||[]).map((t,i)=>({project:p.id,projectName:p.name,developer:p.developer,zone:p.zone,stage:p.stage,feed:p.feed,source:p.source,observed:p.asOf||null,lat:p.lat,lon:p.lon,typologyRef:p.id+':tipo:'+i,label:t.label,propertyClass:propertyClass(t.label),beds:t.beds??null,min:t.min??null,max:t.max??null,price:t.price??null,floor:null,evidence:'tipologia_agregada_no_unidad'})));
}
export function crossrefAdvertised(projects,market){
 const index=new Map(projects.map(p=>[p.id,p]));
 return market.flatMap(m=>{
 const p=index.get(m.project);if(!p||!Array.isArray(m.units))return [];
 const classes=[...new Set((p.types||[]).map(t=>propertyClass(t.label)))],kind=classes.length===1?classes[0]:'tipo_no_confirmado';
 return [...new Set(m.units.map(String))].map(ref=>({project:p.id,projectName:p.name,developer:p.developer,zone:p.zone,source:p.source,observed:m.observed,reference:ref,propertyClass:kind,floor:null,evidence:'referencia_publicada_no_venta'}));
 });
}
export function applyLocationReview(projects,reviews={}){
 return projects.map(p=>{const r=reviews[p.id];if(!validPoint(r)||typeof r.source!=='string')return p;
 return {...p,catalogLat:p.lat,catalogLon:p.lon,lat:r.lat,lon:r.lon,precision:'Punto comercial aprox. · revisión cruzada',locationReview:r};});
}
