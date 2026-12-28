export const criteria = [
 {key:"roads",label:"Vías principales",weight:1,kind:"distance"},
 {key:"schools",label:"Escuelas y colegios",weight:1,kind:"count"},
 {key:"hospitals",label:"Hospitales",weight:1,kind:"count"},
 {key:"malls",label:"Centros comerciales",weight:0,kind:"distance"},
 {key:"urban",label:"Centros urbanos",weight:0,kind:"distance"},
 {key:"tourism",label:"Atractivos turísticos",weight:0,kind:"distance"}
];
const R=6371008.8, rad=Math.PI/180;
export function validPoint(p){return p && Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180}
export function offsets(p,origin){return [(p.lon-origin.lon)*rad*R*Math.cos(origin.lat*rad),(p.lat-origin.lat)*rad*R]}
export function shift(p,x,y){return {lat:p.lat+y/R/rad,lon:p.lon+x/(R*Math.cos(p.lat*rad))/rad}}
export function makeGrid(center,radius,step=500){
 const out=[];for(let y=-Math.floor(radius/step)*step;y<=radius;y+=step)for(let x=-Math.floor(radius/step)*step;x<=radius;x+=step)if(Math.hypot(x,y)<=radius)out.push({...shift(center,x,y),id:`C${out.length+1}`,x,y});return out
}
export function segmentDistance(p,a,b){const [ax,ay]=offsets(a,p),[bx,by]=offsets(b,p),dx=bx-ax,dy=by-ay,len=dx*dx+dy*dy,t=len?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/len)):0;return Math.hypot(ax+t*dx,ay+t*dy)}
export function parseOSM(payload){
 if(!Array.isArray(payload?.elements)||payload.remark)throw Error("La consulta OSM no fue completa.");
 const out={roads:[],schools:[],hospitals:[],malls:[],urban:[],tourism:[]};
 for(const e of payload.elements){
 const t=e.tags||{},p=e.type==="node"?{lat:e.lat,lon:e.lon}:{lat:e.center?.lat,lon:e.center?.lon};
 if(e.type==="way"&&/^(motorway|trunk|primary|secondary)(_link)?$/.test(t.highway||"")&&Array.isArray(e.geometry)){
 for(let i=1;i<e.geometry.length;i++){const a=e.geometry[i-1],b=e.geometry[i];if(validPoint(a)&&validPoint(b))out.roads.push([a,b]);} }
 if(!validPoint(p))continue;
 const record={...p,name:t.name||"",id:e.type+"/"+e.id};
 if(t.amenity==="school")out.schools.push(record);
 if(t.amenity==="hospital"||t.healthcare==="hospital")out.hospitals.push(record);
 if(t.shop==="mall")out.malls.push(record);
 if(/^(city|town|village|suburb)$/.test(t.place||""))out.urban.push(record);
 if(/^(attraction|museum|viewpoint|theme_park|zoo)$/.test(t.tourism||""))out.tourism.push(record);
 }
 // Named, nearby duplicate point/polygon records are merged; distinct unnamed records retained.
 for(const k of Object.keys(out).filter(k=>k!=="roads")){
 const dedup=[];for(const p of out[k])if(!dedup.some(q=>q.id===p.id||(p.name&&q.name.toLowerCase()===p.name.toLowerCase()&&Math.hypot(...offsets(p,q))<80)))dedup.push(p);out[k]=dedup;
 }return out
}
export function measure(p,data,serviceRadius,roadRadius){
 const result={};let best=Infinity;
 for(const [a,b] of data.roads)best=Math.min(best,segmentDistance(p,a,b));
 result.roads=Number.isFinite(best)&&best<=roadRadius?best:null;
 for(const {key,kind} of criteria.slice(1)){
 const distances=data[key].map(q=>Math.hypot(...offsets(q,p)));
 result[key]=kind==="count"?distances.filter(d=>d<=serviceRadius).length:distances.reduce((n,d)=>Math.min(n,d),Infinity);
 if(kind!=="count"&&result[key]>serviceRadius)result[key]=null;
 }return result
}
export function evaluate(points,data,weights,serviceRadius,roadRadius){
 const measured=points.map(p=>({...p,raw:measure(p,data,serviceRadius,roadRadius)}));
 const max={schools:Math.max(0,...measured.map(p=>p.raw.schools)),hospitals:Math.max(0,...measured.map(p=>p.raw.hospitals))};
 const total=criteria.reduce((n,c)=>n+(Math.max(0,Number(weights[c.key])||0)),0);
 return measured.map(p=>{
 let score=0;const parts={};
 for(const c of criteria){const raw=p.raw[c.key],limit=c.key==="roads"?roadRadius:serviceRadius;
 const s=c.kind==="count"?(max[c.key]?100*raw/max[c.key]:0):(raw===null?0:Math.max(0,100*(1-raw/limit)));
 const weight=total?Math.max(0,Number(weights[c.key])||0)/total:0;parts[c.key]={score:s,weight,contribution:s*weight};score+=s*weight;}
 return {...p,parts,score:total?score:null,max};});
}
export function terrain({street,front,middle,rear,depth,levelHeight}){
 if(![street,front,middle,rear].every(Number.isFinite))return null;
 const levels=[front,middle,rear].map(z=>z-street),mean=levels.reduce((a,b)=>a+b,0)/3;
 return {levels,mean,relief:Math.max(...levels)-Math.min(...levels),rise:rear-front,slope:Number.isFinite(depth)&&depth>0?(rear-front)/depth*100:null,
  positive:Math.max(0,...levels),negative:Math.max(0,-Math.min(...levels)),
  equivalent:Number.isFinite(levelHeight)&&levelHeight>0?Math.max(0,...levels.map(Math.abs))/levelHeight:null};
}
export function economics({base,extraFloors,areaPerFloor,efficiency,land}){
 if(![base,extraFloors,areaPerFloor,efficiency,land].every(Number.isFinite)||base<=0||extraFloors<0||!Number.isInteger(extraFloors)||areaPerFloor<0||efficiency<0||efficiency>100||land<0)return null;
 const increment=extraFloors*areaPerFloor*efficiency/100,total=base+increment;
 return {increment,total,baseline:land/base,scenario:land/total,savings:100*(1-base/total)};
}
