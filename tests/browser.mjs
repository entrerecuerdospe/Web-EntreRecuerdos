// Run after npm run build. PW is a local Playwright module path.
import { createRequire } from "node:module"
const pw=createRequire(import.meta.url)(process.env.PW||"playwright")
import assert from "node:assert/strict"
import {mkdir} from "node:fs/promises"
const item={id:"b",kind:"box",active:true,name:"Caja prueba",stock:2,reserved:0,min:1,max:2,max_items:1,personalization:true,price:100}
const catalog={settings:{open:true,minutes:10,yape:true},items:[item,{...item,kind:"product",id:"p",name:"Detalle",space:1,boxes:["b"]},{...item,kind:"product",id:"x",name:"Incompatible",space:1,boxes:["other"]}],discounts:[{item_id:"p",active:true,minimum:2,amount:10}],reviews:[]}
async function inspect(){
 const browser=await pw.chromium.launch()
 try{
 const page=await browser.newPage({viewport:{width:375,height:812}})
 page.setDefaultTimeout(4500)
 const errors=[]
 page.on("pageerror",e=>errors.push(e.message))
 async function stage(label){
   if(!process.env.ER_VISUAL)return
   await mkdir("output/phase3",{recursive:true})
   await page.evaluate(()=>document.fonts.ready)
   for(const width of [320,360,390,430,768,1024,1280,1440,1920]){
     await page.setViewportSize({width,height:width<700?844:930})
     await page.evaluate(()=>window.scrollTo(0,0))
     const layout=await page.evaluate(()=>{
       const action=document.querySelector(".er-sticky > .cta")?.getBoundingClientRect()
       const price=document.querySelector(".er-sticky > strong")?.getBoundingClientRect()
       const priceVisible=!price||innerWidth>900||(price.width>0&&price.bottom<=innerHeight)
       return [document.documentElement.scrollWidth-innerWidth,!action||(action.x>=0&&action.right<=innerWidth&&action.bottom<=innerHeight&&priceVisible)]
     })
     assert.deepEqual(layout,[0,true],label+" at "+width)
     if(width===390||width===1440)await page.screenshot({path:"output/phase3/after-"+label+"-"+width+".png",animations:"disabled"})
   }
   await page.setViewportSize({width:375,height:812})
 }
 let ticket,proof=false,firstAttempt
 await page.route("**/*",async r=>{
 const u=new URL(r.request().url())
 if(u.pathname==="/api"){
 if(r.request().headers()["content-type"].startsWith("multipart")){
 proof=r.request().postDataBuffer().toString().includes("012")
 ticket.payment="review"
 return r.fulfill({json:{ok:true}})
 }
 const data=r.request().postDataJSON()
 if(data.action==="create"){
 if(!firstAttempt){firstAttempt=data;return r.abort()}
 ticket={...data,code:"ER-TEST",created_at:new Date().toISOString(),expires_at:new Date().toISOString(),details:{qr:"/brand/logo-entre-recuerdos.webp"},payment:"pending",status:"received",lines:[],fee:0}
 }
 return r.fulfill({json:data.action==="catalog"?catalog:["create","track"].includes(data.action)?ticket:[]})
 }
 if(u.pathname.startsWith("/_next/static/"))return r.fulfill({path:u.pathname.replace("/_next/",".next/")})
 if(u.pathname.startsWith("/brand/")||u.pathname==="/_next/image")return r.fulfill({path:"public/brand/logo-entre-recuerdos.webp"})
 if(r.request().resourceType()==="document")return r.fulfill({path:".next/server/app/crear.html"})
 return r.fulfill({status:404,body:""})
 })
 await page.goto("https://localhost/crear")
 const button=name=>page.getByRole("button",{name,exact:true})
 await page.getByText("Caja prueba",{exact:true}).waitFor()
 await stage("crear")
 await page.getByText("Caja prueba",{exact:true}).click()
 assert(await button("Añadir Incompatible").isDisabled())
 assert(await button("Continuar").isDisabled())
 await button("Añadir Detalle").click()
 assert(await button("Añadir Detalle").isDisabled())
 await stage("contenido")
 await button("Ver resumen").click()
 await page.getByRole("dialog").getByText("Detalle × 1",{exact:true}).waitFor()
 await page.keyboard.press("Escape")
 await button("Retirar Detalle").click()
 await button("Añadir Detalle").click()
 await button("Continuar").click()
 await button("Volver").click()
 await button("Continuar").click()
 await page.getByLabel("Dedicatoria").pressSequentially("Prueba")
 assert.equal(await page.getByLabel("Dedicatoria").inputValue(),"Prueba")
 await stage("dedicatoria")
 await button("Continuar").click()
 await stage("vista")
 await button("Ver carrito").click()
 await button("Seguir comprando").click()
 await button("Comprar productos individuales").click()
 await button("Añadir Detalle").click()
 assert(await button("Añadir Detalle").isDisabled())
 await button("Continuar").click()
 await page.reload()
 await page.getByText("Tu carrito",{exact:true}).waitFor()
 await page.getByText("Prueba",{exact:true}).waitFor()
 await stage("carrito")
 await button("Continuar").click()
 await stage("checkout")
 await button("Continuar al pago").click()
 assert(await page.getByLabel("Nombre").evaluate(el=>document.activeElement===el))
 await page.getByLabel("Nombre").fill("Prueba")
 await page.getByLabel("WhatsApp").fill("000 000 000")
 await button("Continuar al pago").click()
 await stage("pedido")
 await button("Reservar con Yape").click()
 await button("Continuar").click()
 await button("Continuar al pago").click()
 await button("Reservar con Yape").click()
 await stage("pago")
 const ref=page.locator("input[name=reference]")
 await ref.fill("01")
 assert(!await ref.evaluate(e=>e.validity.valid))
 await ref.fill("012")
 assert.equal(ticket.total,280)
 assert.match(firstAttempt.idempotency,/^[a-f0-9-]{36}$/)
 assert.equal(ticket.idempotency,firstAttempt.idempotency)
 assert.deepEqual(ticket.cart,[{box:"b",products:[{id:"p",qty:1}],message:"Prueba"},{id:"p",qty:1}])
 assert.equal(ticket.method,"yape")
 assert.equal(ticket.phone,"000000000")
 await page.locator("input[type=file]").setInputFiles("src/app/icon.png")
 const preview=page.getByAltText("Vista previa de tu captura")
 await preview.waitFor()
 assert.match(await preview.getAttribute("src"),/^blob:/)
 await button("Enviar comprobante").click()
 await page.getByText("Estamos verificando tu pago.").waitFor()
 await stage("verificacion")
 assert.equal(await preview.count(),0)
 assert.deepEqual(errors,[])
 assert(proof)
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 console.log("Flujo móvil con API aislada correcto")
 }finally{await browser.close()}
}
inspect().catch(e=>{console.error(e);process.exitCode=1})
