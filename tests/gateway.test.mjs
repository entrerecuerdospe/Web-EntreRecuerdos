import {test} from "node:test"
import assert from "node:assert/strict"
import sharp from "sharp"
import {registerHooks} from "node:module"
import {NextRequest} from "next/server.js"

// Isolate this test process from any developer or production configuration.
process.env.SUPABASE_URL="https://example.invalid"
process.env.SUPABASE_SERVICE_ROLE_KEY="test-only"
process.env.SUPABASE_ANON_KEY="test-only"
delete process.env.SHOP_GATEWAY_TOKEN
const {admin,hash,upload,validateSettings,validateCheckout,verifyMfa,ticketKey}=await import("../src/server/gateway.ts")
// Resolve the two project aliases as Next does, without starting a web server.
const hooks=registerHooks({resolve(name,context,next){
 if(name==="next/server")name="next/server.js"
 if(name==="@/server/gateway")name=new URL("../src/server/gateway.ts",import.meta.url).href
 return next(name,context)
}})
const {POST}=await import("../src/app/api/route.ts")
hooks.deregister()

test("Métodos desactivados hasta completar la configuración",()=>{
 assert.doesNotThrow(()=>validateSettings({open:false}))
 assert.throws(()=>validateSettings({open:true}))
 assert.throws(()=>validateSettings({bank:true,bank_name:"Prueba"}))
 assert.throws(()=>validateSettings({yape:true,holder:"Prueba"}))
 assert.throws(()=>validateSettings({instagram:"http://example.org"}))
})
test("Rechaza formatos de número no admitidos",()=>{
 for(const number of ["",null,{},false,"1 ".repeat(5),"0".repeat(12),"00000000a"]){
 assert.throws(()=>validateSettings({number,yape:true,qr:"https://example.org",holder:"Prueba"}))
 }
})
test("No confía en el tipo MIME declarado",async()=>{
 await assert.rejects(upload(new File(["texto"],"imagen.jpg",{type:"image/jpeg"}),true))
 await assert.rejects(upload(new File([new Uint8Array(4194305)],"imagen.png"),true))
})
test("La falta de sesión bloquea el panel",async()=>{
 await assert.rejects(admin(),{status:401})
})
test("Identificadores derivados coherentes",()=>{
 assert.equal(hash("prueba"),hash(Buffer.from("prueba")))
 assert.notEqual(hash("prueba"),hash("otro"))
 const guest=crypto.randomUUID(),request=crypto.randomUUID()
 assert.equal(ticketKey(guest,request),ticketKey(guest,request))
 assert.notEqual(ticketKey(guest,request),ticketKey(crypto.randomUUID(),request))
 assert.notEqual(ticketKey(guest,request),ticketKey(guest,crypto.randomUUID()))
})
test("Solo Auth validado con segundo factor vigente permite abrir el panel",async t=>{
 const id=crypto.randomUUID(), factor=crypto.randomUUID()
 const token=aal=>"header."+Buffer.from(JSON.stringify({aal,sub:id})).toString("base64url")+".test"
 let allowed=true,verified=true,auth=true
 t.mock.method(globalThis,"fetch",async (url,{method})=>{
 if(url.endsWith("/auth/v1/user")){
 assert.equal(method,"GET")
 return Response.json({id,factors:verified?[{id:factor,factor_type:"totp",status:"verified"}]:[]},{status:auth?200:401})
 }
 if(url.endsWith("/challenge"))return Response.json({id:crypto.randomUUID()})
 if(url.endsWith("/verify"))return Response.json({access_token:token("aal2"),expires_in:60})
 assert.equal(method,"GET")
 assert.ok(url.endsWith("/admins?select=id&id=eq."+id))
 return Response.json(allowed?[{id}]:[])
 })
 await assert.rejects(admin(token("aal1")),{status:401})
 await assert.rejects(verifyMfa(token("aal1"),factor,"012"),{status:401})
 assert.equal((await verifyMfa(token("aal1"),factor,"000000")).expires_in,60)
 assert.equal((await admin(token("aal2"))).id,id)
 allowed=false
 await assert.rejects(admin(token("aal2")),{status:401})
 allowed=true;verified=false
 await assert.rejects(admin(token("aal2")),{status:401})
 verified=true;auth=false
 await assert.rejects(admin(token("aal2")),{status:401})
})
test("El carrito acepta cantidades enteras y no admite precios dentro de sus líneas",()=>{
 const item={id:crypto.randomUUID(),qty:1}
 const box={box:crypto.randomUUID(),products:[item]}
 const p={idempotency:crypto.randomUUID(),cart:[item,box],method:"yape",total:1,phone:"000000000",name:"Prueba"}
 assert.doesNotThrow(()=>validateCheckout(p))
 for(const data of [{method:"bank"},{total:0},{idempotency:null},{cart:[]},
 {cart:[{...box,products:[{...item,price:1}]}]},{cart:[{...box,message:"x".repeat(501)}]},
 {cart:[{...item,qty:0.25}]},{cart:[{...item,qty:-1}]},{cart:Array(51).fill(box)}]){
 assert.throws(()=>validateCheckout({...p,...data}))
 }
})
test("El comprobante privado nunca produce URL pública y se valida antes de almacenar",async t=>{
 const image=await sharp({create:{width:2,height:2,channels:3,background:"white"}}).png().toBuffer()
 let count=0
 t.mock.method(globalThis,"fetch",async (url,{body})=>{
 count++
 assert.match(url,/proofs\/[a-f0-9-]{36}\.webp$/)
 assert.equal((await sharp(body).metadata()).format,"webp")
 return Response.json({})
 })
 for(const name of ["imagen.svg","imagen.jpg","../imagen.png","imagen"]){
 await assert.rejects(upload(new File([image],name,{type:"image/png"}),true))
 }
 assert.equal(count,0)
 const proof=await upload(new File([image],"foto.png",{type:"image/png"}),true)
 assert.equal(count,1)
 assert.equal(proof.url,undefined)
})
test("La API verifica al actor antes de firmar y descarta rutas y roles del navegador",async t=>{
 const user=crypto.randomUUID(),id=crypto.randomUUID(),factor=crypto.randomUUID()
 const token="header."+Buffer.from(JSON.stringify({aal:"aal2",sub:user})).toString("base64url")+".test"
 const storedPath=crypto.randomUUID()+".webp"
 const post=(data,authenticated=false)=>POST(new NextRequest("https://example.invalid/api",{
 method:"POST",body:JSON.stringify(data),headers:{
 host:"example.invalid",origin:"https://example.invalid","content-type":"application/json",
 cookie:authenticated?"er_admin="+token:""
 }}))
 const calls=[]
 t.mock.method(globalThis,"fetch",async (url,{body})=>{
 calls.push(url)
 if(url.endsWith("/rpc/throttle"))return Response.json(1)
 if(url.endsWith("/auth/v1/user"))return Response.json({id:user,factors:[{id:factor,status:"verified",factor_type:"totp"}]})
 if(url.includes("/admins?"))return Response.json([{id:user}])
 if(url.endsWith("/rpc/commerce")){
 const args=JSON.parse(body)
 if(args.a==="catalog")return Response.json({settings:{open:true,qr:"private",account:"private",extra:"private"}})
 if(args.a!=="signed"||args.u!==user||args.p.id!==id||"path" in args.p)return Response.json({}, {status:403})
 return Response.json({path:storedPath})
 }
 if(url.endsWith("/sign/proofs/"+storedPath)&&JSON.parse(body).expiresIn===120)return Response.json({signedURL:"/object/temporary"})
 return Response.json({}, {status:403})
 })
 for(const action of ["signed","update","role","dashboard","upload"]){
 const res=await post({action,u:user,id,role:"owner",payment:"confirmed"})
 assert.equal(res.status,401)
 assert.match(res.headers.get("cache-control"),/no-store/)
 }
 assert.ok(calls.every(url=>url.endsWith("/rpc/throttle")))
 assert.equal((await post({action:"role",data:{id,role:"owner"}},true)).status,401)
 assert.equal((await post({action:"signed",path:storedPath},true)).status,400)
 assert.equal((await post({action:"signed",id:crypto.randomUUID()},true)).status,400)
 assert.ok(!calls.some(url=>url.includes("/sign/")))
 const signed=await post({action:"signed",id,path:"ignored",u:crypto.randomUUID()},true)
 assert.equal(signed.status,200)
 assert.ok(calls.at(-1).endsWith("/sign/proofs/"+storedPath))
 const catalog=await post({action:"catalog"})
 assert.deepEqual((await catalog.json()).settings,{open:true})
})
