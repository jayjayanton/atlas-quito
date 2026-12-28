// Pure shared contract: point-to-point spherical distances, not parcel-edge distances.
export const RADII=[500,2000,5000], EARTH=6371008.8;
export function validPoint(p){return typeof p?.lat==='number'&&typeof p?.lon==='number'&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180}
export function distance(a,b){if(!validPoint(a)||!validPoint(b))return null;const r=Math.PI/180,dLat=(b.lat-a.lat)*r,dLon=(b.lon-a.lon)*r;const h=Math.sin(dLat/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dLon/2)**2;return EARTH*2*Math.asin(Math.min(1,Math.sqrt(h)))}
export function nearby(p,catalog,evidence,docs,base=3,radius=5000){
 if(!validPoint(p)||!RADII.includes(radius))throw Error('Coordenadas o radio inválidos');
 const matches=Array.isArray(evidence?.projects)?evidence.projects:[],records=Array.isArray(catalog?.projects)?catalog.projects:[],byId=new Map(records.map(x=>[x.id,x]));
 const known=new Set(matches.flatMap(x=>x.catalog_ids||[]));
 const docRows=(docs?.buildings||[]).filter(x=>!known.has(x.project)&&Number.isFinite(x.levels)&&x.levels>0).map(x=>{const c=byId.get(x.project);return c?{id:x.project,name:x.label||c.name,kind:'Proyecto',lat:c.lat,lon:c.lon,levels:x.levels,level_note:x.levelsNote||'Niveles publicados sin referencia a rasante.',status:c.stage||'Por verificar',status_note:'Estado del catálogo, no constatación de obra.',location_note:'Punto del catálogo: '+(c.precision||'precisión por verificar'),sources:[{label:'Fuente de arquitectura Atlas',url:x.source}],catalog_ids:[c.id],units:x.residences??null,zoning:[],sector:c.zone||''}:null}).filter(Boolean);
 const all=[...matches,...docRows].map(x=>({...x,distance_m:distance(p,x)}));
 const located=all.filter(x=>x.distance_m!==null&&x.distance_m<=radius).sort((a,b)=>a.distance_m-b.distance_m);
 const candidates=records.filter(validPoint).map(x=>({...x,distance_m:distance(p,x)})).filter(x=>x.distance_m<=radius).sort((a,b)=>a.distance_m-b.distance_m);
 const rings=RADII.map(r=>({radius_m:r,records:records.filter(x=>validPoint(x)&&distance(p,x)<=r).length,reviewed:all.filter(x=>x.distance_m!==null&&x.distance_m<=r).length,higher:all.filter(x=>x.distance_m!==null&&x.distance_m<=r&&typeof x.levels==='number'&&x.levels>base).length}));
 return {located,candidates,rings,unlocated:matches.filter(x=>!validPoint(x)),base,catalogAvailable:Array.isArray(catalog?.projects),reviewedDate:evidence?.reviewed||null};
}
