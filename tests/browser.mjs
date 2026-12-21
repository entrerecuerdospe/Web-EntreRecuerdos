// Run after npm run build. PW is a local Playwright module path.
import { createRequire } from "node:module"
const pw=createRequire(import.meta.url)(process.env.PW||"playwright")
import assert from "node:assert/strict"
const item={id:"b",kind:"box",active:true,name:"Caja prueba",stock:2,reserved:0,min:1,max:1,price:100}
const catalog={settings:{open:true,minutes:10,yape:true},items:[item,{...item,kind:"product",id:"p",name:"Detalle",space:1,boxes:["b"]},{...item,kind:"product",id:"x",name:"Incompatible",space:1,boxes:["other"]}],discounts:[],reviews:[]}
async function inspect(){
 const browser=await pw.chromium.launch()
 try{
 const page=await browser.newPage({viewport:{width:375,height:812}})
 page.setDefaultTimeout(4500)
 let ticket,proof=false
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
 await page.getByText("Caja prueba",{exact:true}).click()
 assert(await button("Añadir Incompatible").isDisabled())
 assert(await button("Continuar").isDisabled())
 await button("Añadir Detalle").click()
 assert(await button("Añadir Detalle").isDisabled())
 await button("Retirar Detalle").click()
 await button("Añadir Detalle").click()
 await button("Continuar").click()
 await button("Volver").click()
 await button("Continuar").click()
 await button("Continuar").click()
 await page.getByLabel("Nombre").fill("Prueba")
 await page.getByLabel("WhatsApp").fill("000 000 000")
 await button("Continuar al pago").click()
 await button("Reservar con Yape").click()
 const ref=page.locator("input[name=reference]")
 await ref.fill("01")
 assert(!await ref.evaluate(e=>e.validity.valid))
 await ref.fill("012")
 assert.equal(ticket.total,200)
 assert.equal(ticket.phone,"000000000")
 await page.locator("input[type=file]").setInputFiles("src/app/icon.png")
 await button("Enviar comprobante").click()
 await page.getByText("Estamos verificando tu pago.").waitFor()
 assert(proof)
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 console.log("Flujo móvil con API aislada correcto")
 }finally{await browser.close()}
}
inspect().catch(e=>{console.error(e);process.exitCode=1})