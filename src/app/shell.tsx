"use client"
import Link from "next/link"
import Image from "next/image"
import {usePathname} from "next/navigation"
import {Menu,Search,ShoppingBag,UserRound,MessageCircle,X,Sparkle,ChevronDown,ArrowUpRight} from "lucide-react"
import {Photo,Price} from "./collection"
import {storedCart} from "./cart"
import {ViewTransition,useState,useEffect,useRef,useTransition} from "react"
import {api,wa,money,boxes,nameOf,type Catalog,type Line} from "./shop"

type Message={id:string;body:string;staff:boolean;closed:boolean;seen:boolean}
function Chat({phone,code}:{phone?:string;code?:string}){
 const [open,toggle]=useState(false),[messages,set]=useState<Message[]>([]),[error,warn]=useState(""),[busy,wait]=useState(false)
 const dialog=useRef<HTMLDialogElement>(null)
 const list=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  let live=true
  async function poll(){
   if(document.hidden)return
   try{
    const m=await api<Message[]>("messages")
    if(!live)return
    set(m)
    if(open&&m.some(v=>v.staff&&!v.seen))await api("seen")
   }catch{if(open&&live)warn("Chat sin conexión. Vuelve a abrirlo en unos momentos.")}
  }
  const start=setTimeout(poll),timer=setInterval(poll,open?5000:30000)
  return ()=>{live=false;clearTimeout(start);clearInterval(timer)}
 },[open])
 useEffect(()=>{list.current?.scrollTo(0,list.current.scrollHeight)},[messages.length,open])
 const count=messages.filter(m=>m.staff&&!m.seen).length
 return <aside className="chat" aria-label="Atención al cliente">
 <button className="chat-toggle" onClick={()=>{dialog.current?.showModal();toggle(true);warn("")}}>
 <MessageCircle size={19} aria-hidden/> Abrir chat {count>0&&"("+count+")"}</button>
 <dialog ref={dialog} className="chatbody" aria-label="Habla con el equipo" onClose={()=>toggle(false)}>
 <div className="chat-top"><strong>Habla con el equipo</strong><button className="tool" onClick={()=>dialog.current?.close()} aria-label="Cerrar chat"><X/></button></div>
 <div ref={list} role="log" aria-label="Mensajes">{!messages.length&&<p>¿Qué te gustaría preguntar?</p>}{messages.map(m=><p key={m.id}><b>{m.staff?"Equipo":"Tú"}</b> {m.body}</p>)}</div>
 {messages.at(-1)?.closed&&<p>Conversación cerrada. Envía un mensaje para reabrirla.</p>}<form onSubmit={async e=>{
 e.preventDefault();const f=e.currentTarget;wait(true);warn("")
 try{await api("send",{body:new FormData(f).get("body"),code});f.reset();set(await api<Message[]>("messages"))}catch{warn("No pudimos verificar el envío. Revisa tu conexión.")}finally{wait(false)}
 }}><label>Mensaje<input required name="body" maxLength={500}/></label><button className="cta" disabled={busy}>Enviar</button></form>
 {error&&<p role="alert">{error}</p>}{phone&&<a href={wa(phone)}>Abrir WhatsApp</a>}</dialog></aside>
}

function Navigation({data}:{data?:Catalog}){
 const path=usePathname()
 const [count,setCount]=useState(0)
 const [,startCountTransition]=useTransition()
 const menu=useRef<HTMLDialogElement>(null)
 const dropdown=useRef<HTMLDetailsElement>(null)
 useEffect(()=>{
   function refresh(){
     try{const next=storedCart().reduce((sum,e)=>sum+("id" in e?e.qty:1),0);startCountTransition(()=>setCount(next))}catch{startCountTransition(()=>setCount(0))}
   }
   function outside(e:Event){
     if(dropdown.current&&!dropdown.current.contains(e.target as Node))dropdown.current.open=false
   }
   const timer=setTimeout(refresh)
   window.addEventListener("er-cart",refresh)
   window.addEventListener("pageshow",refresh)
   document.addEventListener("click",outside)
   document.addEventListener("focusin",outside)
   return ()=>{clearTimeout(timer);window.removeEventListener("er-cart",refresh);window.removeEventListener("pageshow",refresh);document.removeEventListener("click",outside);document.removeEventListener("focusin",outside)}
 },[])
 const categories=data?.categories?.filter(c=>!c.parent_id)??[]
 const catalog=<Link href="/catalogo" aria-current={path==="/catalogo"?"page":undefined}>Catálogo</Link>
 const links=<>
 <Link href="/" aria-current={path==="/"?"page":undefined}>Inicio</Link>
 {categories.length?<details ref={dropdown} className="menu-drop" onKeyDown={e=>{
  if(e.key==="Escape"){e.currentTarget.open=false;e.currentTarget.querySelector("summary")?.focus()}
 }}><summary>Catálogo <ChevronDown size={15} aria-hidden/></summary><div onClickCapture={()=>{if(dropdown.current)dropdown.current.open=false}}>
 <Link href="/catalogo">Ver todo</Link>{categories.map(c=><Link key={c.id} href={"/catalogo?categoria="+encodeURIComponent(c.id)}>{c.name}</Link>)}</div></details>:catalog}
 <Link href="/crear?modo=caja" aria-current={path==="/crear"?"page":undefined}>Arma tu caja</Link>
 <Link href="/#como">Cómo funciona</Link>
 </>
 return <>
 <button className="tool open-menu" aria-label="Abrir menú" onClick={()=>menu.current?.showModal()}><Menu/></button>
 <Brand data={data}/>
 <nav className="main-nav" aria-label="Principal">{links}</nav>
 <div className="tools">
 <Link href="/catalogo?buscar=1" className="tool search-tool" aria-label="Buscar productos" title="Buscar productos"><Search/></Link>
 <Link href="/ticket" className="tool" aria-label="Mis pedidos" title="Mis pedidos"><UserRound/></Link>
 <Link href="/crear?modo=carrito" className="tool bag" aria-label={"Carrito, "+count+" artículos"} title="Carrito"><ShoppingBag/><ViewTransition update="er-summary-update" default="none"><span>{count}</span></ViewTransition></Link>
 </div>
 <dialog ref={menu} aria-label="Menú de la tienda" className="menu-mobile">
 <button className="tool" aria-label="Cerrar menú" onClick={()=>menu.current?.close()}><X/></button>
 <nav aria-label="Principal móvil" onClickCapture={e=>{if((e.target as Element).closest("a"))menu.current?.close()}}>
 <Link href="/">Inicio</Link><Link href="/catalogo?buscar=1">Buscar productos</Link>{catalog}
 {categories.map(c=><Link key={c.id} className="subcat" href={"/catalogo?categoria="+encodeURIComponent(c.id)}>{c.name}</Link>)}
 <Link href="/crear?modo=caja">Arma tu caja</Link>
 <Link href="/#como">Cómo funciona</Link>
 <Link href="/ticket">Mis pedidos</Link>
 <Link href="#contacto">Contacto</Link>
 </nav></dialog>
 </>
}
function Brand({data}:{data?:Catalog}){
 return <Link href="/" className="brand"><Image unoptimized width={58} height={58} src={data?.settings.logo||"/brand/logo-entre-recuerdos.webp"} alt=""/>{data?.settings.brand||"Entre Recuerdos"}</Link>
}
function ExperienceMotion(){
 useEffect(()=>{
  document.documentElement.classList.add("motion-ready")
  const reduce=window.matchMedia("(prefers-reduced-motion: reduce)")
  const seen=new WeakSet<Element>()
  let observer:IntersectionObserver|null=null
  if("IntersectionObserver" in window)observer=new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add("is-revealed");observer?.unobserve(entry.target)}
  },{threshold:.12,rootMargin:"0px 0px -5% 0px"})
  const scan=(scope:ParentNode)=>scope.querySelectorAll<HTMLElement>("[data-reveal]").forEach(item=>{
   if(seen.has(item))return
   seen.add(item)
   if(reduce.matches){item.classList.add("is-revealed");return}
   const group=item.parentElement?.closest<HTMLElement>("[data-stagger]")
   if(group)item.style.setProperty("--reveal-delay",Math.min(3,Math.max(0,Array.from(group.children).indexOf(item)))*55+"ms")
   if(observer)observer.observe(item);else item.classList.add("is-revealed")
  })
  scan(document)
  const mutations=new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{
   if(node instanceof HTMLElement){if(node.matches("[data-reveal]"))scan(node.parentElement??document);else scan(node)}
  })))
  mutations.observe(document.querySelector(".store")??document.body,{childList:true,subtree:true})
  const magnetic=(event:PointerEvent)=>{
   const target=event.target instanceof Element?event.target.closest<HTMLElement>("[data-magnetic]"):null
   if(!target||event.pointerType==="touch"||reduce.matches)return
   const rect=target.getBoundingClientRect(),x=event.clientX-(rect.left+rect.width/2),y=event.clientY-(rect.top+rect.height/2)
   target.style.setProperty("--mag-x",Math.max(-5,Math.min(5,x*.09))+"px")
   target.style.setProperty("--mag-y",Math.max(-5,Math.min(5,y*.09))+"px")
  }
  const reset=(event:PointerEvent)=>{
   const target=event.target instanceof Element?event.target.closest<HTMLElement>("[data-magnetic]"):null
   if(target&&event.relatedTarget instanceof Node&&target.contains(event.relatedTarget))return
   if(target){target.style.setProperty("--mag-x","0px");target.style.setProperty("--mag-y","0px")}
  }
  const motionChange=()=>{if(reduce.matches){observer?.disconnect();document.querySelectorAll("[data-reveal]").forEach(el=>el.classList.add("is-revealed"))}else scan(document)}
  document.addEventListener("pointermove",magnetic,{passive:true})
  document.addEventListener("pointerout",reset)
  reduce.addEventListener("change",motionChange)
  return ()=>{mutations.disconnect();observer?.disconnect();document.removeEventListener("pointermove",magnetic);document.removeEventListener("pointerout",reset);reduce.removeEventListener("change",motionChange)}
 },[])
 return null
}
export function Shell({children,data,code}:{children:React.ReactNode;data?:Catalog;code?:string}){
 const s=data?.settings
 return <div className="store">
 <ExperienceMotion/>
 <a className="skip" href="#contenido">Saltar al contenido</a>
 <div className="announcement"><Sparkle size={13} aria-hidden/> Detalles y regalos personalizados en Perú <Sparkle size={13} aria-hidden/></div>
 <header className="site-head"><div className="wrap mast"><Navigation data={data}/></div></header>
 <main id="contenido" tabIndex={-1}><ViewTransition default="none" enter="er-page" exit="er-page">{children}</ViewTransition></main>
 <footer className="site-foot" id="contacto"><div className="wrap">
 <div><Brand data={data}/><p>Detalles para regalar y regalarte.</p></div>
 <div><strong>Tienda</strong><Link href="/catalogo">Catálogo</Link><Link href="/crear?modo=caja">Arma tu caja</Link><Link href="/ticket">Mis pedidos</Link></div>
 <div><strong>Atención</strong>
 <Chat phone={s?.whatsapp} code={code}/>
 {s?.email&&<a href={"mailto:"+s.email}>{s.email}</a>}
 {s?.whatsapp&&<a href={wa(s.whatsapp)}>WhatsApp <ArrowUpRight size={16}/></a>}
 <a href={s?.instagram?.startsWith("https://")?s.instagram:"https://www.instagram.com/entrerecuerdos.pe/"}>Instagram <ArrowUpRight size={16}/></a>
 {s?.facebook?.startsWith("https://")&&<a href={s.facebook}>Facebook</a>}
 {s?.hours&&<p>{s.hours}</p>}</div>
 <div><strong>Información</strong><Link href="/#preguntas">Preguntas frecuentes</Link>
 <Link href="/privacidad">Privacidad</Link><Link href="/condiciones">Condiciones de compra</Link></div>
 </div></footer></div>
}
export function Boxes({data}:{data:Catalog}){
 const models=boxes(data).slice(0,3)
 if(!models.length||!data.settings.open)return null
 return <section className="wrap picks" id="cajas">
 <div className="section-top"><h2>Elige tu caja</h2><Link className="back" href="/crear?modo=caja">Comparar cajas <ArrowUpRight size={18}/></Link></div>
 <ul className="collection box-list" data-stagger>{models.map(i=><li key={i.id} data-reveal="product-card">
  <Link className="product-link" href={"/crear?caja="+encodeURIComponent(i.id)}>
   <div className="still"><ViewTransition name={"product-image-"+i.id} default="none" share="product-morph"><Photo src={i.image||i.images?.[0]} alt={nameOf(i)}/></ViewTransition></div>
   <div className="caption"><div><h3>{nameOf(i)}</h3>
   <p>{i.dimensions&&i.dimensions+" · "}De {i.min} a {i.max} espacios</p>
   Precio base <Price item={i} data={data}/></div><ArrowUpRight size={21} aria-hidden/></div>
  </Link>
 </li>)}</ul>
 </section>
}
export function Summary({lines,fee,total}:{lines:Line[];fee:number;total:number}){
 const subtotal=lines.reduce((n,i)=>n+i.price*i.qty,0)
 return <div>{lines.map((l,index)=><div className="row" key={index}><span>{l.group_index!=null&&<small>Caja {l.group_index} · </small>}{l.name} × {l.qty} ({money(l.price)} c/u){l.message&&<p>Dedicatoria · {l.message}</p>}</span><b>{money(l.qty*l.price)}</b></div>)}
 <div className="row">Subtotal <span>{money(subtotal)}</span></div>
 <div className="row">Descuentos <span>− {money(subtotal+fee-total)}</span></div>
 {!!fee&&<div className="row">Cargo adicional <span>{money(fee)}</span></div>}
 <div className="row"><strong>Total</strong><strong>{money(total)}</strong></div></div>
}
