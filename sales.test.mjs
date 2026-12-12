import test from "node:test"
import assert from "node:assert/strict"
import {classify} from "./src/lib/evidence.ts"
import {grouped} from "./src/lib/catalog.ts"
import data from "./inventory.json" with {type:"json"}
const rows = grouped(classify(data.projects,data.cuts,data.market))
test("December baseline groups registrations and keeps scope",()=>{
assert.deepEqual([1,2,3,4].map(n=>rows.filter(p=>p.evidence.level===n).length),[16,5,192,1026])
assert.deepEqual(rows.filter(p=>p.evidence.conflict).map(p=>p.name).sort(),["Berat","Magic"])
assert.equal(rows.flatMap(p=>p.evidence.units||[]).length,211)
for(const whole of [false,true]){
assert.equal(rows.filter(p=>p.evidence.claims.some(c=>(!whole||!c.phase)&&c.value>=70&&c.value<100)).length,whole?6:10)
}
})
test("An advertised unit disappearing cannot produce sales",()=>{
const p=rows.find(p=>p.evidence.units)
const history=[["1","2"],["2","3"]].map((units,i)=>({project:p.id,observed:"2026-12-1"+i,units}))
const e=classify([p],[],history)[0].evidence
assert.match(e.delta,/Nuevas 3 · Ya no aparecen 1/)
assert.equal(e.level,2)
assert.deepEqual(e.claims,[])
})
test("A newer percentage replaces only its own tower",()=>{
const p=rows.find(p=>p.name==="Dreams")
const e=classify([p],[...data.cuts,{...p.evidence.claims[0],value:75,observed:"2026-12-14"}])[0].evidence
assert.deepEqual(e.claims.map(c=>c.value),[75,20])
})
