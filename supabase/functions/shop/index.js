// Replace the digest marker during deployment. Only the Next.js server has the random token.
const expected = "DEPLOY_SHA256"
Deno.serve(async request => {
 const denied = () => new Response(null,{status:403})
 const bytes = new TextEncoder().encode(request.headers.get("x-shop-token") || "")
 const digest = new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))
 if (Array.from(digest,x=>x.toString(16).padStart(2,"0")).join("") !== expected) return denied()
 const path = request.headers.get("x-shop-path") || ""
 const method = request.method
 const allowed = method==="GET" && /^rest\/v1\/admins\?select=id&id=eq\.[a-f0-9-]{36}$/.test(path)
 || method==="POST" && /^(rest\/v1\/rpc\/(commerce|throttle)|storage\/v1\/object\/(catalog|proofs|sign\/proofs)\/[a-f0-9-]{36}\.webp)$/.test(path)
 || method==="DELETE" && path==="storage/v1/object/proofs"
 if (!allowed) return denied()
 const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
 const response=await fetch(Deno.env.get("SUPABASE_URL")+"/"+path,{
   method,redirect:"error",headers:{apikey:key,Authorization:"Bearer "+key,
   "Content-Type":request.headers.get("Content-Type")==="image/webp"?"image/webp":"application/json"},
   body:method==="GET"?undefined:await request.arrayBuffer()
 })
 return new Response(response.ok?response.body:null,{status:response.status,headers:{"Cache-Control":"no-store","Content-Type":"application/json"}})
})