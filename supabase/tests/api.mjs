import assert from "node:assert/strict"
import { registerHooks } from "node:module"
import { NextRequest } from "next/server.js"
import sharp from "sharp"

// Run only through local.mjs. Exercise Next + gateway + SQL with no network.
export async function exercise(db) {
  process.env.SUPABASE_URL="https://example.invalid"
  process.env.SUPABASE_ANON_KEY="test-only"
  process.env.SHOP_GATEWAY_TOKEN="test-only"
  const hooks=registerHooks({resolve(name,ctx,next){
    if(name==="next/server") name="next/server.js"
    if(name==="@/server/gateway") name=new URL("../../src/server/gateway.ts",import.meta.url).href
    return next(name,ctx)
  }})
  const {POST}=await import("../../src/app/api/route.ts")
  hooks.deregister()
  const admin=crypto.randomUUID(), item=crypto.randomUUID(), factor=crypto.randomUUID()
  const adminCookie="er_admin=header."+Buffer.from(JSON.stringify({sub:admin,aal:"aal2"})).toString("base64url")+".fixture"
  const blobs=new Set()
  await db.query("insert into auth.users(id,email_confirmed_at) values($1,now())",[admin])
  await db.query("insert into admins(id,role) values($1,'owner')",[admin])
  await db.exec(`update settings set config='{"open":true,"yape":true,"number":"000000000","holder":"Fixture","qr":"/brand/test.webp","fee":0,"minutes":15}';
    set role service_role;`)
  const original=globalThis.fetch
  globalThis.fetch=async(url,{headers,body})=>{
    assert.equal(new URL(url).hostname,"example.invalid")
    if(url.endsWith("/auth/v1/user"))return Response.json({id:admin,factors:[{id:factor,status:"verified",factor_type:"totp"}]})
    const path=headers["x-shop-path"]
    if(path==="rest/v1/admins?select=id&id=eq."+admin)return Response.json([{id:admin}])
    if(path==="rest/v1/rpc/throttle")return Response.json((await db.query("select throttle($1) n",[JSON.parse(body).bucket])).rows[0].n)
    if(path==="rest/v1/rpc/commerce"){
      const {a,p,g,u}=JSON.parse(body)
      try {
        const result=await db.query("select commerce($1,$2,$3,$4) result",[a,p,g,u])
        return Response.json(result.rows[0].result)
      } catch(e) {
        if(!["P0001","P0002"].includes(e.code))throw e
        return Response.json({}, {status:400})
      }
    }
    if(path.startsWith("storage/v1/object/proofs/")){
      blobs.add(path.split("/").pop())
      return Response.json({})
    }
    if(path.startsWith("storage/v1/object/sign/proofs/")&&blobs.has(path.split("/").pop())){
      assert.equal(JSON.parse(body).expiresIn,120)
      return Response.json({signedURL:"/fixture"})
    }
    throw Error("Unexpected upstream")
  }
  async function post(cookie,data,status=200){
    const form=data instanceof FormData
    const res=await POST(new NextRequest("https://example.invalid/api",{
      method:"POST",headers:{host:"example.invalid",origin:"https://example.invalid",cookie,...(form?{}:{"content-type":"application/json"})},
      body:form?data:JSON.stringify(data)
    }))
    assert.equal(res.status,status,String(data.action))
    assert.match(res.headers.get("cache-control"),/no-store/)
    return res.json()
  }
  try {
    await post(adminCookie,{action:"save",table:"items",data:{id:item,kind:"product",name:"Fixture",stock:1,price:100,active:true}})
    const a="er_guest="+crypto.randomUUID(),b="er_guest="+crypto.randomUUID()
    const buy={action:"create",cart:[{id:item,qty:1}],total:100,name:"Fixture",phone:"000000000",idempotency:crypto.randomUUID(),method:"yape"}
    await post(a,{...buy,total:1},400)
    const {code,token}=await post(a,buy)
    assert.ok(code&&token)
    assert.equal((await post(a,buy)).token,token)
    await post(b,buy,400)
    await post(b,{action:"track",code},400)
    assert.deepEqual(await post(b,{action:"history"}),[])
    const form=new FormData()
    form.set("action","proof");form.set("code",code);form.set("reference","100")
    const bytes=await sharp({create:{width:2,height:2,channels:3,background:"white"}}).png().toBuffer()
    form.set("file",new File([bytes],"test.png",{type:"image/png"}))
    await post(b,form,400)
    assert.equal(blobs.size,0)
    await post(a,form)
    const dashboard=await post(adminCookie,{action:"dashboard"})
    const proof=dashboard.proofs[0]
    assert.ok(proof.id&&!proof.path)
    await post(a,{action:"signed",id:proof.id},401)
    assert.ok((await post(adminCookie,{action:"signed",id:proof.id})).url)
    const approve={action:"update",code,proof_id:proof.id,movement:"TEST0001",payment:"confirmed"}
    await post(a,approve,401)
    await post(adminCookie,approve)
    assert.equal((await post(a,{action:"track",code})).payment,"confirmed")
    const last=crypto.randomUUID()
    await post(adminCookie,{action:"save",table:"items",data:{id:last,kind:"product",stock:1,price:100,name:"Fixture",active:true}})
    const attempts=await Promise.allSettled(Array.from({length:6},()=>db.query(
      "select commerce('create',$1,$2,null)",[{...buy,cart:[{id:last,qty:1}],idempotency:crypto.randomUUID(),secret:crypto.randomUUID()},crypto.randomUUID()]
    )))
    assert.equal(attempts.filter(r=>r.status==="fulfilled").length,1)
    assert.equal(attempts.filter(r=>r.status==="rejected"&&r.reason.message==="stock").length,5)
    assert.equal((await db.query("select reserved from items where id=$1",[last])).rows[0].reserved,1)
    console.log("OK 6 queued checkouts on a single PGlite connection")
    console.log("OK Next POST + Sharp + PGlite (Auth and Storage simulated)")
  } finally {globalThis.fetch=original}
}
