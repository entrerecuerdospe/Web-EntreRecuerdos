"use client"
import {useEffect,useState,useCallback} from "react"
import Image from "next/image"
import {api,wa,money,type Order} from "./shop"
import {Summary} from "./shell"
import {Gift} from "./gift"
const labels={pending:"Pendiente de pago",review:"En revisión",confirmed:"Pago confirmado",rejected:"Pago rechazado"}
const statuses={received:"Pedido recibido",waiting:"En espera",preparing:"En armado",ready:"Listo para entregar",completed:"Pedido completado",cancelled:"Pedido cancelado"}
function Copy({value}:{value:string}){
 const [label,set]=useState("Copiar")
 return <button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(value);set("Copiado")}catch{set("Selecciona y copia el dato")}}}>{label}</button>
}
export default function Ticket({initial,credentials}:{initial:Order;credentials:{code:string;token?:string}}){
 const {code,token}=credentials
 const [o,set]=useState(initial),[busy,wait]=useState(false),[error,warn]=useState(""),[offline,connection]=useState(false),[reviewed,done]=useState(false)
 const refresh=useCallback(async()=>{
 try{set(await api<Order>("track",{code,token}));connection(false)}catch{connection(true)}
 },[code,token])
 useEffect(()=>{const id=setInterval(()=>{if(!document.hidden)refresh()},10000);return ()=>clearInterval(id)},[refresh])
 const s=o.details,yape=o.method==="yape",status=labels[o.payment],cancel=o.status==="cancelled"
 return <section className="sheet">
 <h1>{cancel?"Pedido cancelado":({pending:"Tu ticket está listo",review:"Estamos verificando tu pago.",confirmed:"¡Pago confirmado!",rejected:"No pudimos confirmar tu pago."})[o.payment]}</h1>
 <strong>{code} · {money(o.total)} · {status}</strong>
 {offline&&<p role="alert">Sin conexión. Mostramos el último estado conocido.</p>}
 {cancel?<p>Tu reserva venció o se canceló. No envíes dinero. Si ya pagaste, contacta al equipo.</p>:<>
 {o.payment==="review"&&<div className="waiting"><Gift/><p>Nuestro equipo está revisando tu comprobante. Te avisaremos cuando tu pedido esté confirmado.</p><p>{s.verification}</p></div>}
 {o.payment==="confirmed"&&<div className="success"><Gift/>{["received","waiting"].includes(o.status)&&<p>Tu pedido está confirmado. Pronto comenzaremos a preparar tus detalles.</p>}</div>}
 {o.payment==="rejected"&&<p>{o.reason}</p>}
 {(o.payment==="pending"||o.payment==="rejected")&&<form onSubmit={async e=>{
 e.preventDefault();wait(true);warn("")
 const f=new FormData(e.currentTarget);f.set("code",code);if(token)f.set("token",token)
 try{await api("proof",f);await refresh()}catch{warn("No pudimos validar el envío. Revisa la reserva, el archivo y la referencia.")}finally{wait(false)}
 }}>
 <h2>{yape?"Yape":s.bank_name}</h2>
 <p>Reserva hasta {new Date(o.expires_at).toLocaleString("es-PE")}</p>
 {yape?<><Image src={s.qr} alt="QR para pagar con Yape" width={215} height={215} unoptimized/><p>{s.holder} · {s.number} <Copy value={s.number}/></p></>:<><p>{s.bank_holder} · {s.account}</p>{s.cci&&<p>CCI {s.cci}</p>}</>}
 <p>{money(o.total)} <Copy value={(o.total/100).toFixed(2)}/></p>
 <label>Comprobante del pago realizado (JPG, PNG o WebP, hasta 4 MB)<input required type="file" name="file" accept="image/jpeg,image/png,image/webp"/></label>
 <label>{yape?"Ingresa el código de 3 dígitos que aparece en tu comprobante de Yape.":"Número de operación o referencia"}
 <input required name="reference" inputMode={yape?"numeric":"text"} autoComplete="off" pattern={yape?"[0-9]{3}":undefined} maxLength={yape?3:60}/></label>
 <p>Nunca ingreses tu PIN, contraseña o código de autorización.</p>
 <button disabled={busy||offline} className="cta">{o.payment==="pending"?"Enviar comprobante":"Reenviar comprobante"}</button></form>}
 </>}
 <button className="back" onClick={refresh}>Consultar pedido</button>
 {s.whatsapp&&<a href={wa(s.whatsapp,"Hola, Entre Recuerdos. He generado mi pedido "+code+" por "+money(o.total)+". Estado de pago actual: "+status+". Quisiera continuar con la confirmación.")}>Contactar por WhatsApp</a>}
 <h2>Seguimiento</h2>
 <ol className="timeline">{Object.entries(statuses).filter(([k])=>cancel?k==="cancelled":k!=="cancelled").map(([k,v])=><li key={k} aria-current={k===o.status?"step":undefined}>{v}</li>)}</ol>
 <h2>Ticket {o.code}</h2><p>{new Date(o.created_at).toLocaleString("es-PE")} · {yape?"Yape":s.bank_name}</p>
 <p>{o.name} · {o.phone}</p><p>{o.address}</p><p>{o.notes}</p><p>{o.eta}</p>
 <Summary lines={o.lines} total={o.total} fee={o.fee}/>
 {token&&<details className="private"><summary>Guarda tu clave privada de consulta</summary>Solo tú debes conocerla. Guárdala ahora para consultar tu pedido en otro dispositivo.<p>{token}</p><Copy value={token}/></details>}
 <button className="cta" onClick={()=>window.print()}>Imprimir o guardar PDF</button>
 {o.status==="completed"&&(reviewed?<p>Gracias por tu opinión. La revisaremos antes de publicarla.</p>:<form onSubmit={async e=>{
 e.preventDefault();wait(true);warn("");try{await api("review",{...credentials,...Object.fromEntries(new FormData(e.currentTarget))});done(true)}catch{warn("No se pudo guardar. Solo aceptamos una reseña por pedido.")}finally{wait(false)}
 }}><label>Calificación de 1 a 5<input name="rating" type="number" required min="1" max="5"/></label><label>Comentario público, sin datos personales<textarea name="comment" required maxLength={800}/></label><button className="cta" disabled={busy}>Enviar opinión</button></form>)}
 {error&&<p role="alert">{error}</p>}
 </section>
}