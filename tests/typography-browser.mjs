// Local production build only. No access to the store API.
import {createRequire} from "node:module"
import {mkdirSync} from "node:fs"
import assert from "node:assert/strict"
const {chromium}=createRequire(import.meta.url)(process.env.PW||"playwright")
const browser=await chromium.launch()
const folder="output/phase3"
mkdirSync(folder,{recursive:true})
try {
 const page=await browser.newPage()
 await page.route("**/*",route=>{
   const req=route.request(), path=new URL(req.url()).pathname
   if(path==="/api")return route.fulfill({json:req.postDataJSON().action==="catalog"?{items:[],settings:{open:false},reviews:[],discounts:[]}:[]})
   if(path==="/")return route.fulfill({path:".next/server/app/index.html"})
   if(path.startsWith("/_next/static/"))return route.fulfill({path:path.replace("/_next/",".next/")})
   if(path.startsWith("/brand/"))return route.fulfill({path:"public"+path})
   return route.abort()
 })
 await page.goto("https://localhost/")
 const title=page.locator(".hero h1")
 await page.waitForSelector(".hero h1.is-revealed",{timeout:6000})
 await page.evaluate(()=>document.fonts.ready)
 await title.evaluate(h=>Promise.all(h.getAnimations().map(a=>a.finished)))
 for(const width of [320,360,390,430,768,1024,1280,1440,1920]){
   await page.setViewportSize({width,height:960})
   if(process.env.CHECK_TYPE){
     const clipped=await title.evaluate(h=>{
       const anim=h.getAnimations()[0]
       if(!anim)return false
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
     const jpg=await page.screenshot({clip,path:folder+"/title-"+width+".jpg",quality:70})
     console.log("TITLE"+width+"="+jpg.toString("base64"))
   }
   if(process.env.CHECK_TYPE) {
     await title.evaluate(h=>{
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
