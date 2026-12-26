"use client"
import Link from "next/link"
import {Suspense,useState,useEffect,ViewTransition} from "react"
import {useSearchParams} from "next/navigation"
import {ChevronLeft,Minus,Plus,ShoppingBag} from "lucide-react"
import {type Catalog,type Item,available,estimate,nameOf,useCatalog,line,money,fits,boxes} from "../shop"
import {Collection,Price,Photo,products,CatalogNotice} from "../collection"
import {Shell} from "../shell"
import {addProduct,storedCart} from "../cart"

function Detail({item:i,data}:{item:Item;data:Catalog}){
 const [requested,set]=useState(1),[active,pick]=useState(0),[error,warn]=useState(""),[added,notice]=useState(false)
 const [inCart,record]=useState<number>()
 useEffect(()=>{
   function refresh(){
     try{record(estimate(data,storedCart()).counts.get(i.id)??0)}
     catch{record(-1)}
   }
   const frame=requestAnimationFrame(refresh)
   window.addEventListener("er-cart",refresh)
   window.addEventListener("pageshow",refresh)
   return ()=>{cancelAnimationFrame(frame);window.removeEventListener("er-cart",refresh);window.removeEventListener("pageshow",refresh)}
 },[data,i.id])
 const photos=[...new Set([i.image,...(i.images||[])].filter(Boolean))]
 const related=products(data).filter(v=>v.id!==i.id&&v.category_id&&v.category_id===i.category_id)
 const compatible=boxes(data).filter(b=>fits(i,b.id))
 const reserved=Math.max(0,inCart??0)
 const max=inCart===undefined||inCart<0?0:Math.max(0,Math.min(available(i),9999)-reserved)
 const qty=Math.min(requested,max)
 const tier=reserved+qty||1
 const l=line(i,tier,data.discounts)
 return <>
 <div className="product-detail"><div>
 <div className="still"><ViewTransition name={"product-image-"+i.id} default="none" share="product-morph"><Photo src={photos[active]} alt={nameOf(i)+" · vista "+(active+1)}/></ViewTransition></div>
 {photos.length>1&&<div className="thumbs">{photos.map((src,n)=><button key={src} aria-pressed={n===active} aria-label={"Ver foto "+(n+1)} onClick={()=>pick(n)}><Photo src={src} alt=""/></button>)}</div>}
 </div><div>
 <p className="eyebrow">{i.category}</p><h1>{nameOf(i)}</h1>
 <ViewTransition update="er-summary-update" default="none"><Price item={i} data={data} qty={tier}/></ViewTransition><p>{i.description}</p>
 {i.dimensions&&<p>Dimensiones · {i.dimensions}</p>}
 <p>{available(i)<=0?"Agotado":!data.settings.open?"Pedidos en pausa":inCart===undefined?"Consultando carrito…":inCart<0?"No pudimos leer tu carrito.":max===0?"Ya tienes todas las unidades disponibles en el carrito.":"Disponible"}</p>
 {max>0&&data.settings.open&&<>
 <div className="buy-row"><div className="counter">
 <button disabled={qty<=1} aria-label="Quitar una unidad" onClick={()=>{set(qty-1);notice(false);warn("")}}><Minus size={16}/></button>
 <span>{qty}</span>
 <button disabled={qty>=max} aria-label="Añadir una unidad" onClick={()=>{set(qty+1);notice(false);warn("")}}><Plus size={16}/></button>
 </div><button className="cta" onClick={()=>{const issue=addProduct(data,i.id,qty);warn(issue||"");notice(!issue)}}><ShoppingBag size={18} aria-hidden/>Agregar · {money(qty*(l.price-l.discount))}</button></div></>}
 <div role="status">{added&&"Añadido al carrito."}{error}</div>
 {(added||error||inCart!==undefined&&inCart!==0)&&<Link className="back" href="/crear?modo=carrito">Ver carrito</Link>}
 <details><summary>Compatibilidad con cajas</summary>
 {compatible.length?<><p>Ocupa {i.space} {i.space===1?"espacio":"espacios"} por unidad. Elige una caja y selecciona el artículo al llenarla.</p>
 {compatible.map(b=><Link className="back" key={b.id} href={"/crear?caja="+b.id}>{nameOf(b)}</Link>)}</>:<p>No hay cajas compatibles disponibles.</p>}</details>
 <details><summary>Entrega y pago</summary>
 <p>{data.settings.delivery?"Solicitaremos la dirección en el checkout.":"Consulta la modalidad de entrega con el equipo."} {data.settings.fee>0?"Cargo por pedido de "+money(data.settings.fee)+".":""} El pago por Yape se verifica manualmente.</p><a className="back" href="#contacto">Consultar antes de comprar</a></details>
 </div></div>
 {!!related.length&&<section className="related"><h2>De la misma categoría</h2><Collection data={data} items={related.slice(0,4)}/></section>}
 </>
}
function Selected({data}:{data:Catalog}){
 const id=useSearchParams().get("id")
 const item=products(data).find(i=>i.id===id)
 return item?<Detail key={id} data={data} item={item}/>:<h1>Este artículo ya no está disponible</h1>
}
export default function Page(){
 const state=useCatalog()
 return <Shell data={state.data}><section className="wrap browse"><Link className="back" href="/catalogo"><ChevronLeft size={16}/>Volver al catálogo</Link>
 {state.data&&!state.failed?<Suspense fallback={<p role="status">Cargando artículo…</p>}><Selected data={state.data}/></Suspense>:<CatalogNotice state={state}/>}
 </section></Shell>
}
