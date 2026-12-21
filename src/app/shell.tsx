"use client"
import Link from "next/link"
import Image from "next/image"
import {useState,useEffect,useRef} from "react"
import {api,wa,money,boxes,line,type Catalog,type Line} from "./shop"

type Message={id:string;body:string;staff:boolean;closed:boolean;seen:boolean}
function Chat({phone,code}:{phone?:string;code?:string}){
 const [open,toggle]=useState(false),[messages,set]=useState<Message[]>([]),[error,warn]=useState(""),[busy,wait]=useState(false)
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
 {open&&<div className="chatbody"><strong>Habla con el equipo</strong>
 <div ref={list} role="log">{!messages.length&&<p>¿Qué te gustaría preguntar?</p>}{messages.map(m=><p key={m.id}><b>{m.staff?"Equipo":"Tú"}</b> {m.body}</p>)}</div>
 {messages.at(-1)?.closed&&<p>Conversación cerrada. Envía un mensaje para reabrirla.</p>}<form onSubmit={async e=>{
 e.preventDefault();const f=e.currentTarget;wait(true);warn("")
 try{await api("send",{body:new FormData(f).get("body"),code});f.reset();set(await api<Message[]>("messages"))}catch{warn("No pudimos verificar el envío. Revisa tu conexión.")}finally{wait(false)}
 }}><label>Mensaje<input required name="body" maxLength={500}/></label><button className="cta" disabled={busy}>Enviar</button></form>
 {error&&<p role="alert">{error}</p>}{phone&&<a href={wa(phone)}>Abrir WhatsApp</a>}</div>}
 <button className="bubble" aria-expanded={open} onClick={()=>{toggle(!open);warn("")}} aria-label={open?"Cerrar chat":"Abrir chat"}>
 <svg width="25" height="25" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.6" aria-hidden="true"><path d={open?"M5 5L19 19M5 19L19 5":"M5 17A9.5 9 0 1 1 9 20L3 22ZM8 10H16M8 14H13"}/></svg>
 <span aria-live="polite">{!open&&count>0?count:""}</span></button></aside>
}
export function Shell({children,data,code}:{children:React.ReactNode;data?:Catalog;code?:string}){
 const s=data?.settings
 const logo=<Link href="/" className="brand"><Image unoptimized width={60} height={60} src={s?.logo||"/brand/logo-entre-recuerdos.webp"} alt=""/>{s?.brand||"Entre Recuerdos"}</Link>
 return <div className="store">
 <header className="wrap">{logo}<nav><Link href="/#cajas">Cajas</Link><Link href="/#como">Cómo funciona</Link><Link href="/#contacto">Contacto</Link></nav><Link href="/ticket" className="lookup">Mi pedido</Link></header>
 <main>{children}</main>
 <footer className="wrap" id="contacto">{logo}<div><strong>Contacto</strong>{s?.hours&&<p>{s.hours}</p>}
 {s?.email&&<a href={"mailto:"+s.email}>{s.email}</a>}
 {s?.whatsapp&&<a href={wa(s.whatsapp)}>WhatsApp</a>}
 {s?.instagram?.startsWith("https://")&&<a href={s.instagram}>Instagram</a>}
 {s?.facebook?.startsWith("https://")&&<a href={s.facebook}>Facebook</a>}
 <p>Escríbenos por el chat de la tienda.</p></div>
 <div><Link href="/privacidad">Privacidad</Link><Link href="/condiciones">Condiciones</Link></div></footer>
 {(s||!data)&&<Chat phone={s?.whatsapp} code={code}/>}</div>
}
export function Boxes({state,select}:{state:{data?:Catalog;failed:boolean;reload:()=>void};select?:(id:string)=>void}){
 const {data,failed,reload}=state
 if(failed)return <p>No pudimos cargar las cajas. <button onClick={reload}>Reintentar</button></p>
 if(!data)return <p role="status">Consultando disponibilidad…</p>
 if(!boxes(data).length||!data.settings.open)return <p>Por ahora no hay cajas disponibles para pedir. Puedes consultar la próxima disponibilidad en el chat.</p>
 return <div className="collection">{boxes(data).map(i=>{
 const l=line(i,1,data.discounts)
 const body=<>{i.image&&<Image unoptimized src={i.image} width={600} height={450} alt=""/>}<h3>{i.name}</h3><p>{i.description}</p>
 <p>{[i.dimensions,i.eta].filter(Boolean).join(" · ")}</p><p>Capacidad de {i.min} a {i.max} espacios</p>
 <b>{l.discount>0&&<del>{money(i.price)}</del>} {money(i.price-l.discount)}</b></>
 return select?<button key={i.id} onClick={()=>select(i.id)}>{body}</button>:<Link href={"/crear?caja="+i.id} key={i.id}>{body}</Link>
 })}</div>
}
export function Summary({lines,fee,total}:{lines:Line[];fee:number;total:number}){
 const subtotal=lines.reduce((n,i)=>n+i.price*i.qty,0)
 return <div>{lines.map(l=><div className="row" key={l.id}><span>{l.name} × {l.qty} ({money(l.price)} c/u)</span><b>{money(l.qty*l.price)}</b></div>)}
 <div className="row">Subtotal <span>{money(subtotal)}</span></div>
 <div className="row">Descuentos <span>− {money(subtotal+fee-total)}</span></div>
 {!!fee&&<div className="row">Cargo adicional <span>{money(fee)}</span></div>}
 <div className="row"><strong>Total</strong><strong>{money(total)}</strong></div></div>
}