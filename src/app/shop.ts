import {useState,useEffect} from "react"

export type Item={id:string;kind:"product"|"box";name:string;description:string;image:string;category:string;variant:string;dimensions:string;eta:string;price:number;stock:number;reserved:number;space:number;min:number;max:number;boxes:string[];active:boolean;archived:boolean;max_items?:number|null;personalization?:boolean;boxable?:boolean;category_id?:string;featured?:boolean;images?:string[];sku?:string}
type Category={id:string;name:string;image:string;icon:string;parent_id:string|null;active:boolean;archived:boolean;sort_order:number}
type Settings={brand:string;logo:string;whatsapp:string;instagram:string;facebook:string;email:string;hours:string;headline:string;yape:boolean;number:string;holder:string;qr:string;bank:boolean;bank_name:string;bank_holder:string;account:string;cci:string;minutes:number;verification:string;delivery:boolean;fee:number;open:boolean}
type Discount={item_id:string;percent:number;amount:number;minimum:number;starts:string;ends:string;active:boolean}
export type Catalog={items:Item[];categories?:Category[];settings:Settings;reviews:{id:string;rating:number;comment:string;published:boolean}[];discounts:Discount[]}
export type Line={id:string;name:string;qty:number;price:number;discount:number;kind:string;group_index?:number;message?:string}
type Progress={created_at:string;payment:"pending"|"review"|"confirmed"|"rejected"|"correction"|"cancelled"|"refund_pending"|"refunded";status:"received"|"waiting"|"preparing"|"ready"|"completed"|"cancelled";preparation?:"pending"|"selecting"|"assembling"|"personalizing"|"packed";delivery_state?:"pending"|"ready"|"transit"|"delivered"}
export type Order=Progress&{code:string;token?:string;expires_at:string;name:string;phone:string;address:string;notes:string;method:"yape"|"bank";total:number;fee:number;discount:number;lines:Line[];reason:string;eta:string;details:Settings;events?:Progress[]}
export type ProductEntry={id:string;qty:number}
export type BoxEntry={box:string;products:ProductEntry[];message?:string}
export type CartEntry=ProductEntry|BoxEntry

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
export const fits=(i:Item,id:string)=>i.boxable!==false&&(!i.boxes?.length||i.boxes.includes(id))

// This estimate is for display. PostgreSQL validates all quantities and computes the final price.
export function estimate(data:Catalog,cart:CartEntry[]){
 const byId=new Map(data.items.filter(i=>i.active&&!i.archived).map(i=>[i.id,i]))
 const counts=new Map<string,number>()
 let positions=0
 const issues=new Set<string>()
 function add(id:string,qty:number,kind:Item["kind"]){
   const item=byId.get(id)
   positions++
   if(!item||item.kind!==kind){issues.add("Hay artículos que ya no están disponibles. Retíralos del carrito.");return}
   const n=(counts.get(id)??0)+qty
   counts.set(id,n)
   if(n>available(item)||qty>9999)issues.add("Revisa la cantidad de "+nameOf(item)+".")
   return item
 }
 for(const entry of cart){
   if("id" in entry){add(entry.id,entry.qty,"product");continue}
   const box=add(entry.box,1,"box")
   if(!box)continue
   let used=0,count=0
   for(const p of entry.products){
     const i=add(p.id,p.qty,"product")
     if(!i)continue
     if(!fits(i,box.id))issues.add(nameOf(i)+" no es compatible con "+nameOf(box)+".")
     used+=i.space*p.qty
     count+=p.qty
   }
   if(used<box.min||used>box.max||count>(box.max_items??Infinity))issues.add("Revisa la capacidad y cantidad en "+nameOf(box)+".")
   if(entry.message&&!box.personalization)issues.add("Esta caja ya no admite dedicatoria.")
 }
 if(positions>100)issues.add("Reduce la cantidad de artículos distintos en este pedido.")
 const lines=Array.from(counts,([id,qty])=>line(byId.get(id)!,qty,data.discounts))
 const fee=data.settings.fee??0
 const total=lines.reduce((n,l)=>n+l.qty*(l.price-l.discount),fee)
 return {lines,fee,total,counts,issues:Array.from(issues),valid:cart.length>0&&issues.size===0&&total>0}
}
export function line(i:Item,qty:number,d:Discount[],now=Date.now()):Line{
 const discount=Math.min(i.price,Math.max(0,...d.filter(v=>v.item_id===i.id&&v.active&&qty>=v.minimum&&(!v.starts||Date.parse(v.starts)<=now)&&(!v.ends||Date.parse(v.ends)>now)).map(v=>v.percent?Math.round(i.price*v.percent/100):v.amount)))
 return {id:i.id,name:nameOf(i),qty,kind:i.kind,price:i.price,discount}
}
export const wa=(phone:string,msg="Hola, Entre Recuerdos. Tengo una consulta.")=>"https://wa.me/"+phone.replace(/\D/g,"")+"?text="+encodeURIComponent(msg)
