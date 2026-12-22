// Run against a disposable local Supabase instance only, after applying migrations.
// Requires TEST_SERVICE_KEY for the local instance. Leaves the fixture there.
import assert from "node:assert/strict"
const key=process.env.TEST_SERVICE_KEY
assert(key&&process.env.TEST_DISPOSABLE==="yes","Use a fresh disposable local Supabase instance.")
async function rest(path,body,method="POST"){
 const res=await fetch("http://127.0.0.1:54321/rest/v1/"+path,{
  method,redirect:"error",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Prefer:"return=representation"},
  body:JSON.stringify(body),
 })
 return {ok:res.ok,data:await res.json()}
}
const id=crypto.randomUUID()
assert((await rest("settings?id=eq.true",{config:{open:true,minutes:5,fee:0,yape:true,number:'000000000',holder:'Fixture',qr:'/brand/fixture.webp'}},"PATCH")).ok)
assert((await rest("items",{id,name:"Fixture",kind:"box",price:100,stock:1,active:true})).ok)
const results=await Promise.all(Array.from({length:6},()=>rest("rpc/commerce",{
 a:"create",u:null,g:crypto.randomUUID(),
 p:{idempotency:crypto.randomUUID(),cart:[{box:id,products:[]}],name:"Fixture",phone:"000000000",total:100,method:"yape",secret:crypto.randomUUID()},
})))
assert.equal(results.filter(x=>x.ok).length,1)
assert.equal(results.filter(x=>x.data.message==="stock").length,5)
const stock=await rest("items?id=eq."+id,undefined,"GET")
assert.equal(stock.data[0].reserved,1)
assert.equal(stock.data[0].sold,0)
console.log("Una sola reserva para la última unidad.")
