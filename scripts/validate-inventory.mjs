import assert from "node:assert/strict";import fs from "node:fs";import vm from "node:vm";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const data=JSON.parse(read("dist/downloads/gate01-inventory.json"));const context={window:{}};vm.createContext(context);vm.runInContext(read("dist/physical-kit.js"),context);const kit=context.window.ATLAS_PHYSICAL_KIT;
assert.equal(new Set(data.rows.map(r=>r.id)).size,data.rows.length);
for(const r of data.rows){assert.ok(Number.isInteger(r.required)&&r.required>0);assert.ok(r.owned>=0);assert.equal(r.verification,"unverified");if(r.kitId)assert.ok(kit.parts.some(p=>p.id===r.kitId));}
assert.deepEqual(data.rows.filter(r=>r.owned>0).map(r=>[r.id,r.owned]),[["esp32",2],["receiver",3]]);
for(const p of kit.parts.filter(p=>p.buyNow))assert.ok(data.rows.some(r=>r.kitId===p.id),p.id);
for(const id of ["physicalGate","physicalWiring","gate01Assembly"])assert.ok(read("dist/index.html").includes('id="'+id+'"')&&read("dist/inventory.html").includes("index.html#"+id));
assert.ok(read("dist/index.html").includes('href="inventory.html"'));assert.ok(read("dist/meshy-pack.html").includes('href="inventory.html"'));
new vm.Script(read("dist/inventory.js"));assert.ok(!read("dist/inventory.js").includes("atlas-physical-wiring-v1"));
console.log("Inventory: BOM coverage, photo counts, unverified identities, routes and isolated state verified.");