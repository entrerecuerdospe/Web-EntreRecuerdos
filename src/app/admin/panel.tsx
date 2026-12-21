'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ApiError, Dashboard, request, Run, showError } from './model'
import { Orders } from './orders'
import { Catalog, Settings } from './catalog'
import { Support, Audit, Reviews } from './service'

const tabs = ['Resumen', 'Ventas', 'Tickets', 'Pedidos', 'Pagos', 'Cajas', 'Productos', 'Inventario', 'Descuentos', 'Reseñas', 'Soporte', 'Configuración', 'Auditoría']
const logo = <Link href="/"><Image src="/brand/logo-entre-recuerdos.webp" width={155} height={100} style={{ height: 'auto' }} alt="Entre Recuerdos · Ir a la tienda" /></Link>
export default function Panel() {
  const [db, setDb] = useState<Dashboard>()
  const [tab, setTab] = useState(tabs[0])
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [mode, setMode] = useState('loading')
  const token = useRef('')
  const seq = useRef(0)
  const refresh = useCallback(async () => {
    const n = ++seq.current
    try {
      const data = await request<Dashboard>('dashboard')
      if (n === seq.current) { setDb(data); setMode('login') }
    } catch (e) {
      if (n !== seq.current) return
      if (e instanceof ApiError && [401, 403].includes(e.status)) { setDb(undefined); setMode('login'); setTab(tabs[0]) }
      else { setMode('login'); setNotice(showError(e)) }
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
      await request(action, data)
      if (action === 'recover' || action === 'reset') {
        token.current = ''
        setNotice(action === 'recover' ? 'Si la cuenta existe, revisa tu correo.' : 'Contraseña actualizada. Inicia sesión.')
        setMode('login')
      } else if (action === 'logout') { setDb(undefined); setTab(tabs[0]); setMode('login') }
      else {
        if (action !== 'login' && action !== 'seen') setNotice('Cambios guardados.')
        await refresh()
      }
      success?.()
    } catch (e) { setNotice(showError(e)); if (e instanceof ApiError && e.status === 401) setDb(undefined) }
    finally { setBusy(false) }
  }
  const status = <p role="status" className="notice">{busy ? 'Procesando…' : notice}</p>
  if (!db) return <section className="login">{logo}
    <h1>{mode === 'recover' ? 'Recuperar acceso' : mode === 'reset' ? 'Nueva contraseña' : 'Administración'}</h1>
    {mode === 'loading' ? <p>Verificando acceso…</p> : <form key={mode} onSubmit={e => {
      e.preventDefault()
      const data = Object.fromEntries(new FormData(e.currentTarget))
      void run(mode, mode === 'reset' ? { ...data, access_token: token.current } : data)
    }}>
      {mode !== 'reset' && <label>Correo electrónico<input name="email" type="email" autoComplete="username" required /></label>}
      {mode !== 'recover' && <label>Contraseña<input type="password" name="password" minLength={mode === 'reset' ? 12 : undefined} autoComplete={mode === 'reset' ? 'new-password' : 'current-password'} required /></label>}
      <button className="primary" disabled={busy}>{mode === 'login' ? 'Iniciar sesión' : mode === 'reset' ? 'Guardar contraseña' : 'Enviar enlace'}</button>
      <button type="button" disabled={busy} onClick={() => { setMode(mode === 'login' ? 'recover' : 'login'); setNotice('') }}>{mode === 'login' ? 'Olvidé mi contraseña' : 'Volver al inicio de sesión'}</button>
    </form>}{status}<Link href="/">Volver a la tienda</Link></section>
  const unread = db.messages.filter(m => !m.staff && !m.seen).length
  return <div className="desk">
    <aside>{logo}<nav aria-label="Administración">{tabs.map(t => <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => { setTab(t); setNotice('') }}>{t}{t === 'Soporte' && unread > 0 ? ' (' + unread + ')' : ''}</button>)}</nav></aside>
    <section className="work">
      <div className="row"><h1>{tab}</h1><button onClick={() => { setNotice(''); void refresh() }} disabled={busy}>Actualizar</button><button onClick={() => run('logout')} disabled={busy}>Cerrar sesión</button></div>
      {status}
      <fieldset disabled={busy} key={tab}>
        {tabs.indexOf(tab) < 5 ? <Orders {...{ db, tab, run }} /> : tabs.indexOf(tab) < 9 ? <Catalog {...{ db, tab, run }} /> : tab === 'Configuración' ? <Settings {...{ db, run }} /> : tab === 'Auditoría' ? <Audit db={db} /> : tab === 'Soporte' ? <Support {...{ db, run }} /> : <Reviews {...{ db, run }} />}
      </fieldset></section></div>
}
