import {NextRequest,NextResponse} from "next/server"
import {admin,base,beginMfa,call,Failure,hash,identity,ready,ticketKey,upload,uuid,validateCheckout,validateSettings,verifyMfa} from "@/server/gateway"

const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex"}
const empty={items:[],discounts:[],reviews:[],settings:{brand:"Entre Recuerdos",logo:"/brand/logo-entre-recuerdos.webp",open:false,fee:0}}
const publicActions=["catalog","create","track","proof","review","messages","send","history","forget"]
const limits:Record<string,number>={create:8,login:10,mfa:6,recover:4,proof:10,send:25,review:5,reset:5,upload:20,signed:30,role:5}
const publicSettings=["brand","logo","headline","whatsapp","instagram","facebook","email","hours","minutes","fee","delivery","verification","yape","open"]
const fields:Record<string,string[]>={
 create:["name","phone","address","notes","cart","idempotency","total","method"],
 track:["code"],proof:["code","reference"],review:["code","rating","comment"],
 send:["body","code"],reply:["guest","body"],seen:["guest"],close:["guest","closed"],
 save:["table","data"],remove:["id"],role:["data"],
 update:["code","status","payment","movement","proof_id","preparation","delivery_state","reason","internal","archived","phone","address"]
}
function clean(body:Record<string,unknown>,keys:string[]){
 return Object.fromEntries(keys.filter(k=>Object.hasOwn(body,k)).map(k=>[k,body[k]]))
}
export async function POST(req:NextRequest){
 try{
 const origin=req.headers.get("origin")
 if(!origin||new URL(origin).host!==req.headers.get("host")||req.headers.get("sec-fetch-site")==="cross-site")throw new Failure(403)
 const type=req.headers.get("content-type")||""
 const form=type.startsWith("multipart/form-data;")
 const length=Number(req.headers.get("content-length"))
 const max=form?4300000:65536
 const tooLarge=new Failure(413,"La solicitud supera el límite permitido.")
 if(length>max)throw tooLarge
 if(!form&&!type.startsWith("application/json"))throw new Failure(415)
 if(!req.body)throw new Failure()
 let received=0
 const input=new Response(req.body.pipeThrough(new TransformStream<Uint8Array,Uint8Array>({
 transform(chunk,controller){
 received+=chunk.byteLength
 if(received>max)throw tooLarge
 controller.enqueue(chunk)
 }
 })),{headers:{"Content-Type":type}})
 const p:Record<string,unknown>=form?Object.fromEntries(await input.formData()):await input.json()
 const a=p.action
 if(typeof a!=="string"||(!publicActions.includes(a)&&!["seen","login","mfa","logout","recover","reset","dashboard","update","save","remove","reply","close","signed","upload","role"].includes(a)))throw new Failure()
 if(!ready){
 if(a==="catalog")return NextResponse.json(empty,{headers})
 throw new Failure(503,"La tienda aún no está conectada. Vuelve pronto.")
 }
 const cookie=req.cookies.get("er_guest")?.value
 const guest=cookie&&uuid.test(cookie)?cookie:crypto.randomUUID()
 const session=req.cookies.get("er_admin")?.value
 let renewed:Awaited<ReturnType<typeof verifyMfa>>|undefined
 function ok(body:unknown={ok:true},token?:string,ttl=0){
 const res=NextResponse.json(body,{headers})
 const flags={httpOnly:true,sameSite:"lax" as const,secure:origin!.startsWith("https:"),path:"/api"}
 if(a==="forget")res.cookies.set("er_guest","",{...flags,maxAge:0})
 else if(cookie!==guest)res.cookies.set("er_guest",guest,{...flags,maxAge:86400*90})
 if(token!==undefined||renewed)res.cookies.set("er_admin",token??renewed!.access_token,{...flags,sameSite:"strict",maxAge:renewed?.expires_in??ttl})
 return res
 }
 const ip=req.headers.get("x-nf-client-connection-ip")||"local"
 const rate=await call<number>("rest/v1/rpc/throttle",{bucket:hash(ip+":"+a+":"+Math.floor(Date.now()/60000))})
 if(rate>(limits[a]??120))throw new Failure(429,"Demasiadas solicitudes. Espera un minuto.")
 if(a==="forget")return ok()
 const sensitive=a==="role"||(a==="save"&&p.table==="settings")
 if(a==="login"||a==="recover"||a==="mfa"||sensitive){
 const subject=a==="login"||a==="recover"?String(p.email).trim().toLowerCase():session
 const attempts=await call<number>("rest/v1/rpc/throttle",{bucket:hash("account:"+a+":"+subject+":"+Math.floor(Date.now()/60000))})
 if(attempts>6)throw new Failure(429,"Demasiados intentos. Espera un minuto.")
 }
 if(a==="login"){
 const info=await call<{access_token:string;expires_in:number}>("auth/v1/token?grant_type=password",clean(p,["email","password"]))
 const factor=await beginMfa(info.access_token)
 return ok({factor},info.access_token,Math.min(info.expires_in,300))
 }
 if(a==="mfa"){
 const {factor}=await identity(session)
 renewed=await verifyMfa(session,factor??p.factor,p.totp)
 return ok()
 }
 if(a==="logout"){
 if(session)await call("auth/v1/logout?scope=local",{},session).catch(()=>null)
 return ok({ok:true},"")
 }
 if(a==="recover"){
 await call("auth/v1/recover?redirect_to="+encodeURIComponent(origin+"/admin"),{email:p.email}).catch(()=>undefined)
 return ok()
 }
 if(a==="reset"){
 const token=String(p.access_token)
 const {factor}=await identity(token)
 if(typeof p.password!=="string"||p.password.length<12)throw new Failure(400,"Utiliza al menos 12 caracteres.")
 const verified=factor?(await verifyMfa(token,factor,p.totp)).access_token:token
 await call("auth/v1/user",{password:p.password},verified,"PUT")
 await call("auth/v1/logout?scope=global",{},verified).catch(()=>undefined)
 return ok()
 }
 const actor=publicActions.includes(a)||(a==="seen"&&!p.guest)?null:await admin(session)
 const u=actor?.id??null
 if(sensitive)renewed=await verifyMfa(session,actor?.factor,p.totp)
 const g=hash(guest)
 if(a==="signed"){
 if(typeof p.id!=="string"||!uuid.test(p.id))throw new Failure()
 const {path}=await call<{path:string}>("rest/v1/rpc/commerce",{a,g,u,p:{id:p.id}})
 if(!path.endsWith(".webp")||!uuid.test(path.slice(0,-5)))throw new Failure()
 const {signedURL}=await call<{signedURL:string}>("storage/v1/object/sign/proofs/"+path,{expiresIn:120})
 return ok({url:base+"/storage/v1"+signedURL})
 }
 if(a==="upload"){
 await call("rest/v1/rpc/commerce",{a:"authorize_upload",g,u,p:{}})
 return ok({url:(await upload(p.file,false)).url})
 }
 if(a==="save"&&p.table==="settings"){
 const settings=clean(p.data as Record<string,unknown>,[...publicSettings,"qr","number","holder","bank"])
 validateSettings(settings)
 p.data={...settings,bank:false}
 }
 if(a==="save"&&p.table==="items"){
 const {image}=p.data as {image?:string}
 if(image&&!/^https:\/\/[^\s]+$/.test(image))throw new Failure()
 }
 if(a==="create"&&cookie!==guest)throw new Failure(409,"Recarga la tienda para iniciar tu sesión de compra.")
 if(a==="create")validateCheckout(p)
 const token=a==="create"?ticketKey(guest,String(p.idempotency)):typeof p.token==="string"?p.token:""
 const args={a,g,u,p:{...clean(p,fields[a]??[]),secret:token?hash(token):null}}
 const invoke=()=>call<Record<string,unknown>>("rest/v1/rpc/commerce",args)
 if(a==="proof"){
 const order=await call<{method:string;payment:string;status:string}>("rest/v1/rpc/commerce",{...args,a:"track"})
 if(!["pending","rejected","correction"].includes(order.payment)||order.status==="cancelled")throw new Failure()
 if(typeof p.reference!=="string"||!p.reference.trim()||p.reference.length>100||(order.method==="yape"&&!/^\d{3}$/.test(p.reference)))throw new Failure()
 const image=await upload(p.file,true)
 Object.assign(args.p,{path:image.path,hash:image.hash})
 try{return ok(await invoke())}catch(e){
 if(e instanceof Failure&&e.status===400)await call("storage/v1/object/proofs",{prefixes:[image.path]},undefined,"DELETE")
 throw e
 }
 }
 const result=await invoke()
 if(a==="dashboard"&&!['owner','catalog','orders','payments','support'].includes(String(result.role)))throw new Failure(503,"El servicio administrativo no devolvió un rol válido. La sesión no se ha cerrado; vuelve a intentar más tarde.")
 if(a==="catalog")result.settings=clean(result.settings as Record<string,unknown>,publicSettings)
 if((a==="track"||a==="create")&&result.details){
 const payFields=result.method==="bank"?["bank","account","cci","bank_name","bank_holder"]:["qr","number","holder"]
 result.details=clean(result.details as Record<string,unknown>,[...publicSettings,...payFields])
 for(const key of ["request_id","request_fingerprint","secret","guest","internal","movement","id"])delete result[key]
 }
 return ok(a==="create"?{...result,token}:result)
 }catch(e){
 const err=e instanceof Failure?e:new Failure()
 return NextResponse.json({error:err.message},{status:err.status,headers})
 }
}
