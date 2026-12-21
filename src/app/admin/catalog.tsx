import { useState, type FormEvent } from 'react'
import { Dashboard, Item, Discount, Run, money, request, showError } from './model'

type Props = { db: Dashboard; run: Run }
function fields(e: FormEvent<HTMLFormElement>) {
  e.preventDefault()
  const data: Record<string, string | number | boolean | null | string[]> = {}
  for (const el of e.currentTarget.elements) {
    if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) || !el.name) continue
    if (el instanceof HTMLInputElement && el.type === 'checkbox') data[el.name] = el.checked
    else if (el.type === 'number') data[el.name] = el.getAttribute('step') === '0.01' ? Math.round(Number(el.value) * 100) : Number(el.value)
    else if (el instanceof HTMLSelectElement && el.multiple) data[el.name] = Array.from(el.selectedOptions, o => o.value)
    else if (el.type === 'date') data[el.name] = el.value ? el.value + (el.name === 'starts' ? 'T00:00:00-05:00' : 'T23:59:59.999-05:00') : null
    else data[el.name] = el.value.trim()
  }
  return data
}
function imageField(name: string, label: string, value: string) { return <ImageField {...{ name, label, value }} /> }
function ImageField({ name, label, value }: { name: string; label: string; value: string }) {
  const [url, setUrl] = useState(value || '')
  const [status, setStatus] = useState('')
  return <div><label>{label}<input name={name} value={url} onChange={e => setUrl(e.target.value)} placeholder="URL o imagen subida" /></label>
    <label>Subir imagen pública<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e => {
      const file = e.target.files?.[0]; if (!file) return
      const body = new FormData(); body.set('file', file)
      const field = e.currentTarget; field.setCustomValidity('Espera a que termine la carga.'); setStatus('Subiendo…')
      try { const result = await request<{ url: string }>('upload', body); setUrl(result.url); setStatus('Imagen lista para guardar.') } catch (e) { setStatus(showError(e)) } finally { field.setCustomValidity('') }
    }} /></label><span role="status">{status}</span></div>
}
function check(name: string, label: string, value = false) {
  return <label className="check"><input type="checkbox" name={name} defaultChecked={value} />{label}</label>
}
function num(name: string, label: string, value: number | undefined, min = 0, currency = false, max?: number) {
  return <label>{label}{currency ? ' (S/)' : ''}<input required type="number" name={name} min={min} max={max} step={currency ? '0.01' : '1'} defaultValue={value === undefined ? '' : currency ? (value / 100).toFixed(2) : value} /></label>
}
function input(name: string, label: string, value = '', required = false, type = 'text') {
  return <label>{label}<input name={name} required={required} defaultValue={value ?? ''} type={type} /></label>
}
export function Settings({ db, run }: Props) {
  const s = db.settings
  const val = (k: string) => String(s[k] ?? '')
  return <form onSubmit={e => {
    const data = fields(e)
    if (confirm('¿Publicar la configuración de la tienda? Comprueba los datos de cobro.')) void run('save', { table: 'settings', data: { ...s, ...data } })
  }}>
    <h2>Tienda y atención</h2>
    <div className="gridform">
      {input('brand', 'Nombre comercial', val('brand'), true)}
      {input('headline', 'Presentación', val('headline'))}
      {imageField('logo', 'Logo autorizado', val('logo'))}
      {input('whatsapp', 'WhatsApp con código de país', val('whatsapp'))}
      {input('email', 'Correo de atención', val('email'), false, 'email')}
      {input('hours', 'Horario', val('hours'))}
      {input('instagram', 'Instagram', val('instagram'), false, 'url')}
      {input('facebook', 'Facebook', val('facebook'), false, 'url')}
    </div>
    <h2>Reservas y entrega</h2>
    <div className="gridform">
      {num('minutes', 'Reserva en minutos', Number(s.minutes) || undefined, 1)}
      {input('verification', 'Plazo de verificación', val('verification'))}
      {check('delivery', 'Solicitar dirección', !!s.delivery)}
      {num('fee', 'Cargo adicional', Number(s.fee) || 0, 0, true)}
    </div>
    <h2>Yape</h2><div className="gridform">
      {input('number', 'Número de Yape', val('number'))}
      {input('holder', 'Titular', val('holder'))}
      {imageField('qr', 'QR oficial', val('qr'))}
      {check('yape', 'Habilitar Yape', !!s.yape)}
    </div>
    <h2>Transferencia</h2><div className="gridform">
      {input('bank_name', 'Banco', val('bank_name'))}
      {input('bank_holder', 'Titular', val('bank_holder'))}
      {input('account', 'Número de cuenta', val('account'))}
      {input('cci', 'CCI', val('cci'))}
      {check('bank', 'Habilitar transferencias', !!s.bank)}
    </div>
    {check('open', 'Aceptar pedidos', !!s.open)}
    <button className="primary">Guardar configuración</button></form>
}
function Product({ db, run, kind, item: i, done }: Props & { kind: string; item?: Item; done: () => void }) {
  const [initial] = useState(i)
  return <form onSubmit={e => {
    const data = fields(e)
    void run('save', { table: 'items', data: { ...initial, kind, ...data } }, done)
  }}>
    <div className="gridform">
      {input('name', 'Nombre', i?.name, true)}
      {num('price', 'Precio', i?.price, 0, true)}
      {num('stock', 'Stock físico', i?.stock, i?.reserved || 0)}
      {input('description', 'Descripción breve', i?.description)}
      {imageField('image', 'Foto', i?.image || '')}
      {kind === 'box' ? <>
        {num('min', 'Capacidad mínima', i?.min)}
        {num('max', 'Capacidad máxima', i?.max, 1)}
        {input('dimensions', 'Dimensiones', i?.dimensions)}
        {input('eta', 'Plazo de elaboración', i?.eta)}
      </> : <>
        <label>Categoría<input name="category" list="categorias" defaultValue={i?.category || ''} /></label>
        <datalist id="categorias">{Array.from(new Set(db.items.map(x => x.category).filter(Boolean))).map(c => <option key={c}>{c}</option>)}</datalist>
        {input('variant', 'Variante', i?.variant)}
        {num('space', 'Espacio por unidad', i?.space, 1)}
        <label>Cajas compatibles · Sin selección admite todas<select multiple name="boxes" defaultValue={i?.boxes || []}>{db.items.filter(x => x.kind === 'box').map(x => <option value={x.id} key={x.id}>{x.name}</option>)}</select></label>
      </>}
      {check('active', 'Disponible', i?.active)}
      {check('archived', 'Archivar', i?.archived)}
    </div>
    <div className="row"><button className="primary">Guardar</button>
      {i && <button type="button" onClick={() => { if (confirm('¿Eliminar este artículo definitivamente?')) void run('remove', { id: i.id }, done) }}>Eliminar</button>}</div>
  </form>
}
function localDay(iso?: string) { return iso ? new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'America/Lima' }) : '' }
function Promo({ db, run, p, done }: Props & { p?: Discount; done: () => void }) {
  return <form onSubmit={e => {
    const data = fields(e)
    if (Boolean(data.amount) === Boolean(data.percent)) { alert('Indica solo un descuento y deja el otro en cero.'); return }
    void run('save', { table: 'discounts', data: { ...p, ...data } }, done)
  }}>
    <div className="gridform">
      <label>Artículo<select required name="item_id" defaultValue={p?.item_id || ''}><option value="">Selecciona</option>{db.items.map(x => <option key={x.id} value={x.id}>{x.name} {x.variant}</option>)}</select></label>
      {num('minimum', 'Cantidad mínima', p?.minimum ?? 1, 1)}
      {num('percent', 'Porcentaje', p?.percent ?? 0, 0, false, 100)}
      {num('amount', 'Descuento fijo', p?.amount ?? 0, 0, true)}
      {input('starts', 'Desde', localDay(p?.starts), false, 'date')}
      {input('ends', 'Hasta', localDay(p?.ends), false, 'date')}
      {check('active', 'Activar', p?.active)}
    </div><button className="primary">Guardar promoción</button></form>
}
export function Catalog({ db, run, tab }: Props & { tab: string }) {
  const [edit, setEdit] = useState('')
  const [search, setSearch] = useState('')
  const promo = tab === 'Descuentos', inv = tab === 'Inventario'
  const kind = tab === 'Cajas' ? 'box' : 'product'
  const items = db.items.filter(i => (inv || i.kind === kind) && [i.name, i.variant, i.category].join(' ').toLowerCase().includes(search.toLowerCase()))
  const done = () => setEdit('')
  const selected = db.items.find(x => x.id === edit)
  if (edit) return <><button onClick={done}>Volver sin guardar</button>{promo ? <Promo {...{ db, run, done }} p={db.discounts.find(x => x.id === edit)} /> : <Product {...{ db, run, done }} kind={selected?.kind || kind} item={selected} />}</>
  return <>
    <div className="row">{!promo && <label>Buscar<input value={search} onChange={e => setSearch(e.target.value)} /></label>}
      {!inv && <button className="primary" onClick={() => setEdit('new')}>Crear {promo ? 'promoción' : kind === 'box' ? 'caja' : 'producto'}</button>}</div>
    {promo ? db.discounts.map(d => <div className="entry" key={d.id}><strong>{db.items.find(x => x.id === d.item_id)?.name}</strong> · {d.percent ? d.percent + '%' : money(d.amount)} · {d.active ? 'Activa' : 'Inactiva'} <button onClick={() => setEdit(d.id)}>Editar</button></div>) : items.map(i => <div key={i.id} className="entry">
      <div className="row"><strong>{i.name} {i.variant}</strong> {money(i.price)} · {i.archived ? 'Archivado' : i.active ? 'Activo' : 'Inactivo'} <button onClick={() => setEdit(i.id)}>Editar</button></div>
      <p>Físico {i.stock} · Reservado {i.reserved} · Disponible {i.stock - i.reserved} · Vendido {i.sold}</p></div>)}
    {!(promo ? db.discounts : items).length && <p>No hay registros para mostrar.</p>}</>
}
