import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {floorNumber,unitMetrics,groupFloors,floorAbsorption,validFloorCut,cohortStats,estimateLevel,projectRate} from './vertical-model.mjs';
const data=JSON.parse(fs.readFileSync(new URL('./benchmark-data.json',import.meta.url)));
test('nominal floor and area denominator are distinct, missing construction uses only an area proxy',()=>{const m=unitMetrics({price:300000,area:150,outdoor:50});assert.equal(m.priceTotal,2000);assert.equal(m.priceCovered,null);assert.equal(m.covered,null);assert.equal(m.coveredBasis,null);assert.equal(unitMetrics({price:300000,area:150,outdoor:50},{areaAssumption:"total"}).covered,100);assert.equal(unitMetrics({area:150,outdoor:50},{areaAssumption:"covered"}).covered,150);assert.equal(floorNumber({floor:'Planta baja',group:'ground'}),0);assert.equal(floorNumber({floor:'Piso sin dato'}),null)});
test('grouped by project, block, floor; no missing construction falsely treated as published',()=>{const g=groupFloors(data.units),v=g.find(f=>f.project==='uribe:aquarela'&&f.block==='Violette'&&f.floor===2);assert.equal(v.n,2);assert.equal(v.priceCoveredCount,1);assert.equal(v.proxyCount,0);assert.equal(v.coveredMedian,110);const assumed=groupFloors(data.units,{areaAssumption:"total"}).find(f=>f.project==="uribe:aquarela"&&f.block==="Violette"&&f.floor===2);assert.equal(assumed.proxyCount,1);assert.ok(Math.abs(assumed.coveredMedian-104.995)<1e-8);assert.ok(g.some(f=>f.block==='Soleil'&&f.floor===2))});
const scope={project:'p1',block:'A',floor:2,beds:'all'},cut=(date,sold,total=10,source='Promotor')=>({...scope,date,sold,total,source});
test('two compatible floor observations calculate a rate using original inventory',()=>{const result=floorAbsorption([cut('2026-11-01',2),cut('2026-12-01',5)],scope)[0];assert.equal(result.velocity,3);assert.equal(result.monthlyPct,30);assert.equal(result.soldPct,50)});
test('reject cross-floor, changing inventory, contradictory same-date and decreasing sales',()=>{assert.equal(floorAbsorption([cut('2026-11-01',2),{...cut('2026-12-01',5),floor:3}],scope)[0].monthlyPct,null);assert.equal(floorAbsorption([cut('2026-11-01',2),cut('2026-12-01',5,11)],scope)[0].monthlyPct,null);assert.equal(floorAbsorption([cut('2026-11-01',2),cut('2026-12-01',5),cut('2026-12-01',6)],scope)[0].soldPct,null);assert.equal(floorAbsorption([cut('2026-11-01',5),cut('2026-12-01',2)],scope)[0].monthlyPct,null);assert.equal(validFloorCut(cut('2026-02-31',2)),false)});
test('source and bedroom cohort define separate series; no pooling sales proxies',()=>{assert.equal(floorAbsorption([cut('2026-11-01',2),cut('2026-12-01',5,10,'Second')],scope).every(r=>r.velocity===null),true);assert.equal(floorAbsorption([cut('2026-11-01',2),{...cut('2026-12-01',5),beds:'2'}],scope)[0].velocity,null)});
test('scenario uses same-level data then cohort estimates; street and terrain reference separate',()=>{const e=estimateLevel({floor:2,sampled:{coveredMedian:100,outdoorMedian:20,priceTotalMedian:2500},cohort:{coveredMedian:70,outdoorMedian:10,priceTotalMedian:2000},unitsPerLevel:4,groundOffset:1,terrainOffset:3,levelHeight:3,monthlyPct:5,growthPct:10,horizon:12,priceAreaBasis:"total"});assert.equal(e.coveredLevel,400);assert.equal(e.outdoorLevel,80);assert.equal(e.totalLevel,480);assert.equal(e.streetRelative,7);assert.equal(e.terrainRelative,4);assert.equal(e.units30,.2);assert.ok(Math.abs(e.futurePriceM2-2750)<1e-8);assert.equal(e.coveredBasis,'floor_sample');assert.equal(e.unitAsk,300000)});
test('manual overrides take precedence, missing evidence stays null, zero exterior valid',()=>{const e=estimateLevel({floor:-1,cohort:cohortStats([]),unitsPerLevel:3,manualCovered:60,manualOutdoor:0,manualPrice:1500,monthlyPct:0});assert.equal(e.coveredLevel,180);assert.equal(e.outdoorLevel,0);assert.equal(e.streetRelative,null);assert.equal(e.terrainRelative,null);assert.equal(e.units30,0);assert.equal(e.priceBasis,'manual');const x=estimateLevel({floor:2,unitsPerLevel:3});assert.equal(x.coveredLevel,null);assert.equal(x.monthlyPct,null);assert.equal(x.unitAsk,null)});
test('project-wide sales percentage over assumed elapsed months is a scenario only',()=>{assert.equal(projectRate(60,12),5);assert.equal(projectRate(null,12),null);assert.equal(projectRate(60,0),null)});

test('floor selector separates ground, upper, below and unreported; exact levels preserve zero',async()=>{
 const {floorFilterSummary,matchesFloor,floorNumber}=await import('./vertical-model.mjs');
 const units=[{floor:'Planta baja'},{floor:'0'},{floor:'2'},{floor:'8'},{floor:'-1'},{floor:null},{floor:'desconocido'}];
 const {counts,levels}=floorFilterSummary(units);
 assert.deepEqual(counts,{all:7,ground:2,upper:2,below:1,unknown:2});
 assert.deepEqual(levels,[[-1,1],[0,2],[2,1],[8,1]]);
 const select=filter=>units.filter(u=>matchesFloor(floorNumber(u),filter));
 assert.equal(select('ground').length,2);
 assert.equal(select('upper').length,2);
 assert.equal(select('below').length,1);
 assert.equal(select('unknown').length,2);
 assert.equal(select('floor:0').length,2);
 assert.equal(select('floor:8').length,1);
 assert.equal(select('floor:1').length,0);
 assert.equal(select('nonsense').length,0);
});

test('categories compute per-listing mean asking ratios with separate surface denominators',async()=>{
 const {floorPerformance}=await import('./vertical-model.mjs');
 const ads=[{project:'p',floor:0,price:100000,area:100,construction:80},{project:'p',floor:0,price:60000,area:30},{project:'p',floor:2,price:120000,area:100},{project:'p',floor:null,price:80000,area:50},{project:'p',floor:0,price:0,area:50}];
 const result=floorPerformance(ads,[],['floor:2']);
 const g=result.rows.find(r=>r.key==='ground'),u=result.rows.find(r=>r.key==='unknown'),b=result.rows.find(r=>r.key==='below');
 assert.equal(g.n,3);assert.equal(g.advertisedCount,2);assert.equal(g.advertisedMean,1500);
 assert.equal(g.constructionMean,1250);assert.equal(g.constructionCount,1);
 assert.equal(u.advertisedMean,1600);assert.equal(u.monthlyPct,null);assert.equal(b.advertisedMean,null);
 assert.equal(result.rows.find(r=>r.key==='floor:2').advertisedMean,1200);
 assert.equal(result.pairs.count,0);
});

test('category absorption inventory weights observed normalized 30-day rates; same cohort/window paired comparison',async()=>{
 const {floorPerformance}=await import('./vertical-model.mjs');
 const pair=(project,block,floor,total,start,end,source='same',dates=['2026-11-01','2026-12-01'])=>[{project,block,floor,total,beds:'all',date:dates[0],sold:start,source},{project,block,floor,total,beds:'all',date:dates[1],sold:end,source}];
 const cuts=[...pair('p','A',0,10,0,4),...pair('p','A',2,20,0,2),...pair('p','A',3,10,1,3),...pair('q','B',2,100,0,20)];
 const perf=floorPerformance([],cuts),g=perf.rows.find(r=>r.key==='ground'),u=perf.rows.find(r=>r.key==='upper');
 assert.equal(g.monthlyPct,40);assert.equal(g.original,10);assert.equal(g.series,1);
 assert.ok(Math.abs(u.monthlyPct-100*24/130)<1e-8);assert.equal(u.series,3);
 assert.equal(perf.pairs.count,1);assert.equal(perf.pairs.groundMean,40);
 assert.ok(Math.abs(perf.pairs.upperMean-100*4/30)<1e-8);
 assert.ok(Math.abs(perf.pairs.difference-(40-100*4/30))<1e-8);
});

test('no absorption inferred from ads; identical source reports deduplicate, disagreement and overlapping blank block excluded',async()=>{
 const {floorPerformance}=await import('./vertical-model.mjs');
 const pair=(block,floor,total,end,source='A',dates=['2026-11-01','2026-12-01'])=>[{project:'p',block,floor,total,beds:'all',date:dates[0],sold:0,source},{project:'p',block,floor,total,beds:'all',date:dates[1],sold:end,source}];
 const cuts=[...pair('T',0,10,0),...pair('T',0,10,0,'B'),...pair('',0,10,1),...pair('T',2,10,2),...pair('T',2,10,3,'B'),...pair('T',3,10,4,'A',['2026-10-01','2026-11-01'])];
 const perf=floorPerformance([{project:'p',floor:0,price:100000,area:100}],cuts);
 const g=perf.rows.find(r=>r.key==='ground'),u=perf.rows.find(r=>r.key==='upper');
 assert.equal(g.monthlyPct,0);assert.equal(g.original,10);assert.equal(g.excluded,1);
 assert.equal(u.series,1);assert.equal(u.excluded,1);
 assert.equal(perf.pairs.count,0);
 assert.equal(perf.rows.find(r=>r.key==='unknown').monthlyPct,null);
});

test('public sample category mean prices reproduce documented dataset and no historical level cuts',async()=>{
 const {floorPerformance}=await import('./vertical-model.mjs');
 const r=floorPerformance([...data.units,...data.unlocatedUnits],[]).rows;
 assert.equal(Math.round(r.find(x=>x.key==='ground').advertisedMean),1957);
 assert.equal(Math.round(r.find(x=>x.key==='upper').advertisedMean),2664);
 assert.equal(Math.round(r.find(x=>x.key==='unknown').advertisedMean),2051);
 assert.equal(r.find(x=>x.key==='ground').constructionCount,4);
 assert.equal(r.find(x=>x.key==='upper').constructionCount,65);
 assert.ok(r.every(x=>x.monthlyPct===null));
});
