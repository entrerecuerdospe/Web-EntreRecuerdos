import { useState } from 'react'
import { Dashboard, Order, Run, money, stamp, payments, states, request, showError } from './model'
import { Audit } from './service'

type Props = { db: Dashboard; run: Run }
function Receipt({ proof, db }: { proof: Dashboard['proofs'][number]; db: Dashboard }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const matches = db.proofs.filter(p => p.hash === proof.hash && p.id !== proof.id)
  return <div className="entry">
    <p>{stamp(proof.created_at)} · Referencia declarada <strong>{proof.reference}</strong></p>
    {matches.length > 0 && <strong>Posible duplicado en {matches.map(p => p.code).join(', ')}</strong>}
    <button onClick={async () => {
      try { const result = await request<{ url: string }>('signed', { path: proof.path }); setUrl(result.url); setError('') }
      catch (e) { setError(showError(e)) }
    }}>{url ? 'Renovar enlace' : 'Consultar comprobante'}</button>
    {url && <a href={url} target="_blank" rel="noreferrer">Abrir imagen privada</a>}
    <p role="alert">{error}</p>
  </div>
}
function permitted(o: Order, next: string) {
  if (o.status === next) return true
  if (o.status === 'cancelled' || o.status === 'completed') return false
  if (next === 'cancelled') return o.payment !== 'confirmed'
  if (next === 'waiting') return o.status === 'received'
  if (o.payment !== 'confirmed') return false
  return (next === 'preparing' && ['received', 'waiting'].includes(o.status)) ||
    (next === 'ready' && o.status === 'preparing') ||
    (next === 'completed' && o.status === 'ready')
}
function Detail({ db, run, o }: { o: Order } & Props) {
  const update = (data: object) => run('update', { code: o.code, ...data })
  const proofs = db.proofs.filter(p => p.code === o.code)
  return <>
    <p>WhatsApp {o.phone} · {o.address || 'Sin dirección'} · {o.notes}</p>
    {o.lines.map(l => <p key={l.id}>{l.qty} × {l.name} · {money(l.price)} por unidad · Descuento unitario {money(l.discount || 0)}</p>)}
    <p>Descuento {money(o.discount)} · Cargo {money(o.fee)} · Elaboración {o.eta || 'Sin plazo indicado'}</p>
    <h3>{o.method === 'bank' ? 'Transferencia' : 'Yape'} · {money(o.total)}</h3>
    {proofs.map(proof => <Receipt key={proof.id} {...{ proof, db }} />)}
    {o.reason && <p>Motivo comunicado · {o.reason}</p>}
    {o.payment === 'review' && o.status !== 'cancelled' && <>
      <p>Comprueba el abono en la cuenta receptora. La referencia y la imagen por sí solas no acreditan el pago.</p>
      <div className="row">
        <button className="primary" onClick={() => { if (confirm('¿Verificaste el ingreso de ' + money(o.total) + ' para ' + o.code + ' en la cuenta receptora?')) void update({ payment: 'confirmed' }) }}>Confirmar abono</button>
        <button onClick={() => {
          const reason = prompt('Motivo del rechazo que recibirá el cliente')?.trim()
          if (reason && confirm('¿Rechazar el pago de ' + o.code + '?')) void update({ payment: 'rejected', reason })
        }}>Rechazar</button></div>
    </>}
    <form onSubmit={e => {
      e.preventDefault()
      const data = Object.fromEntries(new FormData(e.currentTarget))
      if (data.status === o.status) delete data.status
      if (!data.status || confirm('¿Cambiar el estado de ' + o.code + ' a ' + states[data.status as keyof typeof states] + '?')) void update(data)
    }}>
      <div className="gridform">
        <label>Estado del pedido<select key={o.status} name="status" defaultValue={o.status}>
          {Object.entries(states).map(([s, v]) => <option key={s} value={s} disabled={!permitted(o, s)}>{v}</option>)}</select></label>
        <label>WhatsApp<input required name="phone" defaultValue={o.phone} /></label>
        <label>Dirección<input name="address" defaultValue={o.address || ''} /></label>
        <label>Observaciones internas<textarea name="internal" defaultValue={o.internal || ''} /></label></div>
      <div className="row"><button className="primary">Guardar pedido</button>
        <button type="button" onClick={() => update({ archived: !o.archived })}>{o.archived ? 'Recuperar' : 'Archivar'}</button></div>
    </form>
    <details><summary>Historial</summary><Audit db={db} code={o.code} /></details>
  </>
}
function Stats({ orders }: { orders: Order[] }) {
  const paid = orders.filter(o => o.payment === 'confirmed')
  const sold = new Map<string, number>()
  for (const o of paid) for (const l of o.lines) {
    const name = (l.kind === 'box' ? 'Caja · ' : 'Producto · ') + l.name
    sold.set(name, (sold.get(name) || 0) + l.qty)
  }
  return <div className="stats">
    <h2>{money(paid.reduce((sum, o) => sum + o.total, 0))} en cobros confirmados</h2>
    <div className="gridform">
      {Object.entries(payments).map(([p, v]) => <p key={p}>Pago · {v} <strong>{orders.filter(o => o.payment === p).length}</strong></p>)}
      {Object.entries(states).map(([s, v]) => <p key={s}>Pedido · {v} <strong>{orders.filter(o => o.status === s).length}</strong></p>)}
    </div>
    {!!paid.length && <details><summary>Artículos vendidos por cantidad</summary>{[...sold].sort((a, b) => b[1] - a[1]).map(([k, n]) => <p key={k}>{k} · {n}</p>)}</details>}
  </div>
}
export function Orders({ db, run, tab }: Props & { tab: string }) {
  const [query, setQuery] = useState('')
  const [payment, setPayment] = useState(tab === 'Pagos' ? 'review' : '')
  const [state, setState] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [archive, setArchive] = useState(tab === 'Ventas' || tab === 'Resumen' ? 'all' : 'active')
  const [limit, setLimit] = useState(20)
  const orders = db.orders.filter(o => {
    const date = new Date(o.created_at).toLocaleDateString('sv-SE', { timeZone: 'America/Lima' })
    return (archive === 'all' || o.archived === (archive === 'old')) && (!payment || payment === o.payment) && (!state || state === o.status) && (!start || date >= start) && (!end || date <= end) && [o.code, o.phone, o.name].join(' ').toLowerCase().includes(query.toLowerCase())
  })
  return <>
    <div className="gridform">
      <label>Ticket, nombre o WhatsApp<input type="search" onChange={e => setQuery(e.target.value)} /></label>
      <label>Pago<select value={payment} onChange={e => setPayment(e.target.value)}><option value="">Todos</option>{Object.entries(payments).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>Pedido<select onChange={e => setState(e.target.value)}><option value="">Todos</option>{Object.entries(states).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>Creado desde<input type="date" onChange={e => setStart(e.target.value)} /></label>
      <label>Hasta<input type="date" onChange={e => setEnd(e.target.value)} /></label>
      <label>Archivo<select value={archive} onChange={e => setArchive(e.target.value)}><option value="all">Todos</option><option value="active">Activos</option><option value="old">Archivados</option></select></label></div>
    {['Ventas', 'Resumen'].includes(tab) && <Stats orders={orders} />}
    <h2>{orders.length} {orders.length === 1 ? 'pedido' : 'pedidos'}</h2>
    {orders.slice(0, limit).map(o => <details className="entry" key={o.code}>
      <summary><strong>{o.code} · {o.name}</strong> · {stamp(o.created_at)} · {money(o.total)} · {payments[o.payment]} · {states[o.status]}</summary>
      <Detail {...{ db, run, o }} /></details>)}
    {orders.length > limit && <button onClick={() => setLimit(limit + 20)}>Ver más pedidos</button>}
  </>
}
