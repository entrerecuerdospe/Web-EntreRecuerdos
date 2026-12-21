import {createHash} from "node:crypto"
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
export async function call<T>(path:string,body?:object,session?:string,method=body?"POST":"GET"):Promise<T>{
 const auth=path.startsWith("auth/")
 const via=!auth&&!!proxy
 const apiKey=(auth||via?anon:key)!
 const bearer=session||(apiKey.startsWith("sb_")?"":apiKey)
 const file=body instanceof Buffer
 const response=await fetch(base+"/"+(via?"functions/v1/shop":path),{method,cache:"no-store",signal:AbortSignal.timeout(12000),
 headers:{...(via?{"x-shop-token":proxy!,"x-shop-path":path}:{}),apikey:apiKey,...(bearer?{Authorization:"Bearer "+bearer}:{}),"Content-Type":file?"image/webp":"application/json"},
 body:file?new Uint8Array(body):JSON.stringify(body)})
 if(!response.ok){
 if(auth)throw denied()
 if(response.status>=500)throw new Failure(503,"Servicio temporalmente no disponible.")
 throw new Failure()
 }
 return response.json().catch(()=>null)
}
export async function admin(session?:string){
 if(!session)throw denied()
 const {id}=await call<{id:string}>("auth/v1/user",undefined,session)
 const rows=await call<unknown[]>("rest/v1/admins?select=id&id=eq."+encodeURIComponent(id))
 if(!rows.length)throw denied()
 return id
}
export async function upload(file:unknown,proof:boolean){
 if(!(file instanceof File)||file.size>4*1024*1024)throw new Failure(400,"Adjunta una imagen de hasta 4 MB.")
 const source=sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:20000000,failOn:"error"})
 const meta=await source.metadata()
 if(!["png","jpeg","webp"].includes(meta.format)||Number(meta.pages)>1)throw new Failure()
 const bytes=await source.rotate().resize({width:2000,height:2400,fit:"inside",withoutEnlargement:true}).webp({quality:90}).toBuffer()
 const path=crypto.randomUUID()+".webp"
 const object=(proof?"proofs":"catalog")+"/"+path
 await call("storage/v1/object/"+object,bytes)
 return {url:base+"/storage/v1/object/public/"+object,path,hash:hash(bytes)}
}
export function validateSettings(data:Record<string,unknown>){
 const invalid=(s:string)=>{throw new Failure(400,s)}
 if(data.yape&&(!/^\d{9}$/.test(String(data.number??""))||!String(data.holder??"").trim()||!data.qr))invalid("Completa los datos oficiales de Yape.")
 if(data.bank&&["bank_name","bank_holder","account"].some(k=>!String(data[k]??"").trim()))invalid("Completa los datos de la cuenta.")
 for(const k of ["instagram","facebook","qr","logo"]){
 if(data[k]&&!/^https:\/\/[^\s]+$|^\/brand\/[\w.-]+$/.test(String(data[k])))invalid("Usa enlaces HTTPS.")
 }
 if(data.open&&!data.yape&&!data.bank)invalid("Activa un método de pago antes de abrir la tienda.")
}