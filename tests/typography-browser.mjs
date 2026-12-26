// Local production build only. No access to the store API.
import {createRequire} from "node:module"
import {mkdirSync,readFileSync,readdirSync} from "node:fs"
import assert from "node:assert/strict"
const {chromium}=createRequire(import.meta.url)(process.env.PW||"playwright")
const sharp=createRequire(import.meta.url)("sharp")
for(const file of ["src/app/icon.png","src/app/apple-icon.png","public/brand/logo-entre-recuerdos.webp","public/brand/regalo-acuarela.webp"]){
 const {width,height,hasAlpha}=await sharp(file).metadata()
 console.log("Asset",file,width,height,hasAlpha)
 if(file.endsWith(".png"))assert.equal(width,height)
}
const chunks=readdirSync(".next/static/chunks",{recursive:true}).filter(f=>f.endsWith(".js"))
let bytes=0
for(const f of chunks){
 const js=readFileSync(".next/static/chunks/"+f)
 bytes+=js.length
 assert.ok(!/sb_secret_|SUPABASE_SERVICE_ROLE_KEY|BEGIN PRIVATE KEY/.test(js.toString()),"Revisar bundle "+f)
}
console.log("Static chunks",chunks.length,bytes)
const browser=await chromium.launch()
const folder="output/phase3"
mkdirSync(folder,{recursive:true})
try {
 const page=await browser.newPage()
 let releaseFonts
 const fonts=new Promise(resolve=>{releaseFonts=resolve})
 await page.route("**/*",async route=>{
   if(route.request().resourceType()==="font")await fonts
   const req=route.request(), path=new URL(req.url()).pathname
   if(path==="/api")return route.fulfill({json:req.postDataJSON().action==="catalog"?{items:[],settings:{open:false},reviews:[],discounts:[]}:[]})
   if(path==="/")return route.fulfill({path:".next/server/app/index.html"})
   if(path.startsWith("/_next/static/"))return route.fulfill({path:path.replace("/_next/",".next/")})
   if(path.startsWith("/brand/"))return route.fulfill({path:"public"+path})
   return route.abort()
 })
 await page.goto("https://localhost/",{waitUntil:"domcontentloaded"})
 const title=page.locator(".hero h1")
 await title.waitFor()
 assert.equal(await title.evaluate(h=>getComputedStyle(h).clipPath),"none")
 releaseFonts()
 await page.waitForSelector(".hero h1.is-revealed",{timeout:6000})
 await page.evaluate(()=>document.fonts.ready)
 await title.evaluate(h=>Promise.all(h.getAnimations().map(a=>a.finished)))
 for(const width of [320,360,390,430,768,1024,1280,1440,1920]){
   await page.setViewportSize({width,height:960})
   {
     const clipped=await title.evaluate(h=>{
       h.classList.remove("is-revealed")
       void h.offsetHeight
       h.classList.add("is-revealed")
       const anim=h.getAnimations().find(a=>a.animationName==="er-editorial-reveal")
       if(!anim)throw Error("Falta la entrada editorial")
       anim.pause()
       for(const t of [0,80,320,699]){
         anim.currentTime=t
         if(getComputedStyle(h).clipPath!=="none")return true
       }
       anim.finish()
       return false
     })
     assert.equal(clipped,false)
   }
   const box=await title.boundingBox()
   const clip={x:Math.max(0,Math.floor(box.x)-10),y:Math.floor(box.y)-16,width:Math.ceil(box.width)+20,height:Math.ceil(box.height)+44}
   const info=await title.evaluate(h=>{
     const style=getComputedStyle(h)
     return [style.fontSize,style.lineHeight,style.clipPath,document.documentElement.scrollWidth-innerWidth]
   })
   const before=await page.screenshot({clip})
   await title.evaluate(h=>h.style.setProperty("clip-path","none","important"))
   const free=await page.screenshot({clip})
   await title.evaluate(h=>h.style.removeProperty("clip-path"))
   console.log("METRIC",width,...info,"pixelDifference",!before.equals(free))
   if([390,768,1440].includes(width)){
     await page.screenshot({clip,path:folder+"/title-"+width+".jpg",quality:70})
     await page.screenshot({path:folder+"/home-"+width+".png"})
   }
   {
     await title.evaluate((h)=>{
       const em=h.querySelector("em")
       const saved=em.textContent
       em.textContent="g j p q y ñ Á É Í Ó Ú ¿sí? ¡ya!"
       for(const family of ["Georgia, serif","var(--font-serif)"]){
         h.style.fontFamily=family
         for(let node=em;node;node=node.parentElement){
           const css=getComputedStyle(node)
           if(css.clipPath!=="none"||["hidden","clip"].includes(css.overflowY))throw Error("Recorte en "+node.tagName)
         }
       }
       h.style.removeProperty("font-family")
       em.textContent=saved
     })
     assert.equal(info[2],"none")
     assert.equal(info[3],0)
     assert.ok(before.equals(free))
   }
 }
} finally {await browser.close()}
