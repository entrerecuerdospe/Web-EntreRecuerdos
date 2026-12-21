import { useState } from 'react'
import { Dashboard, Run, stamp } from './model'
type Props = { db: Dashboard; run: Run }

export function Audit({ db, code }: { db: Dashboard; code?: string }) {
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(30)
  const rows = db.audit.filter(a => (!code || JSON.stringify(a.data).includes('"' + code + '"')) && JSON.stringify(a).toLowerCase().includes(query.toLowerCase()))
  return <>
    <label>Buscar movimiento, responsable o ticket<input type="search" onChange={e => setQuery(e.target.value)} /></label>
    {rows.slice(0, limit).map((a, i) => <details key={i} className="entry">
      <summary>{stamp(a.created_at)} · {a.action} · {a.actor || 'Sistema'}</summary>
      <pre>{JSON.stringify(a.data, null, 2)}</pre></details>)}
    {!rows.length && <p>Sin movimientos registrados para esta consulta.</p>}
    {rows.length > limit && <button onClick={() => setLimit(limit + 30)}>Ver más</button>}</>
}

export function Reviews({ db, run }: Props) {
  if (!db.reviews.length) return <p>Aquí podrás moderar las opiniones de los clientes cuando lleguen.</p>
  return db.reviews.map(r => <div className="entry" key={r.id}>
    <p>{r.rating} de 5 · {r.comment}</p>
    <button onClick={() => run('save', { table: 'reviews', data: { ...r, published: !r.published } })}>{r.published ? 'Ocultar' : 'Publicar'}</button></div>)
}

export function Support({ db, run }: Props) {
  const [guest, setGuest] = useState('')
  const threads = new Map<string, Dashboard['messages']>()
  const sorted = [...db.messages].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
  for (const m of sorted) {
    if (!threads.has(m.guest)) threads.set(m.guest, [])
    threads.get(m.guest)?.push(m)
  }
  if (!threads.size) return <p>Los mensajes enviados desde la tienda aparecerán aquí.</p>
  const messages = threads.get(guest) || []
  const closed = messages.at(-1)?.closed
  const unread = messages.some(m => !m.staff && !m.seen)
  return <>
    <label>Conversación<select value={guest} onChange={e => setGuest(e.target.value)}>
      <option value="">Elige una conversación</option>
      {[...threads].map(([id, rows]) => {
        const last = rows.at(-1)!
        const n = rows.filter(r => !r.staff && !r.seen).length
        return <option key={id} value={id}>{last.code || 'Consulta ' + id.slice(0, 6)} · {stamp(last.created_at)} · {last.closed ? 'Cerrada' : 'Abierta'}{n ? ' · ' + n + ' sin leer' : ''}</option>
      })}</select></label>
    {messages.length > 0 && <div key={guest}>
      <div className="row">
        {unread && <button onClick={() => run('seen', { guest })}>Marcar como leída</button>}
        <button onClick={() => run('close', { guest, closed: !closed })}>{closed ? 'Reabrir' : 'Cerrar conversación'}</button></div>
      <div role="log" aria-label="Historial">{messages.map(m => <div className="entry" key={m.id}><strong>{m.staff ? 'Equipo' : 'Cliente'}</strong> · {stamp(m.created_at)} {m.code}<p>{m.body}</p></div>)}</div>
      {!closed && <form onSubmit={e => {
        e.preventDefault()
        const form = e.currentTarget
        const body = String(new FormData(form).get('body')).trim()
        if (body) void run('reply', { guest, body }, () => form.reset())
      }}><label>Respuesta<textarea required name="body" maxLength={1500} /></label>
        <button className="primary">Enviar respuesta</button></form>}
    </div>}</>
}
