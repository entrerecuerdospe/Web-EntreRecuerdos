"use client"

import {useCallback, useEffect, useRef, useState} from "react"
import Image from "next/image"
import {Check, CircleAlert, CircleCheck, Clock3, Copy as CopyIcon, LockKeyhole, MessageCircle, PackageCheck, Printer, RefreshCw, Upload} from "lucide-react"
import {api, wa, money, type Order} from "./shop"
import {Summary} from "./shell"
import "./private.css"

export const labels={correction:"Corrección requerida",cancelled:"Pago cancelado",refund_pending:"Reembolso pendiente",refunded:"Reembolsado",pending:"Pendiente de pago",review:"En revisión",confirmed:"Pago confirmado",rejected:"Pago rechazado"}
export const statuses={received:"Pedido recibido",waiting:"En espera",preparing:"En preparación",ready:"Listo para entregar",completed:"Pedido completado",cancelled:"Pedido cancelado"}
const preparation={pending:"",selecting:"Selección de productos",assembling:"Caja en armado",personalizing:"Personalización",packed:"Empaquetado"}
const delivery={pending:"",ready:"Listo para entrega",transit:"En camino",delivered:"Entregado"}
const titles={correction:"Revisa tu comprobante",cancelled:"Pago cancelado",refund_pending:"Reembolso pendiente",refunded:"Reembolso registrado",pending:"Tu ticket está listo",review:"Estamos verificando tu pago.",confirmed:"Pago confirmado",rejected:"Pago rechazado"}
const date = new Intl.DateTimeFormat("es-PE",{timeZone:"America/Lima",dateStyle:"medium",timeStyle:"short"})

function Copy({value, what}:{value:string;what:string}) {
  const [feedback,set]=useState("")
  return <button className="copy-order" type="button" aria-label={"Copiar "+what} onClick={async()=>{
    try { await navigator.clipboard.writeText(value); set("Copiado") }
    catch { set("Selecciona y copia el dato") }
  }}><CopyIcon size={16} aria-hidden/> <span aria-live="polite">{feedback||"Copiar"}</span></button>
}

type Event = NonNullable<Order["events"]>[number]
function milestone(event:Event, prior?:Event) {
  const changes:string[]=[]
  if (prior?.status!==event.status) changes.push(statuses[event.status])
  if (prior?.payment!==event.payment) changes.push(labels[event.payment])
  if (event.preparation && prior?.preparation!==event.preparation) changes.push(preparation[event.preparation])
  if (event.delivery_state && event.delivery_state!=="ready" && prior?.delivery_state!==event.delivery_state) changes.push(delivery[event.delivery_state])
  return changes.filter(Boolean).join(" · ")
}

function Tracking({order}:{order:Order}) {
  const events=order.events||[]
  const last=events.at(-1)
  return <section className="order-block">
    <h2>Seguimiento</h2>
    <dl className="order-progress">
      <div><dt>Pedido</dt><dd>{statuses[order.status]}</dd></div>
      {!!order.preparation && order.preparation!=="pending" && <div><dt>Preparación</dt><dd>{preparation[order.preparation]}</dd></div>}
      {!!order.delivery_state && order.delivery_state!=="pending" && <div><dt>Entrega</dt><dd>{delivery[order.delivery_state]}</dd></div>}
    </dl>
    {last && <><small>Última actualización · {date.format(new Date(last.created_at))} (Perú)</small>
      <ol className="order-timeline" aria-label="Historial de cambios">
        {events.map((event,index)=>{
          const label=milestone(event,events[index-1])
          return label?<li key={index} aria-current={event===last?"step":undefined}>
            <time dateTime={event.created_at}>{date.format(new Date(event.created_at))}</time>
            <strong>{label}</strong>
          </li>:null
        })}
      </ol></>}
  </section>
}

function Payment({order, token, offline, submitted}:{order:Order;token?:string;offline:boolean;submitted:()=>void}) {
  const [sending,wait]=useState(false)
  const [error,warn]=useState("")
  const [preview,setPreview]=useState("")
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview)},[preview])
  const s=order.details, yape=order.method==="yape"
  const retry=order.payment!=="pending"
  const referenceHelp=yape?"Los 3 dígitos de la confirmación del pago. Nunca ingreses tu PIN, contraseña ni código de autorización.":"Solo la referencia del pago realizado."
  return <section className="order-block order-payment">
    <h2>{yape?"Pago con Yape":s.bank_name}</h2>
    {order.payment==="correction"?<p>Tu reserva sigue activa mientras corriges el comprobante.</p>:<p>Reserva hasta el {date.format(new Date(order.expires_at))} (hora de Perú).</p>}
    {retry && <p className="order-alert">{order.reason} Si ya pagaste, no vuelvas a pagar. Revisa tu operación o consulta al equipo.</p>}
    <div className="order-destination">
      {yape&&s.qr&&<Image src={s.qr} alt="Código QR para pagar con Yape" width={215} height={215} unoptimized/>}
      <div>
        <h3>{yape?"Verifica el destinatario en Yape":"Datos de la cuenta"}</h3>
        <p>{yape?s.holder:s.bank_holder}</p>
        {yape?(s.number&&<div className="order-value"><strong>{s.number}</strong><Copy value={s.number} what="número de Yape"/></div>):<p>{s.account} {s.cci}</p>}
        <div className="order-value"><strong>{money(order.total)}</strong><Copy value={(order.total/100).toFixed(2)} what="importe en soles"/></div>
      </div>
    </div>
    {yape&&<p>{s.qr&&s.number?"Escanea el QR o usa el número en tu aplicación. ":""}Comprueba el titular y el importe antes de confirmar.</p>}
    <form onSubmit={async e=>{
      e.preventDefault()
      if(sending||offline)return
      const f=new FormData(e.currentTarget)
      f.set("code",order.code)
      if(token)f.set("token",token)
      wait(true);warn("")
      try { await api("proof",f); submitted() }
      catch { warn("No pudimos verificar el envío. Actualiza el pedido antes de volver a intentarlo y revisa el archivo y la referencia.") }
      finally { wait(false) }
    }}>
      <h3>Envía tu comprobante</h3>
      <label>Captura del pago
        <input required disabled={sending} type="file" name="file" aria-describedby="file-info" accept="image/jpeg,image/png,image/webp" onChange={e=>{
          const file=e.currentTarget.files?.[0]
          const invalid=file&&!["image/jpeg","image/png","image/webp"].includes(file.type)?"Elige una imagen JPG, PNG o WebP.":file&&file.size>4*1024*1024?"El archivo supera los 4 MB. Elige una imagen más pequeña.":""
          setPreview(file&&!invalid?URL.createObjectURL(file):"")
          e.currentTarget.setCustomValidity(invalid)
          warn(invalid)
        }}/>
      </label>
      {preview&&<figure className="proof-preview">
        <Image unoptimized src={preview} width={320} height={400} alt="Vista previa de tu captura"
          onError={()=>{setPreview("");warn("No pudimos mostrar la vista previa. Revisa la imagen antes de enviarla.")}}/>
        <figcaption>Vista previa en este dispositivo. Aún no se ha enviado.</figcaption>
      </figure>}
      <small id="file-info">JPG, PNG o WebP de hasta 4 MB. Evita incluir tu saldo u otros movimientos.</small>
      <label>{yape?"Código de seguridad de la operación":"Número de operación o referencia"}
        <input required name="reference" aria-describedby="reference-info" inputMode={yape?"numeric":"text"} autoComplete="off" pattern={yape?"[0-9]{3}":undefined} maxLength={yape?3:60}/>
      </label>
      <small id="reference-info">{referenceHelp}</small>
      {error&&<p role="alert" className="order-alert">{error}</p>}
      <button disabled={sending||offline} className="cta"><Upload size={18} aria-hidden/>{sending?"Enviando…":retry?"Reenviar comprobante":"Enviar comprobante"}</button>
      <small><LockKeyhole size={16} aria-hidden/> El equipo revisará el abono antes de confirmar el pago.</small>
    </form>
  </section>
}

function Review({credentials}:{credentials:{code:string;token?:string}}){
  const [reviewed,done]=useState(false), [busy,wait]=useState(false), [error,warn]=useState("")
  if(reviewed)return <p role="status">Gracias por tu opinión. La revisaremos antes de publicarla.</p>
  return <form className="order-block" onSubmit={async e=>{
    e.preventDefault(); wait(true); warn("")
    try { await api("review",{...credentials,...Object.fromEntries(new FormData(e.currentTarget))});done(true) }
    catch { warn("No se pudo guardar. Solo aceptamos una reseña por pedido.") }
    finally { wait(false) }
  }}>
    <h2>¿Cómo fue tu experiencia?</h2>
    <label>Calificación de 1 a 5<input name="rating" type="number" required min="1" max="5"/></label>
    <label>Comentario público, sin datos personales<textarea name="comment" required maxLength={800}/></label>
    <button className="cta" disabled={busy}>Enviar opinión</button>
    {error&&<p role="alert">{error}</p>}
  </form>
}

export default function Ticket({initial,credentials}:{initial:Order;credentials:{code:string;token?:string}}){
  const {code,token}=credentials
  const [o,set]=useState(initial), [offline,connection]=useState(false)
  const [syncing,sync]=useState(false)
  const heading=useRef<HTMLHeadingElement>(null)
  const seq=useRef(0)
  const refresh=useCallback(async(manual=false)=>{
    const id=++seq.current
    if(manual)sync(true)
    try{
      const next=await api<Order>("track",{code,token})
      if(id===seq.current){set(next);connection(false)}
    }catch{if(id===seq.current)connection(true)}
    finally{if(id===seq.current)sync(false)}
  },[code,token])
  useEffect(()=>{
    heading.current?.focus()
    const id=setInterval(()=>{if(!document.hidden)void refresh()},10000)
    return ()=>clearInterval(id)
  },[refresh])
  const s=o.details,cancel=o.status==="cancelled"
  const needsProof=!cancel&&["pending","correction","rejected"].includes(o.payment)
  const Icon=cancel||["correction","rejected"].includes(o.payment)?CircleAlert:o.payment==="confirmed"?CircleCheck:Clock3
  return <section className="sheet order-area">
    <div className="eyebrow"><PackageCheck size={18} aria-hidden/> Pedido {code}</div>
    <div role="status" aria-atomic="true">
      <h1 ref={heading} tabIndex={-1}>{cancel?"Pedido cancelado":titles[o.payment]}</h1>
      <div className="order-overview">
        <strong>{money(o.total)}</strong>
        <span data-state={o.payment}><Icon size={18} aria-hidden/> {labels[o.payment]}</span>
        {!cancel && <span>{statuses[o.status]}</span>}
      </div>
      {!cancel&&o.payment==="review"&&<p><Check size={18} aria-hidden/> Comprobante recibido. El equipo está comprobando el abono en la cuenta. {s.verification}</p>}
      {cancel&&<p>No envíes dinero. Si necesitas ayuda, contacta al equipo.</p>}
      {["refund_pending","refunded"].includes(o.payment)&&o.reason&&<p>{o.reason}</p>}
    </div>
    {offline&&<p role="alert" className="order-alert">No pudimos actualizar tu pedido. Mostramos el último estado conocido.</p>}
    <button className="back order-refresh" disabled={syncing} onClick={()=>refresh(true)}><RefreshCw size={16} aria-hidden/>{syncing?"Actualizando…":"Actualizar pedido"}</button>
    <div className="order-grid">
      <div>
        {needsProof&&<Payment key={o.code} order={o} token={token} offline={offline} submitted={()=>{
          set(current=>({...current,payment:"review"}))
          requestAnimationFrame(()=>heading.current?.focus())
          void refresh()
        }}/>}
        <Tracking order={o}/>
        {o.status==="completed"&&o.payment==="confirmed"&&<Review credentials={credentials}/>}
      </div>
      <aside className="session-summary">
        <h2>Tu compra</h2>
        <p>{date.format(new Date(o.created_at))} · {o.method==="yape"?"Yape":s.bank_name}</p>
        <Summary lines={o.lines} total={o.total} fee={o.fee}/>
        {o.eta&&<p>{o.eta}</p>}
        <details className="private"><summary>Datos de este pedido</summary>
          <p>{o.name} · {o.phone}</p>{o.address&&<p>{o.address}</p>}{o.notes&&<p>{o.notes}</p>}
        </details>
        {token&&<details className="private"><summary>Guarda tu clave privada de consulta</summary>
          <p>Guárdala para consultar tu pedido en otro dispositivo. No la compartas con nadie.</p>
          <code>{token}</code><Copy value={token} what="clave privada"/>
        </details>}
        <button className="back" onClick={()=>window.print()}><Printer size={17} aria-hidden/>Imprimir o guardar PDF</button>
        <small>Este resumen no es una boleta electrónica.</small>
        {s.whatsapp&&<a className="back" href={wa(s.whatsapp,"Hola, Entre Recuerdos. Necesito ayuda con mi pedido.")}><MessageCircle size={17} aria-hidden/>Contactar por WhatsApp</a>}
      </aside>
    </div>
  </section>
}
