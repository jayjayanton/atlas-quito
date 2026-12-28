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
