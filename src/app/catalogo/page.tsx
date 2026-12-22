"use client"
import {Suspense,useRef,useEffect,useState} from "react"
import {useSearchParams} from "next/navigation"
import {Search,X} from "lucide-react"
import Link from "next/link"
import {Shell} from "../shell"
import {nameOf,line,useCatalog,type Catalog,type Item} from "../shop"
import {Collection,products,CatalogNotice} from "../collection"

const normal=(s:string)=>s.toLocaleLowerCase("es-PE").normalize("NFD").replace(/[\u0300-\u036f]/g,"")
function Explore({data}:{data:Catalog}){
 const params=useSearchParams()
 const q=params.get("q")||"",category=params.get("categoria")||"",order=params.get("orden")||""
 const input=useRef<HTMLInputElement>(null)
 const [limit,setLimit]=useState(12)
 useEffect(()=>{if(params.has("buscar"))input.current?.focus()},[params])
 function change(key:string,value:string){
   const url=new URL(location.href)
   url.searchParams.delete("buscar")
   if(value)url.searchParams.set(key,value)
   else url.searchParams.delete(key)
   window.history.replaceState(null,"",url)
   setLimit(12)
 }
 const categories=data.categories??[]
 const parent=(id?:string)=>categories.find(c=>c.id===id)?.parent_id
 const price=(i:Item)=>{const l=line(i,1,data.discounts);return l.price-l.discount}
 const results=products(data).filter(i=>(!category||category===i.category_id||category===parent(i.category_id))&&
 normal([nameOf(i),i.category,i.description].join(" ")).includes(normal(q.trim())))
 if(order==="asc"||order==="desc")results.sort((a,b)=>(price(a)-price(b))*(order==="asc"?1:-1))
 if(order==="nombre")results.sort((a,b)=>nameOf(a).localeCompare(nameOf(b),"es"))
 return <>
 <div className="filters">
 <label>Buscar<span className="query"><Search size={18} aria-hidden/><input ref={input} type="search" value={q} maxLength={100} placeholder="Nombre o variante" onChange={e=>change("q",e.target.value)}/></span></label>
 {categories.length>0&&<label>Categoría<select value={category} onChange={e=>change("categoria",e.target.value)}>
 <option value="">Todas las categorías</option>
 {categories.filter(c=>!c.parent_id).flatMap(c=>[<option key={c.id} value={c.id}>{c.name}</option>,
 ...categories.filter(child=>child.parent_id===c.id).map(child=><option key={child.id} value={child.id}>{c.name} / {child.name}</option>)])}
 </select></label>}
 <label>Ordenar por<select value={order} onChange={e=>change("orden",e.target.value)}>
 <option value="">Destacados primero</option><option value="asc">Menor precio</option><option value="desc">Mayor precio</option><option value="nombre">Nombre</option>
 </select></label></div>
 <div className="result-count"><p role="status">{results.length} {results.length===1?"artículo":"artículos"}</p>
 {(q||category||order)&&<button className="back" onClick={()=>{window.history.replaceState(null,"","/catalogo");setLimit(12)}}><X size={16}/>Limpiar filtros</button>}</div>
 {results.length?<Collection items={results.slice(0,limit)} data={data}/>:<p>No encontramos coincidencias. Prueba otro nombre o categoría.</p>}
 {results.length>limit&&<button className="back" onClick={()=>setLimit(limit+12)}>Ver más artículos</button>}
 </>
}
export default function Page(){
 const state=useCatalog()
 return <Shell data={state.data}><section className="wrap browse">
 <div className="section-top"><h1>Catálogo</h1><Link className="back" href="/crear?modo=caja">Arma tu caja</Link></div>
 {state.data&&products(state.data).length&&!state.failed?<Suspense fallback={<p role="status">Cargando catálogo…</p>}><Explore data={state.data}/></Suspense>:<CatalogNotice state={state}/>}
 </section></Shell>
}
