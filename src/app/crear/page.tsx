"use client"
import Link from "next/link"
import {useSearchParams} from "next/navigation"
import {Suspense,useEffect,useLayoutEffect,useRef,useState,ViewTransition} from "react"
import Image from "next/image"
import {Plus,Minus,ArrowRight,ArrowLeft,Pencil,Trash2,Check,ChevronUp,ShoppingBag,Gift,Package,Mail,X} from "lucide-react"
import {Shell,Summary} from "../shell"
import {cartKey} from "../cart"
import "./builder.css"
import {api,boxes,type Item,available,estimate,fits,line,money,nameOf,useCatalog,type BoxEntry,type CartEntry,type Catalog,type Order,type ProductEntry} from "../shop"
import Ticket from "../receipt"

type Draft={cart:CartEntry[];idempotency:string}

function restore():Draft {
 try{
   const saved=JSON.parse(sessionStorage.getItem(cartKey)||"null")
   const product=(p:ProductEntry)=>typeof p.id==="string"&&Number.isInteger(p.qty)&&p.qty>0&&p.qty<=9999
   if(typeof saved?.idempotency==="string"&&Array.isArray(saved.cart)&&saved.cart.every((p:CartEntry)=>
     "box" in p?typeof p.box==="string"&&(!p.message||typeof p.message==="string")&&Array.isArray(p.products)&&p.products.every(product):product(p)
   ))return saved
 }catch{/* Storage can be disabled by the browser. */}
 return {cart:[],idempotency:crypto.randomUUID()}
}

function Photo({item}:{item?:Item}){
 const src=item?.image||item?.images?.[0]
 return <span className="er-photo" aria-hidden="true">{src?<Image unoptimized loading="lazy" src={src} alt="" width={480} height={400}/>:item?.kind==="box"?<Gift/>:<Package/>}</span>
}

function capacity(data:Catalog,products:ProductEntry[]){
 let used=0,count=0
 for(const p of products){
   used+=(data.items.find(i=>i.id===p.id)?.space??0)*p.qty
   count+=p.qty
 }
 return {used,count}
}

function Controls({name,qty,reason,adjust}:{name:string;qty:number;reason:string;adjust:(n:number)=>void}){
 return <div className="er-controls">
  <button type="button" disabled={!qty} onClick={()=>adjust(-1)} aria-label={"Retirar "+name}><Minus size={18}/></button>
  <strong aria-live="polite">{qty}</strong>
  <button type="button" disabled={!!reason} onClick={()=>adjust(1)} aria-label={"Añadir "+name}><Plus size={18}/></button>
 </div>
}

type Contact={name:string;phone:string;address:string;notes:string}
const fieldLabels={name:"Nombre",phone:"WhatsApp",address:"Dirección de entrega",notes:"Observaciones (opcional)"}
const autoFill={name:"name",phone:"tel",address:"street-address",notes:"off"}
function ContactForm({fields,change,delivery,next}:{fields:Contact;change:(value:Contact)=>void;delivery:boolean;next:()=>void}){
 const [invalid,setInvalid]=useState<Partial<Record<keyof Contact,string>>>({})
 function problem(k:keyof Contact){
   if(k==="notes")return ""
   if(!fields[k].trim())return "Completa este campo."
   return k==="phone"&&!/^\+?\d{7,15}$/.test(fields.phone.replace(/\s/g,""))?"Escribe entre 7 y 15 dígitos. Puedes incluir el prefijo +.":""
 }
 const keys=(Object.keys(fields) as (keyof Contact)[]).filter(k=>k!=="address"||delivery)
 return <form id="er-contact" noValidate onSubmit={e=>{
   e.preventDefault()
   const first=keys.find(k=>problem(k))
   if(first){
     setInvalid(Object.fromEntries(keys.map(k=>[k,problem(k)])))
     document.getElementById("er-"+first)?.focus()
   } else next()
 }}>
   <p>Usaremos estos datos para coordinar tu pedido. <Link href="/privacidad">Ver privacidad</Link></p>
   {keys.map(k=><div key={k}><label htmlFor={"er-"+k}>{fieldLabels[k]}</label>
     <input id={"er-"+k} autoComplete={autoFill[k]} name={k} required={k!=="notes"} type={k==="phone"?"tel":"text"} maxLength={k==="name"?120:k==="phone"?25:500}
       value={fields[k]} aria-invalid={!!invalid[k]} aria-describedby={invalid[k]?"error-"+k:undefined}
       onBlur={()=>setInvalid({...invalid,[k]:problem(k)})}
       onChange={e=>{change({...fields,[k]:e.target.value});setInvalid({...invalid,[k]:""})}}/>
     {invalid[k]&&<p className="er-warning" id={"error-"+k} role="alert">{invalid[k]}</p>}</div>)}
 </form>
}

function Progress({labels,current}:{labels:string[];current:number}){
 return <ol className="er-progress" aria-label="Progreso">
   {labels.map((label,i)=><li key={label} aria-current={current===i?"step":undefined}>
    <span>{i<current?<Check size={15} aria-label="Completado"/>:i+1}</span>{label}
   </li>)}
 </ol>
}

function Breakdown({data,products,remove}:{data:Catalog; products:ProductEntry[];remove?:(id:string)=>void}){
 return <div className="er-list" data-composition data-stagger>
  {products.map(p=>{
    const i=data.items.find(i=>i.id===p.id)
    return <div key={p.id} data-reveal="gift-item">
      <Photo item={i}/><span>{i?nameOf(i):"Ya no disponible"} × {p.qty}</span>
      {remove&&<button onClick={()=>remove(p.id)} aria-label={"Quitar "+(i?nameOf(i):"artículo")}><X size={18}/></button>}
    </div>
  })}
 </div>
}

function Products({data,boxEntry,counts,singles,update}:{data:Catalog;singles:ProductEntry[];boxEntry?:BoxEntry;counts:Map<string,number>;update:(products:ProductEntry[],message?:string)=>void}){
 const [search,query]=useState(""),[category,filter]=useState("")
 const listRef=useRef<HTMLDivElement>(null),previous=useRef(new Map<string,number>())
 const box=data.items.find(i=>i.id===boxEntry?.box)
 const products=boxEntry?.products??singles
 const items=data.items.filter(i=>i.kind==="product"&&i.active&&!i.archived).sort((a,b)=>Number(!!b.featured)-Number(!!a.featured))
 const {used,count}=capacity(data,products)
 const categoryOf=(id?:string)=>data.categories?.find(c=>c.id===id)
 const list=items.filter(i=>(!category||i.category_id===category||categoryOf(i.category_id)?.parent_id===category)&&nameOf(i).toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))
 useLayoutEffect(()=>{
  const nodes=listRef.current?.querySelectorAll<HTMLElement>("[data-product-key]")??[]
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches||!Element.prototype.animate){
   previous.current.clear()
   return
  }
  const next=new Map<string,number>()
  for(const node of nodes)next.set(node.dataset.productKey!,node.offsetTop)
  for(const node of nodes){
   const key=node.dataset.productKey!,old=previous.current.get(key)
   if(old===undefined)continue
   const dy=old-next.get(key)!
   if(dy&&Math.abs(dy)<window.innerHeight)node.animate(
    [{translate:"0 "+dy+"px"},{translate:"0 0"}],{duration:300,easing:"cubic-bezier(.2,.75,.25,1)"})
  }
  previous.current=next
 },[search,category,data])
 return <>
 {box&&<div className="er-caption"><h2>{nameOf(box)}</h2><p>De {box.min} a {box.max} espacios{box.max_items?" · Hasta "+box.max_items+(box.max_items===1?" artículo":" artículos"):""}</p></div>}
 <div className="er-filters"><label>Buscar productos<input type="search" value={search} onChange={e=>query(e.target.value)}/></label>
 {!!data.categories?.length&&<label>Categoría <select value={category} onChange={e=>filter(e.target.value)}>
 <option value="">Todas</option>{data.categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}</div>
 {!list.length&&<p>No hay productos para esta selección.</p>}
 <div className="er-product-list" data-stagger ref={listRef}>{list.map(i=>{
 const q=products.find(p=>p.id===i.id)?.qty??0
 const total=counts.get(i.id)??0
 const reason=box&&!fits(i,box.id)?"No cabe en este modelo":total>=available(i)||q>=9999?"Sin más stock":box&&used+i.space>box.max?"No queda espacio suficiente":box&&count>=(box.max_items??Infinity)?"Límite de artículos alcanzado":""
 function adjust(n:number){
   if(n>0&&reason)return
   const next=q?products.map(p=>p.id===i.id?{...p,qty:q+n}:p).filter(p=>p.qty>0):[...products,{id:i.id,qty:1}]
   update(next,boxEntry?.message)
 }
 const price=line(i,total||1,data.discounts)
 return <article key={i.id} data-product-key={i.id} data-reveal="gift-product" className="er-product">
  <Photo item={i}/>
  <div><small>{categoryOf(i.category_id)?.name||i.category}</small><h3>{nameOf(i)}</h3><p>{i.description}</p>
   <strong>{money(price.price-price.discount)}</strong>{box&&" · "+i.space+(i.space===1?" espacio":" espacios")}
   {reason&&<p className="er-reason">{reason}</p>}</div>
  <Controls qty={q} reason={reason} adjust={adjust} name={nameOf(i)}/>
 </article>
 })}</div>
 </>
}

export default function Create(){
 return <Suspense fallback={<p role="status">Preparando tu selección…</p>}><Journey/></Suspense>
}
function Journey(){
 const query=useSearchParams()
 return <Builder key={query.toString()} mode={query.get("modo")} id={query.get("caja")}/>
}
function Builder({mode,id}:{mode:string|null;id:string|null}){
 const heading=useRef<HTMLHeadingElement>(null)
 const panel=useRef<HTMLDialogElement>(null)
 const state=useCatalog(),data=state.data,s=data?.settings
 const [step,go]=useState(0),[editing,edit]=useState(-1)
 const [draft,save]=useState<Draft>()
 const [order,show]=useState<Order>(),[busy,wait]=useState(false),[error,warn]=useState("")
 const [fields,change]=useState({name:"",phone:"",address:"",notes:""})
 useEffect(()=>{
   if(!data||draft)return
   const timer=setTimeout(()=>{
     const saved=restore()

     if(id&&data?.settings.open&&boxes(data).some(i=>i.id===id)){
       const existing=saved.cart.findIndex(e=>"box" in e&&e.box===id)
       if(existing<0){
         saved.cart.push({box:id,products:[]})
         saved.idempotency=crypto.randomUUID()
       }
       edit(existing<0?saved.cart.length-1:existing)
       go(1)
     }else if(id)warn("Esta caja ya no está disponible. Elige otro modelo.")
     else if(mode==="carrito"||(mode!=="caja"&&saved.cart.length))go(4)
     save(saved)
   })
   return ()=>clearTimeout(timer)
 },[mode,id,data,draft])
 useEffect(()=>{
   if(!draft)return
   try{if(order)sessionStorage.removeItem(cartKey);else sessionStorage.setItem(cartKey,JSON.stringify(draft))}catch{/* Keep the in-memory draft. */}
   window.dispatchEvent(new Event('er-cart'))
 },[draft,order])
 useEffect(()=>{
   if(order)window.scrollTo(0,0)
   if(heading.current){
     window.scrollTo(0,0)
     heading.current?.focus({preventScroll:true})
   }
 },[step,order])
 if(order)return <Shell data={data} code={order.code}><Ticket initial={order} credentials={{code:order.code,token:order.token}}/></Shell>
 if(!draft||!data||!s?.open||state.failed)return <Shell data={data}><section className="er-builder er-empty">
  <Gift size={38}/><h1>{step===4?"Tu carrito":"Crea tu caja"}</h1>
  {state.failed?<><p role="alert">No pudimos comprobar la disponibilidad.</p><button className="cta" onClick={state.reload}>Reintentar</button></>:!draft||!data?<p role="status">Consultando disponibilidad…</p>:
   <><p>Los pedidos están en pausa. Puedes consultar el catálogo o revisar una compra anterior.</p><Link href="/catalogo" className="cta">Explorar el catálogo</Link><Link href="/ticket" className="back">Consultar mi pedido</Link></>}
 </section></Shell>

 const {cart,idempotency}=draft
 const {lines,fee,total,counts,issues,valid}=estimate(data,cart)
 const current=cart[editing]
 const boxEntry=current&&"box" in current?current:undefined
 const singles=cart.filter((p):p is ProductEntry=>"id" in p)

 const item=(id:string)=>data.items.find(i=>i.id===id&&i.active&&!i.archived)
 const name=(id:string)=>{const i=item(id);return i?nameOf(i):"Artículo no disponible"}
 function update(cart:CartEntry[]){
   save({cart,idempotency:crypto.randomUUID()})
   warn("")
 }
 function choose(index:number){edit(index);go(1)}
 function updateProducts(products:ProductEntry[],message?:string){
   if(!boxEntry){update([...cart.filter(p=>"box" in p),...products]);return}
   const next:BoxEntry={box:boxEntry.box,products}
   if(message)next.message=message
   update(cart.map((e,i)=>i===editing?next:e))
 }
 async function reserve(){
   wait(true);warn("")
   try{
     const o=await api<Order>("create",{...fields,address:s?.delivery?fields.address:"",phone:fields.phone.replace(/\s/g,""),cart,idempotency,method:"yape",total})
     show(o)
   }catch(e){
     warn((e instanceof Error?e.message:"Revisa la conexión.")+" Verifica tus pedidos antes de modificar la selección. Si hubo cambios de precio o stock, revisa el nuevo resumen.")
     state.reload()
     go(4)
   }finally{wait(false)}
 }
 const box=step<4&&boxEntry?item(boxEntry.box):undefined
 const products=boxEntry?.products??singles
 const {count,used}=capacity(data,products)
 const units=(id:string)=>counts.get(id)??0
 const unitPrice=(i:Item)=>{
   const p=line(i,units(i.id)||1,data.discounts)
   return p.price-p.discount
 }
 const choosing=step===0
 const editingBox=!!box&&step>0&&step<4
 const inCheckout=step>=4
 const boxModels=boxes(data)
 const boxValid=editingBox&&boxEntry&&estimate(data,[boxEntry]).issues.length===0
 const title=["Elige tu caja",box?"Llena tu caja":"Productos individuales","Una nota para alguien especial","Revisa tu creación","Tu carrito","Tus datos","Revisa el pedido"][step]
 function toCart(){go(4);edit(-1)}
 function previous(){
   if(step===1)toCart()
   else if(step===3)go(box?.personalization?2:1)
   else go(step-1)
 }
 const progress=step>=4?["Carrito","Tus datos","Revisión"]:box?.personalization?["Caja","Detalles","Dedicatoria","Revisión"]:["Caja","Detalles","Revisión"]
 const next=step===1?(box?box.personalization?2:3:4):step+1
 const action=step===3?"Ver carrito":step===5?"Continuar al pago":step===6?busy?"Reservando…":"Reservar con Yape":"Continuar"
 const capacityLabel=box?used+" de "+box.max+" espacios · "+count+(box.max_items?" de "+box.max_items:"")+" artículo"+(count===1?"":"s"):""
 const removeProduct=(id:string)=>updateProducts(products.filter(p=>p.id!==id),boxEntry?.message)
 const detail=<>
   {editingBox&&<>
    <div className="er-model"><Photo item={box}/><div><h3>{nameOf(box)}</h3><span>Base {money(unitPrice(box))}</span></div></div>
    <div className="er-capacity">
     <label>{capacityLabel}<meter min={0} max={box.max} value={used}/></label>
     <p>Espacios libres · {Math.max(0,box.max-used)}{used<box.min?" · Faltan "+(box.min-used)+" para el mínimo":""}</p>
    </div>
   </>}
   {step===1&&(
    products.length?<Breakdown data={data} products={products} remove={removeProduct}/>:<p>Elige los artículos que quieras incluir.</p>
   )}
   {inCheckout?<Summary lines={lines} total={total} fee={fee}/>:<div>
     {fee>0&&<p className="row">Cargo adicional <span>{money(fee)}</span></p>}
     <p className="row"><strong>Total del pedido</strong><strong aria-live="polite">{money(total)}</strong></p>
   </div>}
 </>
 const locked=busy||(step===4&&!valid)||(step===1&&(box?!boxValid:!singles.length))||step===6&&(!s.yape||!valid)
 const nextButton=<button type={step===5?"submit":"button"} form={step===5?"er-contact":undefined} className="cta" disabled={locked} onClick={()=>{
   if(step===6)void reserve()
   else if(step!==5)go(next)
 }}>{action}<ArrowRight size={17} aria-hidden="true"/></button>

 return <Shell data={data}>
  <section className="er-builder" id="paso" key={step}>
   <div className="er-top">
    <div>
     <p className="eyebrow">{inCheckout?"Tu pedido":step===1&&!box?"Elige sin caja":"Cajas personalizadas"}</p>
     <h1 tabIndex={-1} ref={heading} data-reveal={step<5?"editorial":undefined}>{title}</h1>
    </div>
    {(step!==1||box)&&<Progress labels={progress} current={inCheckout?step-4:step===3?progress.length-1:step}/>}
   </div>
   {error&&<p className="er-warning" role="alert">{error} <Link href="/ticket">Consultar mis pedidos</Link></p>}
   {choosing&&<>
    <div className="er-alt">
     <button className="back" onClick={()=>choose(-1)}><ShoppingBag size={18}/>Comprar productos individuales</button>
     {!!cart.length&&<button className="back" onClick={toCart}>Ver carrito <ArrowRight size={16}/></button>}
    </div>
    {!boxModels.length&&<p>Por ahora no tenemos cajas disponibles.</p>}
    <div className="er-models" data-stagger>
     {boxModels.map(i=>{
       const full=units(i.id)>=available(i)
       return <button key={i.id} data-reveal="gift-product" disabled={full} onClick={()=>{update([...cart,{box:i.id,products:[]}]);choose(cart.length)}}>
        <ViewTransition name={"product-image-"+i.id} default="none" share="product-morph"><Photo item={i}/></ViewTransition>
        <span className="er-price"><strong>{nameOf(i)}</strong>{money(unitPrice(i))}</span>
        {i.description&&<span>{i.description}</span>}
        {(i.dimensions||i.eta)&&<span>{[i.dimensions,i.eta].filter(Boolean).join(" · ")}</span>}
        <span>De {i.min} a {i.max} espacios{i.max_items?" · Hasta "+i.max_items+(i.max_items===1?" artículo":" artículos"):""}</span>
        <span className="er-pick">{full?"Última unidad en tu carrito":"Elegir esta caja"}<ArrowRight size={17}/></span>
       </button>
     })}
    </div>
   </>}
   {step===4&&!cart.length&&<div className="er-empty"><ShoppingBag/><h2>Tu carrito está vacío</h2>
     <p>Puedes elegir artículos sueltos o armar una caja con tus favoritos.</p>
     <button className="cta" onClick={()=>go(0)}>Crear una caja</button>
     <Link href="/catalogo" className="back">Explorar el catálogo</Link>
   </div>}
   {!choosing&&(cart.length>0||step===1)&&<div className="er-layout">
    <div className="er-selection">
     {step===1&&<Products data={data} boxEntry={boxEntry} counts={counts} singles={singles} update={updateProducts}/>}
     {step===2&&box?.personalization&&<>
       <Mail size={34} aria-hidden="true"/>
       <label>Dedicatoria (opcional)<textarea rows={6} maxLength={500} value={boxEntry?.message??""} onChange={e=>updateProducts(products,e.target.value)}/></label>
       <small>{boxEntry?.message?.length??0} de 500 caracteres</small>
     </>}
     {step===3&&editingBox&&<>
       <div className="er-review">
        <Photo item={box}/><h2>{nameOf(box)}</h2>
        <Breakdown data={data} products={products}/>
        {boxEntry?.message&&<blockquote>{boxEntry.message}</blockquote>}
        <small>Vista referencial de los artículos elegidos. La distribución final puede variar.</small>
       </div>
       <button className="back" onClick={()=>go(1)}>Editar contenido</button>
     </>}
     {step===4&&<>
       {cart.map((entry,index)=>{
        const isBox="box" in entry
        const id=isBox?entry.box:entry.id
        const i=item(id)
        const amount=i?unitPrice(i)*(isBox?1:entry.qty):0
        return <article key={index} className="er-entry">
         <Photo item={i}/>
         <div>
          <small className="eyebrow">{isBox?"Caja personalizada":"Producto individual"}</small>
          <h2>{name(id)}</h2>
          {i&&<p>{isBox?"Precio base · ":""}{money(amount)}</p>}
          {isBox?<><Breakdown data={data} products={entry.products}/>{entry.message&&<blockquote>{entry.message}</blockquote>}</>:
           i&&<Controls name={name(id)} qty={entry.qty} reason={units(id)>=available(i)||entry.qty>=9999?"Sin más stock":""} adjust={n=>{
            const qty=entry.qty+n
            update(qty?cart.map((e,j)=>j===index?{id,qty}:e):cart.filter((_,j)=>j!==index))
           }}/>}
          <div className="er-alt">
           {isBox&&i&&<button className="back" onClick={()=>choose(index)}><Pencil size={15}/>Editar</button>}
           <button className="back" onClick={()=>{update(cart.filter((_,j)=>j!==index));edit(-1)}}><Trash2 size={15}/>Quitar</button>
          </div>
         </div>
        </article>
       })}
       <button className="back" onClick={()=>go(0)}>Seguir comprando <ArrowRight size={16}/></button>
     </>}
     {step===5&&<ContactForm fields={fields} change={change} delivery={s.delivery} next={()=>go(6)}/>}
     {step===6&&<>
       <h2>Datos de contacto</h2>
       <p>{fields.name} · {fields.phone}</p>{s.delivery&&<p>{fields.address}</p>}<p>{fields.notes}</p>
       <button className="back" disabled={busy} onClick={()=>go(5)}>Editar datos</button>
       <h2>Pago por Yape</h2>
       <p>Al reservar, recibirás el número de pedido y los datos para pagar. Guardaremos los artículos durante {s.minutes} minutos.</p>
       <p>Envía el comprobante desde tu pedido. Verificaremos el ingreso antes de preparar tu compra.</p>
       {!s.yape&&<p role="status">Yape no está disponible.</p>}
       <Link href="/condiciones">Condiciones de compra</Link>
     </>}
     {step!==4&&<button className="back" disabled={busy} onClick={previous}><ArrowLeft size={17}/>{step===1?"Volver al carrito":"Volver"}</button>}
     {issues.map(m=><p key={m} className="er-warning" role="status">{m}</p>)}
    </div>
    <aside className={inCheckout?"er-aside er-totals":"er-aside"} aria-label="Resumen de compra">
     <h2>Resumen del pedido</h2>
     <div className="er-detail">{detail}</div>
     <div className="er-sticky">
      <button className="er-toggle" aria-haspopup="dialog" onClick={()=>panel.current?.showModal()}>Ver resumen <ChevronUp size={18}/></button>
      <ViewTransition update="er-summary-update" default="none"><strong aria-live="polite">Total {money(total)}</strong></ViewTransition>
      {capacityLabel&&<ViewTransition update="er-summary-update" default="none"><small>{capacityLabel}{box&&" · Libres "+Math.max(0,box.max-used)}</small></ViewTransition>}
      {nextButton}
     </div>
    </aside>
    <dialog ref={panel} aria-label="Resumen de compra" className="er-drawer">
     <div className="er-alt"><h2>Tu selección</h2><button aria-label="Cerrar resumen" onClick={()=>panel.current?.close()}><X/></button></div>
     {detail}
    </dialog>
   </div>}
  </section>
 </Shell>
}
