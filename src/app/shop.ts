import {useState,useEffect} from "react"

export type Item={id:string;kind:"product"|"box";name:string;description:string;image:string;category:string;variant:string;dimensions:string;eta:string;price:number;stock:number;reserved:number;space:number;min:number;max:number;boxes:string[];active:boolean;archived:boolean}
type Settings={brand:string;logo:string;whatsapp:string;instagram:string;facebook:string;email:string;hours:string;headline:string;yape:boolean;number:string;holder:string;qr:string;bank:boolean;bank_name:string;bank_holder:string;account:string;cci:string;minutes:number;verification:string;delivery:boolean;fee:number;open:boolean}
type Discount={item_id:string;percent:number;amount:number;minimum:number;starts:string;ends:string;active:boolean}
export type Catalog={items:Item[];settings:Settings;reviews:{id:string;rating:number;comment:string;published:boolean}[];discounts:Discount[]}
export type Line={id:string;name:string;qty:number;price:number;discount:number;kind:string}
export type Order={code:string;token?:string;created_at:string;expires_at:string;name:string;phone:string;address:string;notes:string;method:"yape"|"bank";total:number;fee:number;discount:number;lines:Line[];payment:"pending"|"review"|"confirmed"|"rejected";status:"received"|"waiting"|"preparing"|"ready"|"completed"|"cancelled";reason:string;eta:string;details:Settings}

export async function api<T>(action:string,data:Record<string,unknown>|FormData={}):Promise<T>{
 const form=data instanceof FormData
 if(form)data.set("action",action)
 const r=await fetch("/api",{method:"POST",headers:form?{}:{"Content-Type":"application/json"},body:form?data:JSON.stringify({action,...data})})
 const result=await r.json().catch(()=>null)
 if(!r.ok||!result)throw Error(result?.error||"No se pudo completar. Revisa la conexión e inténtalo otra vez.")
 return result
}
export function useCatalog(){
 const [data,set]=useState<Catalog>()
 const [failed,error]=useState(false)
 function reload(){api<Catalog>("catalog").then(result=>{set(result);error(false)}).catch(()=>error(true))}
 useEffect(()=>{const id=setTimeout(reload);return ()=>clearTimeout(id)},[])
 return {data,failed,reload}
}
export const money=(n:number)=>"S/ "+(n/100).toFixed(2)
export const available=(i:Item)=>i.stock-i.reserved
export const boxes=(data:Catalog)=>data.items.filter(i=>i.kind==="box"&&i.active&&!i.archived&&available(i)>0)
export const nameOf=(i:Item)=>[i.name,i.variant].filter(Boolean).join(" · ")
export function line(i:Item,qty:number,d:Discount[],now=Date.now()):Line{
 const discount=Math.min(i.price,Math.max(0,...d.filter(v=>v.item_id===i.id&&v.active&&qty>=v.minimum&&(!v.starts||Date.parse(v.starts)<=now)&&(!v.ends||Date.parse(v.ends)>now)).map(v=>v.percent?Math.round(i.price*v.percent/100):v.amount)))
 return {id:i.id,name:nameOf(i),qty,kind:i.kind,price:i.price,discount}
}
export const wa=(phone:string,msg="Hola, Entre Recuerdos. Tengo una consulta.")=>"https://wa.me/"+phone.replace(/\D/g,"")+"?text="+encodeURIComponent(msg)
