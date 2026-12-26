// Chromium and a compiled local build, no external traffic.
import {createRequire} from "node:module"
import assert from "node:assert/strict"
const pw=createRequire(import.meta.url)(process.env.PW||"playwright")
const browser=await pw.chromium.launch()
try {
  const page=await browser.newPage()
  page.setDefaultTimeout(5000)
  const db={role:"catalog",categories:[],items:[],discounts:[],messages:[]}
  let session=false
  let serviceDown=true
  const errors=[]
  page.on("pageerror",e=>errors.push(e.message))
  await page.route("**/*",async route=>{
    const path=new URL(route.request().url()).pathname
    if(path==="/api"){
      const {action,table,data}=route.request().postDataJSON()
      if(action==="login")return route.fulfill({json:{factor:{id:"test"}}})
      if(action==="mfa")session=true
      if(!session)return route.fulfill({status:401,json:{error:"Acceso restringido"}})
      if(action==="dashboard"&&serviceDown)return route.fulfill({status:503,json:{error:"Servicio no disponible"}})
      if(action==="save")db[table].push({...data,id:crypto.randomUUID(),sold:0,reserved:0})
      return route.fulfill({json:action==="dashboard"?db:{ok:true}})
    }
    if(path.startsWith("/_next/static/"))return route.fulfill({path:path.replace("/_next/",".next/")})
    if(route.request().resourceType()==="document")return route.fulfill({path:".next/server/app/admin.html"})
    return route.fulfill({status:404,body:""})
  })
  const button=name=>page.getByRole("button",{name,exact:true})
  const field=name=>page.locator('[name="'+name+'"]')
  await page.goto("https://localhost/admin")
  async function checkWidths(){
    for(const width of [320,360,390,430,768,1024,1280,1440,1920]){
      await page.setViewportSize({width,height:900})
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0,"admin "+width)
    }
  }
  await field("email").waitFor()
  await checkWidths()
  await field("email").fill("fixture@example.invalid")
  await field("password").fill("fixture")
  await button("Iniciar sesión").click()
  await field("totp").fill("123456")
  await button("Verificar acceso").click()
  await page.getByRole("heading",{name:"Servicio administrativo no disponible"}).waitFor()
  assert.equal(await field("email").count(),0)
  serviceDown=false
  await button("Volver a intentar").click()
  await button("Productos").click()
  assert.equal(await button("Pagos").count(),0)
  assert.equal(await button("Accesos").count(),0)
  await page.getByText("Categorías y subcategorías").click()
  await button("Crear categoría").click()
  await field("name").fill("Fixture")
  await field("active").check()
  await button("Guardar categoría").click()
  await button("Crear producto").click()
  await field("name").fill("Test")
  await field("category_id").selectOption({label:"Fixture"})
  await field("price").fill("1.25")
  await field("stock").fill("4")
  await field("space").fill("2")
  await field("active").check()
  await button("Guardar").click()
  await page.getByText(/Disponible 4/).waitFor()
  assert.equal(db.items[0].price,125)
  assert.equal(db.items[0].category_id,db.categories[0].id)
  await checkWidths()
  session=false
  await button("Crear producto").click()
  await field("name").fill("Test")
  await field("category_id").selectOption({label:"Fixture"})
  await field("price").fill("1.25")
  await field("stock").fill("4")
  await field("space").fill("2")
  await button("Guardar").click()
  await field("email").waitFor()
  assert.equal(await field("totp").count(),0)
  assert.deepEqual(errors,[])
  console.log("OK admin UI, simulated MFA and catalog API")
} finally { await browser.close() }
