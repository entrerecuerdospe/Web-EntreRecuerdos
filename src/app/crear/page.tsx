"use client"
import {useEffect,useState} from "react"
import Image from "next/image"
import {Plus,Minus} from "lucide-react"
import {Shell,Summary,Boxes} from "../shell"
import {Gift} from "../gift"
import {available,api,boxes,line,money,nameOf,useCatalog,type Order} from "../shop"
import Ticket from "../receipt"

export default function Create(){
 const state=useCatalog(),data=state.data,s=data?.settings
 const [step,go]=useState(0),[id,select]=useState(""),[qty,set]=useState<Record<string,number>>({})
 const [order,show]=useState<Order>(),[busy,wait]=useState(false),[error,warn]=useState("")
 const [fields,change]=useState({name:"",phone:"",address:"",notes:""})
 useEffect(()=>{const timer=setTimeout(()=>{const id=new URLSearchParams(location.search).get("caja");if(id){select(id);go(1)}});return ()=>clearTimeout(timer)},[])
 const box=data&&s?.open&&boxes(data).find(i=>i.id===id)
 const items=data?.items.filter(i=>i.kind==="product"&&i.active&&!i.archived)??[]
 const chosen=items.filter(i=>qty[i.id]>0),used=chosen.reduce((n,i)=>n+i.space*qty[i.id],0)
 const lines=box&&data?[line(box,1,data.discounts),...chosen.map(i=>line(i,qty[i.id],data.discounts))]:[]
 const fee=s?.fee??0,total=lines.reduce((n,l)=>n+l.qty*(l.price-l.discount),fee)
 const valid=box&&used>=box.min&&used<=box.max&&(chosen.length>0||box.min===0)&&chosen.every(i=>qty[i.id]<=available(i)&&(!i.boxes?.length||i.boxes.includes(box.id)))
 const current=box?step:0
 useEffect(()=>{if(current>0)window.scrollTo(0,0)},[current])
 async function reserve(method:string){
 wait(true);warn("")
 try{const o=await api<Order>("create",{...fields,box:id,products:chosen.map(i=>({id:i.id,qty:qty[i.id]})),method,total});show(o)}
 catch(e){warn(e instanceof Error?e.message:"Revisa tu conexión e inténtalo otra vez.");state.reload();go(1)}
 finally{wait(false)}
 }
 if(order)return <Shell data={data} code={order.code}><Ticket initial={order} credentials={{code:order.code,token:order.token}}/></Shell>
 return <Shell data={data}><section className="sheet" key={current} id="paso">
 <p>Paso {current+1} de 6</p><h1>{["Elige tu caja","Añade los detalles","Revisa tu caja","Tus datos","Elige cómo pagar"][current]}</h1>
 {!current?<Boxes state={state} select={v=>{if(v!==id)set({});select(v);go(1)}}/>:box&&<>
 {current<=2&&<><Gift open={current===1}/><h3>{box.name}</h3>
 <label>Espacios ocupados {used} de {box.max} · mínimo {box.min}<meter min={0} max={box.max} value={used}/></label></>}
 {current===1&&<>
 {!items.length&&<p>No hay productos disponibles.</p>}
 {items.map(i=>{
 const q=qty[i.id]||0
 const reason=i.boxes?.length&&!i.boxes.includes(box.id)?"No cabe en este modelo":q>=available(i)?"Sin más stock":used+i.space>box.max?"No queda espacio suficiente":""
 const adjust=(n:number)=>set({...qty,[i.id]:q+n})
 const price=line(i,q||1,data.discounts)
 return <div key={i.id} className="row">
 <div>{i.image&&<Image unoptimized src={i.image} width={96} height={96} alt=""/>}<small>{i.category}</small><h3>{nameOf(i)}</h3><p>{i.description}</p>
 {money(price.price-price.discount)} · {i.space} espacio(s)
 {reason&&<p>{reason}</p>}</div>
 <div className="counter"><button disabled={!q} onClick={()=>adjust(-1)} aria-label={"Retirar "+i.name}><Minus/></button><b key={q}>{q}</b><button disabled={!!reason} onClick={()=>adjust(1)} aria-label={"Añadir "+i.name}><Plus/></button></div></div>
 })}
 <h3 aria-live="polite" key={total}>Total {money(total)}</h3></>}
 {current>=2&&<Summary lines={lines} fee={fee} total={total}/>}
 {current===3?<form onSubmit={e=>{e.preventDefault();go(4)}}>
 {(["name","phone","address","notes"] as const).map(k=>k==="address"&&!s.delivery?null:<label key={k}>{{name:"Nombre",phone:"WhatsApp",address:"Dirección de entrega",notes:"Observaciones (opcional)"}[k]}<input required={k!=="notes"} type={k==="phone"?"tel":"text"} pattern={k==="phone"?"[+0-9 ]{9,16}":undefined} maxLength={k==="name"?90:300} value={fields[k]} onChange={e=>change({...fields,[k]:e.target.value})}/></label>)}
 <button className="cta">Continuar al pago</button></form>:current===4?<>
 <p>{fields.name} · {fields.phone}</p><p>{fields.address}</p><p>{fields.notes}</p>
 <p>Al elegir el método se genera tu ticket y se reserva la caja durante {s.minutes} minutos. El equipo verificará el pago.</p>
 {s.yape&&s.qr&&s.number&&s.holder&&<button className="cta" disabled={busy||!valid} onClick={()=>reserve("yape")}>Reservar con Yape</button>}
 {s.bank&&s.bank_holder&&s.account&&s.bank_name&&<button className="cta" disabled={busy||!valid} onClick={()=>reserve("bank")}>Reservar con transferencia</button>}
 {!((s.yape&&s.qr&&s.number&&s.holder)||(s.bank&&s.bank_holder&&s.account&&s.bank_name))&&<p>No hay métodos de pago disponibles.</p>}</>:<button disabled={!valid} className="cta" onClick={()=>go(current+1)}>Continuar</button>}
 <button className="back" disabled={busy} onClick={()=>go(current-1)}>Volver</button></>}
 {error&&<p role="alert">{error}</p>}
 </section></Shell>
}