"use client"
import Link from "next/link"
import Image from "next/image"
import {useState,ViewTransition} from "react"
import {ArrowUpRight,ImageOff} from "lucide-react"
import {type Item,type Catalog,available,money,nameOf,line} from "./shop"

export function products(data:Catalog){
 return data.items.filter(i=>i.kind==="product"&&i.active&&!i.archived)
}
export function Photo({src,alt}:{src?:string;alt:string}){
 const [failed,setFailed]=useState("")
 return src&&src!==failed?<Image width={720} height={810} unoptimized src={src} alt={alt} onError={()=>setFailed(src)}/>:
 <span className="no-photo"><ImageOff size={27} strokeWidth={1.25}/>Sin fotografía</span>
}
export function Price({item,data,qty=1}:{item:Item;data:Catalog;qty?:number}){
 const {price,discount}=line(item,qty,data.discounts)
 return <span className="price">{discount>0&&<del>{money(price)}</del>} {money(price-discount)}</span>
}
export function Collection({items,data}:{items:Item[];data:Catalog}){
 return <ul className="collection" data-stagger>{items.map(i=><li key={i.id} data-reveal="product-card">
 <Link href={"/producto?id="+encodeURIComponent(i.id)} className="product-link">
 <div className="still"><ViewTransition name={"product-image-"+i.id} default="none" share="product-morph"><Photo src={i.image||i.images?.[0]} alt={nameOf(i)}/></ViewTransition>{available(i)<=0&&<span className="badge">Agotado</span>}</div>
 <div className="caption"><div><small>{i.category}</small><h3>{nameOf(i)}</h3><Price item={i} data={data}/></div><ArrowUpRight aria-hidden size={21}/></div>
 </Link></li>)}</ul>
}
export function CatalogNotice({state}:{state:ReturnType<typeof import("./shop").useCatalog>}){
 if(state.failed)return <div role="alert">No pudimos consultar el catálogo. <button className="back" onClick={state.reload}>Reintentar</button></div>
 if(!state.data)return <p role="status">Consultando disponibilidad…</p>
 return <div className="empty"><Image unoptimized src="/brand/paso-2.webp" alt="" width={150} height={150}/>
 <h2>Estamos preparando la colección</h2>
 <p>Por ahora no hay artículos disponibles para pedir. Escríbenos si buscas algo en especial.</p>
 <a className="back" href="#contacto">Consultar disponibilidad</a></div>
}
