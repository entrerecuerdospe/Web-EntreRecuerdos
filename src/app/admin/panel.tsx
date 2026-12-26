'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft, BadgePercent, Boxes, ChartNoAxesCombined, ChevronDown, ClipboardList, Gift, History,
  KeyRound, LayoutDashboard, LogOut, MessageSquare, Package, ReceiptText, RefreshCw, Settings2,
  ShieldCheck, Star, Ticket, UsersRound, type LucideIcon,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { ApiError, Dashboard, request, Run, showError } from './model'
import { Orders } from './orders'
import { Catalog, Settings } from './catalog'
import { Support, Audit, Reviews } from './service'

import { Access, Customers } from './access'

const tabs = ['Resumen', 'Ventas', 'Tickets', 'Pedidos', 'Pagos', 'Cajas', 'Productos', 'Inventario', 'Descuentos', 'Reseñas', 'Soporte', 'Configuración', 'Auditoría', 'Accesos', 'Clientes']
function sections(role: Dashboard['role']) {
  switch(role){
    case 'owner': return tabs
    case 'catalog': return tabs.slice(5,9)
    case 'orders': return ['Pedidos']
    case 'payments': return ['Pagos']
    case 'support': return ['Soporte']
    default: return []
  }
}
const icons:Record<string,LucideIcon> = {
  Resumen: LayoutDashboard, Ventas: ChartNoAxesCombined, Tickets: Ticket, Pedidos: ClipboardList,
  Pagos: ReceiptText, Cajas: Gift, Productos: Package, Inventario: Boxes, Descuentos: BadgePercent,
  Reseñas: Star, Soporte: MessageSquare, Configuración: Settings2, Auditoría: History, Accesos: KeyRound, Clientes: UsersRound,
}
const roleLabel = { owner:'Propietario', catalog:'Catálogo', orders:'Pedidos', payments:'Pagos', support:'Atención' }
const logo = <Link className="admin-brand" href="/" aria-label="Entre Recuerdos · Ir a la tienda"><Image unoptimized src="/brand/logo-entre-recuerdos.webp" width={52} height={52} alt="" />Entre Recuerdos</Link>
export default function Panel() {
  const [db, setDb] = useState<Dashboard>()
  const [tab, setTab] = useState(tabs[0])
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [mode, setMode] = useState('loading')
  const [factor, setFactor] = useState<{ id: string; qr?: string }>()
  const [menu, setMenu] = useState(false)
  const title = useRef<HTMLHeadingElement>(null)
  const token = useRef('')
  const seq = useRef(0)
  const refresh = useCallback(async () => {
    const n = ++seq.current
    try {
      const data = await request<Dashboard>('dashboard')
      if (n === seq.current) { setDb(data); setTab(current => sections(data.role).includes(current) ? current : sections(data.role)[0]); setMode('ready') }
    } catch (e) {
      if (n !== seq.current) return
      if (e instanceof ApiError && [401, 403].includes(e.status)) { setDb(undefined); setMode('login'); setTab(tabs[0]) }
      else { setMode('service'); setNotice(showError(e)) }
    }
  }, [])
  useEffect(() => {
    const hash = new URLSearchParams(location.hash.slice(1))
    token.current = hash.get('access_token') || token.current
    if (location.hash) history.replaceState(null, '', location.pathname)
    if (token.current) queueMicrotask(() => setMode('reset'))
    else void refresh()
  }, [refresh])
  useEffect(() => {
    if (!db || busy) return
    const timer = setInterval(() => { if (!document.hidden) void refresh() }, tab === 'Soporte' ? 5500 : 30000)
    return () => clearInterval(timer)
  }, [db, busy, refresh, tab])
  const run: Run = async (action, data = {}, success) => {
    if (busy) return
    ++seq.current
    setBusy(true); setNotice('')
    try {
      const sensitive = action === 'role' || (action === 'save' && 'table' in data && data.table === 'settings')
      if (sensitive) {
        const totp = window.prompt('Confirma con un código nuevo de seis dígitos de tu aplicación de autenticación.')
        if (!totp) return
        data = { ...data, totp }
      }
      const result = await request<{ factor?: { id: string; qr?: string } }>(action, data)
      if (action === 'login' && result.factor) {
        setFactor(result.factor)
        setMode('mfa')
        return
      }
      setFactor(undefined)
      if (action === 'recover' || action === 'reset') {
        token.current = ''
        setNotice(action === 'recover' ? 'Si la cuenta existe, revisa tu correo.' : 'Contraseña actualizada. Inicia sesión.')
        setMode('login')
      } else if (action === 'logout') { setDb(undefined); setTab(tabs[0]); setMode('login') }
      else {
        if (!['login', 'mfa', 'seen'].includes(action)) setNotice('Cambios guardados.')
        await refresh()
      }
      success?.()
    } catch (e) {
      if (db && e instanceof ApiError && e.status === 401) {
        setDb(undefined)
        setFactor(undefined)
        setMenu(false)
        setTab(tabs[0])
        setMode('login')
        setNotice('Tu sesión expiró. Inicia sesión de nuevo.')
      } else setNotice(showError(e))
    }
    finally { setBusy(false) }
  }
  function navigate(section:string) {
    setMenu(false)
    setTab(section)
    setNotice('')
    requestAnimationFrame(()=>{ title.current?.focus({preventScroll:true}); window.scrollTo(0,0) })
  }
  const status = <p role="status" className="notice">{busy ? 'Procesando…' : notice}</p>
  if (!db && mode === 'service') return <section className="login">{logo}
    <div className="login-form">
      <p className="admin-kicker"><ShieldCheck aria-hidden size={17}/>Acceso del equipo</p>
      <h1>Servicio administrativo no disponible</h1>
      <p role="alert">{notice || 'No se pudo consultar el servicio. Puedes volver a intentar sin repetir el inicio de sesión.'}</p>
      <button className="primary" disabled={busy} onClick={() => { setMode('loading'); setNotice(''); void refresh() }}>Volver a intentar</button>
      <button type="button" disabled={busy} onClick={() => void run('logout')}>Cerrar sesión</button>
    </div>
    <Link className="admin-return" href="/"><ArrowLeft aria-hidden size={17}/>Volver a la tienda</Link>
  </section>
  if (!db) return <section className="login">{logo}
    <div className="login-form">
    <p className="admin-kicker"><ShieldCheck aria-hidden size={17}/>Acceso del equipo</p>
    <h1>{mode === 'mfa' ? 'Verifica tu acceso' : mode === 'recover' ? 'Recuperar acceso' : mode === 'reset' ? 'Nueva contraseña' : 'Administración'}</h1>
    {mode === 'loading' ? <p role="status">Verificando acceso…</p> : <form key={mode} onSubmit={e => {
      e.preventDefault()
      const data = Object.fromEntries(new FormData(e.currentTarget))
      void run(mode, mode === 'reset' ? { ...data, access_token: token.current } : mode === 'mfa' ? { ...data, factor: factor?.id } : data)
    }}>
      {['login', 'recover'].includes(mode) && <label>Correo electrónico<input name="email" type="email" autoComplete="username" required /></label>}
      {['login', 'reset'].includes(mode) && <label>Contraseña<input type="password" name="password" minLength={mode === 'reset' ? 12 : undefined} autoComplete={mode === 'reset' ? 'new-password' : 'current-password'} required /></label>}
      {mode === 'mfa' && factor?.qr && <><p>Escanea este QR privado con tu aplicación de autenticación. No lo compartas.</p>
        <Image unoptimized alt="Configura el segundo factor" src={factor.qr} width={220} height={220} /></>}
      {['mfa', 'reset'].includes(mode) && <label>Código de la aplicación de autenticación{mode === 'reset' && ' (si ya la configuraste)'}
        <input autoFocus={mode === 'mfa'} name="totp" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required={mode === 'mfa'} /></label>}
      <button className="primary" disabled={busy}>{mode === 'login' ? 'Iniciar sesión' : mode === 'reset' ? 'Guardar contraseña' : mode === 'mfa' ? 'Verificar acceso' : 'Enviar enlace'}</button>
      <button type="button" disabled={busy} onClick={() => { if (mode === 'mfa') void run('logout'); else setMode(mode === 'login' ? 'recover' : 'login'); setNotice('') }}>{mode === 'login' ? 'Olvidé mi contraseña' : 'Volver al inicio de sesión'}</button>
    </form>}{status}</div><Link className="admin-return" href="/"><ArrowLeft aria-hidden size={17}/>Volver a la tienda</Link></section>
  const unread = db.messages.filter(m => !m.staff && !m.seen).length
  return <div className="desk">
    <aside>
      {logo}
      <button className="admin-menu" aria-controls="admin-navigation" aria-expanded={menu} onClick={()=>setMenu(v=>!v)}>Secciones <ChevronDown aria-hidden size={18}/></button>
      <nav id="admin-navigation" aria-label="Administración" className={menu?'expanded':''}>
        {sections(db.role).map(t => {
          const Icon=icons[t]
          return <button key={t} disabled={busy} aria-current={t===tab?'page':undefined} onClick={()=>navigate(t)}>
            <Icon aria-hidden size={18}/>{t}
            {t==='Soporte' && unread>0 && <span className="admin-badge">{unread} sin leer</span>}
          </button>
        })}
      </nav>
    </aside>
    <section className="work">
      <div className="admin-tools">
        <div>
          <p className="admin-kicker">Administración · {roleLabel[db.role]}</p>
          <h1 ref={title} tabIndex={-1}>{tab}</h1>
        </div>
        <button onClick={() => { setNotice(''); void refresh() }} disabled={busy}><RefreshCw aria-hidden size={16}/>Actualizar</button>
        <button onClick={() => run('logout')} disabled={busy}><LogOut aria-hidden size={16}/>Cerrar sesión</button>
      </div>
      {status}
      <fieldset disabled={busy} key={tab}>
        {tab === 'Accesos' ? <Access {...{db,run}}/> : tab === 'Clientes' ? <Customers db={db}/> : tabs.indexOf(tab) < 5 ? <Orders {...{ db, tab, run }} /> : tabs.indexOf(tab) < 9 ? <Catalog {...{ db, tab, run }} /> : tab === 'Configuración' ? <Settings {...{ db, run }} /> : tab === 'Auditoría' ? <Audit db={db} /> : tab === 'Soporte' ? <Support {...{ db, run }} /> : <Reviews {...{ db, run }} />}
      </fieldset></section></div>
}
