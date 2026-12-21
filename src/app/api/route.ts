import {NextRequest,NextResponse} from "next/server"
import {admin,base,call,Failure,hash,ready,upload,validateSettings} from "@/server/gateway"

const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex"}
const empty={items:[],discounts:[],reviews:[],settings:{brand:"Entre Recuerdos",logo:"/brand/logo-entre-recuerdos.webp",open:false,fee:0}}
const publicActions=["catalog","create","track","proof","review","messages","send"]
const limits:Record<string,number>={create:8,login:10,recover:4,proof:10,send:25,review:5,reset:5}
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
 const a=String(p.action)
 if(!publicActions.includes(a)&&!["seen","login","logout","recover","reset","dashboard","update","save","remove","reply","close","signed","upload"].includes(a))throw new Failure()
 if(!ready){
 if(a==="catalog")return NextResponse.json(empty,{headers})
 throw new Failure(503,"La tienda aún no está conectada. Vuelve pronto.")
 }
 const guest=req.cookies.get("er_guest")?.value||crypto.randomUUID()
 const session=req.cookies.get("er_admin")?.value
 function ok(body:unknown={ok:true},token?:string,ttl=0){
 const res=NextResponse.json(body,{headers})
 const flags={httpOnly:true,sameSite:"lax" as const,secure:origin!.startsWith("https:"),path:"/api"}
 if(!req.cookies.has("er_guest"))res.cookies.set("er_guest",guest,{...flags,maxAge:86400*90})
 if(token!==undefined)res.cookies.set("er_admin",token,{...flags,maxAge:ttl})
 return res
 }
 const ip=req.headers.get("x-nf-client-connection-ip")||"local"
 const rate=await call<number>("rest/v1/rpc/throttle",{bucket:hash(ip+":"+a+":"+Math.floor(Date.now()/60000))})
 if(rate>(limits[a]??120))throw new Failure(429,"Demasiadas solicitudes. Espera un minuto.")
 if(a==="login"){
 const info=await call<{access_token:string;expires_in:number}>("auth/v1/token?grant_type=password",clean(p,["email","password"]))
 await admin(info.access_token)
 return ok({ok:true},info.access_token,info.expires_in)
 }
 if(a==="logout"){
 if(session)await call("auth/v1/logout?scope=local",{},session).catch(()=>null)
 return ok({ok:true},"")
 }
 if(a==="recover"){
 await call("auth/v1/recover?redirect_to="+encodeURIComponent(origin+"/admin"),{email:p.email})
 return ok()
 }
 if(a==="reset"){
 const token=String(p.access_token)
 await admin(token)
 if(typeof p.password!=="string"||p.password.length<12)throw new Failure(400,"Utiliza al menos 12 caracteres.")
 await call("auth/v1/user",{password:p.password},token,"PUT")
 return ok()
 }
 const u=publicActions.includes(a)||(a==="seen"&&!p.guest)?null:await admin(session)
 if(a==="signed"){
 if(!/^[a-f0-9-]{36}\.webp$/.test(String(p.path)))throw new Failure()
 const {signedURL}=await call<{signedURL:string}>("storage/v1/object/sign/proofs/"+p.path,{expiresIn:120})
 return ok({url:base+"/storage/v1"+signedURL})
 }
 if(a==="upload")return ok({url:(await upload(p.file,false)).url})
 if(a==="save"&&p.table==="settings")validateSettings(p.data as Record<string,unknown>)
 if(a==="save"&&p.table==="items"){
 const {image}=p.data as {image?:string}
 if(image&&!/^https:\/\/[^\s]+$/.test(image))throw new Failure()
 }
 if(a==="create"){
 if(typeof p.phone==="string")p.phone=p.phone.replace(/\s/g,"")
 if(typeof p.name!=="string"||typeof p.phone!=="string"||!Array.isArray(p.products)||p.products.length>100||[p.address,p.notes].some(v=>v!=null&&(typeof v!=="string"||v.length>500)))throw new Failure()
 }
 const token=a==="create"?crypto.randomUUID():typeof p.token==="string"?p.token:""
 const args={a,g:hash(guest),u,p:{...clean(p,["name","phone","address","notes","box","products","total","method","code","reference","rating","comment","body","guest","table","data","id","status","payment","reason","internal","archived","closed"]),secret:hash(token)}}
 const invoke=()=>call<Record<string,unknown>>("rest/v1/rpc/commerce",args)
 if(a==="proof"){
 const order=await call<{method:string;payment:string;status:string}>("rest/v1/rpc/commerce",{...args,a:"track"})
 if(!["pending","rejected"].includes(order.payment)||order.status==="cancelled")throw new Failure()
 if(order.method==="yape"&&!/^\d{3}$/.test(String(p.reference)))throw new Failure()
 const image=await upload(p.file,true)
 Object.assign(args.p,{path:image.path,hash:image.hash})
 try{return ok(await invoke())}catch(e){
 if(e instanceof Failure&&e.status===400)await call("storage/v1/object/proofs",{prefixes:[image.path]},undefined,"DELETE")
 throw e
 }
 }
 const result=await invoke()
 if(a==="catalog"){
 const settings=result.settings as Record<string,unknown>
 for(const key of ["account","cci","bank_holder","bank_name","qr","number","holder"])delete settings[key]
 }
 if((a==="track"||a==="create")&&result.details){
 const details=result.details as Record<string,unknown>
 for(const key of result.method==="bank"?["qr","number","holder"]:["account","cci","bank_name","bank_holder"])delete details[key]
 }
 if(["catalog","track","create"].includes(a)){
 const data=(result.settings||result.details) as Record<string,unknown>
 if(!data.yape||result.method==="bank")for(const k of ["qr","number","holder"])delete data[k]
 if(!data.bank||result.method==="yape")for(const k of ["bank_name","bank_holder","account","cci"])delete data[k]
 }
 return ok(a==="create"?{...result,token}:result)
 }catch(e){
 const err=e instanceof Failure?e:new Failure()
 return NextResponse.json({error:err.message},{status:err.status,headers})
 }
}