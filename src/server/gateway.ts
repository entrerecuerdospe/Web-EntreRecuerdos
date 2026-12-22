import {createHash, createHmac} from "node:crypto"
import sharp from "sharp"

export const base=(process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL)?.replace(/\/$/,"")
const key=process.env.SUPABASE_SERVICE_ROLE_KEY
const proxy=process.env.SHOP_GATEWAY_TOKEN
const anon=process.env.SUPABASE_ANON_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
export const ready=!!(base&&(key||proxy)&&anon)
export const hash=(s:string|Buffer)=>createHash("sha256").update(s).digest("hex")
export class Failure extends Error{
 constructor(public status=400,message="Revisa los datos e inténtalo de nuevo."){super(message)}
}
export const denied=()=>new Failure(401,"Inicia sesión con una cuenta autorizada.")
export const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function ticketKey(guest:string,request:string){
 const signingKey=proxy||key
 if(!signingKey||!uuid.test(guest)||!uuid.test(request))throw new Failure()
 return createHmac("sha256",signingKey).update("er-ticket-v1:"+guest+":"+request.toLowerCase()).digest("base64url")
}
export async function call<T>(path:string,body?:object,session?:string,method=body?"POST":"GET"):Promise<T>{
 const auth=path.startsWith("auth/")
 const via=!auth&&!!proxy
 const apiKey=(auth||via?anon:key)!
 const bearer=session||(apiKey.startsWith("sb_")?"":apiKey)
 const file=body instanceof Buffer
 const response=await fetch(base+"/"+(via?"functions/v1/shop":path),{method,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000),
 headers:{...(via?{"x-shop-token":proxy!,"x-shop-path":path}:{}),apikey:apiKey,...(bearer?{Authorization:"Bearer "+bearer}:{}),"Content-Type":file?"image/webp":"application/json"},
 body:file?new Uint8Array(body):JSON.stringify(body)})
 if(!response.ok){
 if(auth)throw denied()
 if(response.status>=500)throw new Failure(503,"Servicio temporalmente no disponible.")
 throw new Failure()
 }
 return response.json().catch(()=>null)
}
type Factor={id:string;factor_type:string;status:string}
type AuthSession={access_token:string;expires_in:number}
export async function identity(session?:string){
 if(!session||session.length>8192)throw denied()
 const {id,factors=[]}=await call<{id:string;factors?:Factor[]}>("auth/v1/user",undefined,session)
 if(!uuid.test(id))throw denied()
 const rows=await call<unknown[]>("rest/v1/admins?select=id&id=eq."+encodeURIComponent(id))
 if(!rows.length)throw denied()
 const verified=factors.filter(f=>f.status==="verified")
 const factor=verified.find(f=>f.factor_type==="totp")
 if(verified.length&&!factor)throw denied()
 return {id,factor:factor?.id}
}
export async function admin(session?:string){
 const user=await identity(session)
 // Only inspect claims after Supabase Auth has verified this exact bearer.
 try{
 const claims=JSON.parse(Buffer.from(session!.split(".")[1],"base64url").toString())
 if(user.factor&&claims.aal==="aal2"&&claims.sub===user.id)return user
 }catch{throw denied()}
 throw denied()
}
export async function beginMfa(session:string){
 const {factor}=await identity(session)
 if(factor)return {id:factor}
 const enrolled=await call<{id:string;totp:{qr_code:string}}>("auth/v1/factors",{factor_type:"totp",issuer:"Entre Recuerdos"},session)
 return {id:enrolled.id,qr:"data:image/svg+xml;charset=utf-8,"+encodeURIComponent(enrolled.totp.qr_code)}
}
export async function verifyMfa(session:string|undefined,factor:unknown,code:unknown){
 if(!session||typeof factor!=="string"||!uuid.test(factor)||typeof code!=="string"||!/^\d{6}$/.test(code))throw denied()
 const path="auth/v1/factors/"+factor
 const challenge=await call<{id:string}>(path+"/challenge",{},session)
 const next=await call<AuthSession>(path+"/verify",{challenge_id:challenge.id,code},session)
 await admin(next.access_token)
 return next
}
export async function upload(file:unknown,proof:boolean){
 if(!(file instanceof File)||file.size>4*1024*1024)throw new Failure(400,"Adjunta una imagen de hasta 4 MB.")
 const source=sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:20000000,failOn:"error"})
 const meta=await source.metadata()
 if(!["png","jpeg","webp"].includes(meta.format)||Number(meta.pages)>1)throw new Failure()
 const ext=file.name.split(".").pop()?.toLowerCase()
 if(!file.name.includes(".")||/[\\/\0]/.test(file.name)||(ext==="jpg"?"jpeg":ext)!==meta.format||
  (file.type&&file.type!=="image/"+meta.format))throw new Failure()
 const bytes=await source.rotate().resize({width:2000,height:2400,fit:"inside",withoutEnlargement:true}).webp({quality:90}).toBuffer()
 const path=crypto.randomUUID()+".webp"
 const object=(proof?"proofs":"catalog")+"/"+path
 await call("storage/v1/object/"+object,bytes)
 return {url:proof?undefined:base+"/storage/v1/object/public/"+object,path,hash:hash(bytes)}
}
export function validateSettings(data:Record<string,unknown>){
 const invalid=(s:string)=>{throw new Failure(400,s)}
 for(const [name,value] of Object.entries(data)){
 if(["open","yape","bank","delivery"].includes(name)){
 if(typeof value!=="boolean")throw new Failure()
 }else if(["minutes","fee"].includes(name)){
 if(typeof value!=="number"||!Number.isSafeInteger(value)||value<0)throw new Failure()
 }else if(typeof value!=="string"||value.length>2048)throw new Failure()
 }
 if(data.yape&&(!/^\d{9}$/.test(String(data.number??""))||!String(data.holder??"").trim()||!data.qr))invalid("Completa los datos oficiales de Yape.")
 if(data.bank)invalid("Por ahora solo se admiten pagos mediante Yape.")
 for(const k of ["instagram","facebook","qr","logo"]){
 if(data[k]&&!/^https:\/\/[^\s]+$|^\/brand\/[\w.-]+$/.test(String(data[k])))invalid("Usa enlaces HTTPS.")
 }
 if(data.open&&!data.yape&&!data.bank)invalid("Activa un método de pago antes de abrir la tienda.")
}
function checkProduct(entry:Record<string,unknown>){
 if(typeof entry?.id!=="string"||!uuid.test(entry.id)||typeof entry.qty!=="number"||
 !Number.isInteger(entry.qty)||entry.qty<1||entry.qty>9999||Object.keys(entry).some(k=>!["id","qty"].includes(k)))throw new Failure()
}
export function validateCheckout(p:Record<string,unknown>){
 if(typeof p.phone==="string")p.phone=p.phone.replace(/\s/g,"")
 if(typeof p.phone!=="string"||!/^\+?[0-9]{7,15}$/.test(p.phone)||
 typeof p.name!=="string"||!p.name.trim()||p.name.length>120||
 [p.address,p.notes].some(v=>v!=null&&(typeof v!=="string"||v.length>500))||
 p.method!=="yape"||typeof p.idempotency!=="string"||!uuid.test(p.idempotency)||
 typeof p.total!=="number"||!Number.isSafeInteger(p.total)||p.total<=0||
 !Array.isArray(p.cart)||!p.cart.length||p.cart.length>100)throw new Failure()
 let size=p.cart.length
 for(const entry of p.cart){
 if(!entry||typeof entry!=="object")throw new Failure()
 if(!("box" in entry)){checkProduct(entry);continue}
 if(typeof entry.box!=="string"||!uuid.test(entry.box)||!Array.isArray(entry.products)||
 Object.keys(entry).some(k=>!["box","products","message"].includes(k))||
 ("message" in entry&&(typeof entry.message!=="string"||entry.message.length>500)))throw new Failure()
 size+=entry.products.length
 if(size>100)throw new Failure()
 entry.products.forEach(checkProduct)
 }
}
