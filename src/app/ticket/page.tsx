"use client"

import {useEffect, useRef, useState} from "react"
import {ArrowLeft, ArrowRight, ChevronRight, History, LockKeyhole, LogOut, Smartphone} from "lucide-react"
import Ticket, {labels, statuses} from "../receipt"
import {Shell} from "../shell"
import {cartKey} from "../cart"
import {api, money, useCatalog, type Order} from "../shop"

type PastOrder = Pick<Order, "code" | "created_at" | "status" | "payment" | "total">

export default function Track() {
  const {data} = useCatalog()
  const [order, show] = useState<Order>()
  const [error, warn] = useState("")
  const [busy, wait] = useState<"lookup" | "history" | "forget">()
  const [history, list] = useState<PastOrder[]>()
  const errorRef = useRef<HTMLParagraphElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => { if (error) errorRef.current?.focus() }, [error])

  async function lookup(code: string, token?: string) {
    wait("lookup")
    warn("")
    try {
      show({...await api<Order>("track", {code, token}), token})
      list(undefined)
    } catch {
      warn("No pudimos abrir este pedido. Revisa el código y, si cambiaste de navegador, la clave privada. Si necesitas ayuda, escríbenos sin compartir tu clave.")
    } finally { wait(undefined) }
  }

  async function previous() {
    wait("history")
    warn("")
    try { list(await api<PastOrder[]>("history")) }
    catch { warn("No pudimos consultar tus pedidos. Inténtalo de nuevo.") }
    finally { wait(undefined) }
  }

  async function forget() {
    if (!confirm("Guarda las claves de tus pedidos antes de continuar. Este navegador perderá acceso al historial y al chat. También se vaciará el carrito de esta pestaña.")) return
    wait("forget")
    warn("")
    try {
      await api("forget")
      try { sessionStorage.removeItem(cartKey) } catch { /* Almacenamiento local desactivado. */ }
      location.reload()
    } catch {
      warn("No pudimos cerrar esta sesión. Inténtalo de nuevo.")
      wait(undefined)
    }
  }

  return <Shell data={data} code={order?.code}>
    {order ? <>
      <Ticket initial={order} credentials={{code:order.code,token:order.token}}/>
      <div className="order-back"><button className="back" onClick={()=>{
        show(undefined)
        requestAnimationFrame(()=>heading.current?.focus())
      }}><ArrowLeft size={18} aria-hidden/> Consultar otro pedido</button></div>
    </> : <section className="sheet order-area">
      <div className="eyebrow"><LockKeyhole size={16} aria-hidden/> Acceso privado</div>
      <h1 tabIndex={-1} ref={heading}>Mis pedidos</h1>
      {error && <p className="order-alert" role="alert" tabIndex={-1} ref={errorRef}>{error}</p>}
      <div className="order-grid">
        <form className="order-search" onSubmit={e=>{
          e.preventDefault()
          const f=new FormData(e.currentTarget)
          void lookup(String(f.get("code")).trim().toUpperCase(),String(f.get("token")).trim()||undefined)
        }}>
          <h2>Encuentra tu pedido</h2>
          <p>Consulta tu pago y sigue la preparación de tu regalo.</p>
          <label>Código del ticket
            <input required name="code" autoComplete="off" placeholder="ER-…" spellCheck={false} maxLength={24}/>
          </label>
          <label>Clave privada
            <input type="password" name="token" autoComplete="off" maxLength={180} aria-describedby="order-key-help"/>
          </label>
          <small id="order-key-help">Solo si compraste en otro navegador. Usa la clave de tu ticket, nunca un código de Yape.</small>
          <button disabled={!!busy} className="cta">{busy==="lookup"?"Consultando…":"Consultar pedido"} <ArrowRight size={18} aria-hidden/></button>
        </form>
        <aside className="session-summary">
          <History size={30} strokeWidth={1.5} aria-hidden/>
          <h2>Compras recientes</h2>
          <p>Si hiciste tu compra aquí, puedes abrir tu pedido sin volver a escribir el código.</p>
          <button className="back" disabled={!!busy} aria-expanded={!!history} aria-controls="order-history"
            onClick={()=>history?list(undefined):previous()}>
            {busy==="history"?"Buscando pedidos…":history?"Ocultar historial":"Ver pedidos de este navegador"}
          </button>
          <div id="order-history">
            <p role="status">{history?.length===0?"No encontramos pedidos en este navegador.":history && `Pedidos encontrados · ${history.length}`}</p>
            {history?.map(o=><button className="past-order" disabled={!!busy} key={o.code} onClick={()=>lookup(o.code)}>
              <span><strong>{o.code} · {money(o.total)}</strong>
                <time dateTime={o.created_at}>{new Date(o.created_at).toLocaleDateString("es-PE",{timeZone:"America/Lima"})}</time>
                {statuses[o.status]} · {labels[o.payment]}</span>
              <ChevronRight size={20} aria-hidden/>
            </button>)}
          </div>
          <div className="session-end">
            <small><Smartphone size={18} aria-hidden/> ¿Compartes este dispositivo?</small>
            <button className="back" disabled={!!busy} onClick={forget}><LogOut size={16} aria-hidden/> {busy==="forget"?"Cerrando…":"Cerrar sesión de compra"}</button>
          </div>
        </aside>
      </div>
    </section>}
  </Shell>
}
