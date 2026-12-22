import { useEffect, useState } from 'react'
import Image from 'next/image'
import { Check, FileLock2, RotateCcw, ChevronDown } from 'lucide-react'
import { Dashboard, Order, Run, money, stamp, payments, states, request, showError } from './model'
import { Audit } from './service'

type Props = { db: Dashboard; run: Run }
function Receipt({ proof, db, latest, order }: { latest: boolean; order: Order; proof: Dashboard['proofs'][number]; db: Dashboard }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  useEffect(()=>{
    if (!url) return
    const timer=setTimeout(()=>setUrl(''),110_000)
    return ()=>clearTimeout(timer)
  },[url])
  const matches = db.proofs.filter(p => p.hash === proof.hash && p.id !== proof.id)
  return <section className="admin-proof">
    <div>
      <p className="admin-kicker"><FileLock2 aria-hidden size={17}/>{latest?'Último comprobante':'Comprobante anterior'}</p>
      <p>{stamp(proof.created_at)}</p>
      <p>Importe esperado <strong>{money(order.total)}</strong></p>
      <p>{order.method==='yape'?'Código de operación':'Referencia declarada'} <strong>{proof.reference}</strong></p>
      {matches.length>0 && <p className="admin-warning">Posible duplicado en {matches.map(p=>p.code).join(', ')}. Revisa ambos registros.</p>}
      <button disabled={loading} onClick={async () => {
        if (url) { setUrl(''); return }
        setLoading(true)
        try { const result = await request<{ url: string }>('signed', { id: proof.id }); setUrl(result.url); setError('') }
        catch (e) { setError(showError(e)) }
        finally { setLoading(false) }
      }}>{loading?'Consultando…':url?'Ocultar imagen':'Consultar comprobante'}</button>
      {url && <p>La vista se cierra en menos de dos minutos. <a href={url} target="_blank" rel="noreferrer">Ampliar en otra pestaña</a></p>}
      <p role="alert">{error}</p>
    </div>
    {url && <Image unoptimized referrerPolicy="no-referrer" src={url} alt={'Comprobante privado de '+order.code} width={380} height={480}
      onError={()=>{setUrl(''); setError('No se pudo cargar la imagen. Solicita un nuevo enlace.')}}/>}
  </section>
}
const choices = { confirmed:'Confirmar abono', correction:'Pedir corrección', rejected:'Rechazar' }
type Decision=keyof typeof choices
function Review({order,proofId,run}:{order:Order;proofId:string;run:Run}){
  const [decision,choose]=useState<Decision>('confirmed')
  return <form className="admin-review" onSubmit={e=>{
    e.preventDefault()
    const data=new FormData(e.currentTarget)
    if(!confirm(choices[decision]+' · '+order.code+' · '+money(order.total)+' ¿Continuar?'))return
    const detail=decision==='confirmed' ? {movement:String(data.get('movement')).trim()} : {reason:String(data.get('reason')).trim()}
    void run('update',{code:order.code,proof_id:proofId,payment:decision,...detail})
  }}>
    <p>Contrasta el último comprobante con el movimiento recibido. La imagen y el código por sí solos no acreditan el pago.</p>
    <label>Decisión
      <select value={decision} onChange={e=>choose(e.target.value as Decision)}>
        {Object.entries(choices).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    {decision==='confirmed'? <>
      <label>Referencia única de la cuenta receptora
        <input name="movement" autoComplete="off" minLength={6} maxLength={80} pattern="[a-zA-Z0-9]{6,80}" required/>
        <small>De 6 a 80 letras y cifras. No uses el código de tres dígitos.</small>
      </label>
      <label className="check"><input required type="checkbox"/>Verifiqué el ingreso de {money(order.total)} en la cuenta receptora.</label>
    </> : <label>Motivo visible para el cliente<textarea key={decision} name="reason" required maxLength={500}/></label>}
    <button className="primary"><Check aria-hidden size={18}/>{choices[decision]}</button>
  </form>
}
function permitted(o: Order, next: string) {
  if (o.status === next) return true
  if (o.status === 'cancelled' || o.status === 'completed') return false
  if (next === 'cancelled') return ['pending','rejected'].includes(o.payment)
  if (next === 'waiting') return o.status === 'received' && ['pending','rejected','review','correction'].includes(o.payment)
  if (o.payment !== 'confirmed') return false
  return (next === 'preparing' && ['received', 'waiting'].includes(o.status)) ||
    (next === 'ready' && o.status === 'preparing' && o.preparation === 'packed') ||
    (next === 'completed' && o.status === 'ready' && (!o.delivery || o.delivery_state === 'transit'))
}
function Detail({ db, run, o }: { o: Order } & Props) {
  const update = (data: object) => run('update', { code: o.code, ...('payment' in data && {proof_id:proofs[0]?.id}), ...data })
  const canPay = ['owner','payments'].includes(db.role)
  const canShip = ['owner','orders'].includes(db.role)
  const hasBox = o.lines.some(l=>l.kind==='box')
  const custom = o.lines.some(l=>l.message)
  const steps = [
    ['pending','Pendiente'],['selecting','Selección de productos'],
    ...(hasBox ? [['assembling','Armado de caja']] : []),
    ...(custom ? [['personalizing','Personalización']] : []),['packed','Empaquetado']
  ]
  const next=steps[steps.findIndex(([k])=>k===o.preparation)+1]
  const proofs = db.proofs.filter(p => p.code === o.code)
  return <>
    {canShip && <p>WhatsApp {o.phone} · {o.address || 'Sin dirección'} · {o.notes}</p>}
    {o.lines.map((l,index) => <p key={index}>{l.group_index && 'Caja '+l.group_index+' · '}{l.message && 'Dedicatoria «'+l.message+'» · '}{l.qty} × {l.name} · {money(l.price)} por unidad · Descuento unitario {money(l.discount || 0)}</p>)}
    <p>Descuento {money(o.discount)} · Cargo {money(o.fee)} · Elaboración {o.eta || 'Sin plazo indicado'}</p>
    <h3>{o.method === 'bank' ? 'Transferencia' : 'Yape'} · {money(o.total)}</h3>
    {canPay && proofs[0] && <Receipt key={proofs[0].id} proof={proofs[0]} order={o} db={db} latest/>}
    {o.reason && <p>Motivo comunicado · {o.reason}</p>}
    {canPay && proofs[0] && o.payment==='review' && o.status!=='cancelled' &&
      <Review key={proofs[0].id} order={o} proofId={proofs[0].id} run={run}/>}
    {canPay && proofs.length>1 && <details><summary>Comprobantes anteriores ({proofs.length-1})</summary>
      {proofs.slice(1).map(proof=><Receipt key={proof.id} proof={proof} order={o} db={db} latest={false}/>)}
    </details>}
    {db.role==='owner' && o.payment==='confirmed' && <button onClick={()=>{const reason=prompt('Motivo de la solicitud de reembolso')?.trim();if(reason)void update({payment:'refund_pending',reason})}}>Solicitar reembolso</button>}
    {db.role==='owner' && o.payment==='refund_pending' && <button onClick={()=>{if(confirm('¿Ya verificaste la devolución efectiva del importe completo?'))void update({payment:'refunded'})}}>Registrar devolución realizada</button>}
    {canShip && o.payment==='confirmed' && o.status==='preparing' && next && <button onClick={()=>{if(confirm('¿Registrar el avance de '+o.code+' a '+next[1]+'?'))void update({preparation:next[0]})}}>Registrar avance · {next[1]}</button>}
    {canShip && o.payment==='confirmed' && o.delivery && o.delivery_state==='ready' && <button onClick={()=>{if(confirm('¿Confirmas el despacho de '+o.code+'?'))void update({delivery_state:'transit'})}}>Marcar en camino</button>}
    {canShip && <form onSubmit={e => {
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
        <button type="button" onClick={() => {if(o.archived||confirm('¿Archivar '+o.code+'?'))void update({ archived: !o.archived })}}>{o.archived ? 'Recuperar' : 'Archivar'}</button></div>
    </form>}
    {db.role==='owner' && <details><summary>Historial</summary><Audit db={db} code={o.code} /></details>}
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
    <dl className="admin-metrics">
      <div><dt>En revisión</dt><dd>{orders.filter(o=>o.payment==='review').length}</dd></div>
      <div><dt>En armado</dt><dd>{orders.filter(o=>o.status==='preparing').length}</dd></div>
      <div><dt>Listos</dt><dd>{orders.filter(o=>o.status==='ready').length}</dd></div>
    </dl>
    <details><summary>Todos los estados</summary>
    <div className="gridform">
      {Object.entries(payments).map(([p, v]) => <p key={p}>Pago · {v} <strong>{orders.filter(o => o.payment === p).length}</strong></p>)}
      {Object.entries(states).map(([s, v]) => <p key={s}>Pedido · {v} <strong>{orders.filter(o => o.status === s).length}</strong></p>)}
    </div></details>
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
  const [expanded,expand] = useState(false)
  const activeFilters=[query,payment,state,start,end,archive==='all'?'':archive].filter(Boolean).length
  const orders = db.orders.filter(o => {
    const date = new Date(o.created_at).toLocaleDateString('sv-SE', { timeZone: 'America/Lima' })
    return (archive === 'all' || o.archived === (archive === 'old')) && (!payment || payment === o.payment) && (!state || state === o.status) && (!start || date >= start) && (!end || date <= end) && [o.code, o.phone, o.name].join(' ').toLowerCase().includes(query.toLowerCase())
  })
  return <>
    {['Ventas', 'Resumen'].includes(tab) && <Stats orders={orders} />}
    <button className="admin-menu" aria-controls="order-filters" aria-expanded={expanded} onClick={()=>expand(!expanded)}>
      Buscar y filtrar{activeFilters>0?' ('+activeFilters+')':''}<ChevronDown aria-hidden size={18}/>
    </button>
    <div id="order-filters" className={'gridform filters'+(expanded?' expanded':'')}>
      <label>{db.role==='payments'?'Ticket o nombre':'Ticket, nombre o WhatsApp'}<input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <label>Pago<select value={payment} onChange={e => setPayment(e.target.value)}><option value="">Todos</option>{Object.entries(payments).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>Pedido<select value={state} onChange={e => setState(e.target.value)}><option value="">Todos</option>{Object.entries(states).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>Creado desde<input type="date" value={start} onChange={e => setStart(e.target.value)} /></label>
      <label>Hasta<input type="date" value={end} onChange={e => setEnd(e.target.value)} /></label>
      <label>Archivo<select value={archive} onChange={e => setArchive(e.target.value)}><option value="all">Todos</option><option value="active">Activos</option><option value="old">Archivados</option></select></label>
      <button onClick={()=>{setQuery('');setStart('');setEnd('');setState('');setPayment('');setArchive('all');setLimit(20)}}><RotateCcw aria-hidden size={16}/>Limpiar filtros</button>
    </div>
    <h2>{orders.length} {orders.length === 1 ? 'pedido' : 'pedidos'}</h2>
    {!orders.length && <p className="admin-empty">{db.orders.length?'No hay pedidos con estos filtros.':'Aquí aparecerán los pedidos registrados en la tienda.'}</p>}
    {orders.slice(0, limit).map(o => <details className="entry order-entry" key={o.code}>
      <summary><span><strong>{o.code}</strong><small>{o.name}</small></span>
        <span>{stamp(o.created_at)}</span><strong>{money(o.total)}</strong>
        <span className="admin-badge" data-payment={o.payment}>{payments[o.payment]}</span>
        <span>{states[o.status]}</span><ChevronDown aria-hidden size={18}/></summary>
      <div className="order-sheet"><Detail {...{ db, run, o }} /></div></details>)}
    {orders.length > limit && <button onClick={() => setLimit(limit + 20)}>Ver más pedidos</button>}
  </>
}
