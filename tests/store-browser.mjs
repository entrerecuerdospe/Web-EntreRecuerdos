// Runs against the compiled HTML only, all requests intercepted. No real orders.
import {createRequire} from "node:module"
import {mkdirSync} from "node:fs"
import assert from "node:assert/strict"
const pw=createRequire(import.meta.url)(process.env.PW||"playwright")
const browser=await pw.chromium.launch()
const output="output/phase3"
mkdirSync(output,{recursive:true})
const widths=[320,360,390,430,768,1024,1280,1440,1920]
const fixture={id:"p",kind:"product",name:"Prueba",category_id:"child",price:120,active:true,stock:3,reserved:0,variant:"A",featured:true,images:[],boxes:[]}
const data={settings:{open:true,minutes:10,yape:true,fee:0},reviews:[],discounts:[],
 categories:[{id:"a",name:"Coleccionables"},{id:"child",name:"Llaveros de personajes",parent_id:"a"}],
 items:[{...fixture,id:"b",kind:"box",name:"Caja de prueba",min:1,max:2},fixture,{...fixture,id:"t",name:"Otro",price:50,variant:"B"},{...fixture,id:"out",stock:0,price:300,name:"Agotado de prueba"}]}
const errors=[]
try{
 const page=await browser.newPage({reducedMotion:"reduce"})
 page.setDefaultTimeout(4500)
 page.on("pageerror",e=>errors.push(e.message))
 let mode="open"
 await page.route("**/*",r=>{
   const url=new URL(r.request().url()),p=url.pathname
   if(p==="/api"){
     if(r.request().postDataJSON().action!=="catalog")return r.fulfill({json:[]})
     if(mode==="failed")return r.fulfill({status:503,json:{error:"Fixture"}})
     return r.fulfill({json:mode==="open"?data:{...data,items:[],categories:[],settings:{open:false}}})
   }
   if(p.startsWith("/_next/static/"))return r.fulfill({path:p.replace("/_next/",".next/")})
   if(p.startsWith("/brand/"))return r.fulfill({path:"public"+p})
   if(p.startsWith("/icon.png")||p.startsWith("/apple-icon.png"))return r.fulfill({path:"src/app"+p})
   if(r.request().resourceType()==="document")return r.fulfill({path:".next/server/app"+(p==='/'?'/index':p)+'.html'})
   return r.fulfill({status:404,body:""})
 })
 const visit=async route=>{
   await page.goto("https://localhost/"+route)
   await page.waitForTimeout(220)
   await page.evaluate(()=>document.fonts.ready)
 }
 const button=name=>page.getByRole("button",{name,exact:true})
 for(const [route,tag,state] of [["","inicio","closed"],["catalogo","vacio","closed"],["crear","pausa","closed"],["","categorias","open"],["catalogo","catalogo","open"],["producto?id=p","producto","open"],["ticket","ticket","open"]]){
   mode=state
   await visit(route)
   for(const width of widths){
     await page.setViewportSize({width,height:width<=430?844:960})
     const metrics=await page.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,document.querySelectorAll("h1").length])
     assert.deepEqual(metrics,[0,1],tag+" "+width)
     if(width===390||width===1440)await page.screenshot({path:output+"/after-"+tag+"-"+width+".png",fullPage:tag==="inicio",animations:"disabled"})
   }
 }
 await page.setViewportSize({width:390,height:844})
 await visit("")
 assert.equal(await page.locator("link[rel=icon]").count(),1)
 assert.ok(await page.locator("link[rel=apple-touch-icon]").count())
 assert.ok(await page.locator(".hero-art").evaluate(i=>i.naturalWidth>0))
 await button("Abrir menú").click()
 await page.getByRole("dialog").waitFor()
 await page.keyboard.press("Escape")
 assert.equal(await page.evaluate(()=>document.activeElement.getAttribute("aria-label")),"Abrir menú")
 await button("Abrir chat").click()
 await page.getByRole("dialog").waitFor()
 await page.keyboard.press("Escape")
 await page.setViewportSize({width:844,height:390})
 await page.evaluate(()=>{document.documentElement.style.fontSize="150%"})
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
 await visit("catalogo?buscar=1")
 const search=page.getByRole("searchbox")
 assert.ok(await search.evaluate(el=>document.activeElement===el))
 await search.fill("otro")
 await page.getByText("1 artículo",{exact:true}).waitFor()
 await search.fill("ninguna coincidencia")
 await page.getByText(/No encontramos/).waitFor()
 await button("Limpiar filtros").click()
 await page.getByLabel("Categoría").selectOption("a")
 await page.getByLabel("Ordenar por").selectOption("asc")
 await page.waitForFunction(()=>document.querySelector(".collection h3")?.textContent.includes("Otro"))
 assert.equal(await page.locator(".collection li").count(),3)
 await visit("")
 assert.equal(await page.locator("#cajas .product-link").getAttribute("href"),"/crear?caja=b")
 await visit("producto?id=out")
 assert.equal(await page.getByText(/^Agregar ·/).count(),0)
 fixture.images=["/brand/logo-entre-recuerdos.webp","/brand/paso-1.webp"]
 await visit("producto?id=p")
 await button("Ver foto 2").click()
 assert.equal(await button("Ver foto 2").getAttribute("aria-pressed"),"true")
 await button("Añadir una unidad").click()
 await page.getByRole("button",{name:/Agregar/}).click()
 await page.getByText("Añadido al carrito.").waitFor()
 assert.deepEqual(await page.evaluate(()=>JSON.parse(sessionStorage.getItem("er_cart_v2")).cart),[{id:"p",qty:2}])
 await button("Añadir una unidad").waitFor()
 assert.ok(await button("Añadir una unidad").isDisabled())
 await visit("crear?modo=carrito")
 await page.getByRole("heading",{name:"Tu carrito"}).waitFor()
 assert.ok(await page.getByText("Prueba · A").count())
 mode="failed"
 await visit("catalogo")
 mode="open"
 await button("Reintentar").click()
 await page.locator(".product-link").first().waitFor()
 assert.deepEqual(errors,[])
 console.log("OK 63 vistas de tienda, navegación, búsqueda, filtros, galería y carrito")
}finally{await browser.close()}
