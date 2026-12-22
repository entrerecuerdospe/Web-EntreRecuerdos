import { useState, type FormEvent } from 'react'
import { Pencil, Plus } from 'lucide-react'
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
    if (confirm('¿Publicar la configuración de la tienda? Comprueba los datos de cobro.')) void run('save', { table: 'settings', data: { ...s, ...data, bank: false } })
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
    {check('open', 'Aceptar pedidos', !!s.open)}
    <button className="primary">Guardar configuración</button></form>
}
function categoryName(db: Dashboard, id: string) {
  const category = db.categories.find(c => c.id === id)
  return [db.categories.find(c => c.id === category?.parent_id)?.name, category?.name].filter(Boolean).join(' / ')
}
function Categories({ db, run }: Props) {
  const [edit, setEdit] = useState('')
  const category = db.categories.find(c => c.id === edit)
  return <details>
    <summary>Categorías y subcategorías</summary>
    {edit ? <form key={edit} onSubmit={e => {
      const data = fields(e)
      if (data.archived && !category?.archived && !confirm('¿Archivar la categoría y ocultar sus artículos?')) return
      void run('save', { table: 'categories', data: { id: category?.id, ...data, parent_id: data.parent_id || null } }, () => setEdit(''))
    }}>
      <div className="gridform">
        {input('name', 'Nombre de la categoría', category?.name, true)}
        <label>Categoría superior<select name="parent_id" defaultValue={category?.parent_id || ''}>
          <option value="">Ninguna</option>
          {db.categories.filter(c => !c.parent_id && c.id !== edit).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select></label>
        {num('sort_order', 'Orden', category?.sort_order ?? 0)}
        {imageField('image', 'Foto de categoría', category?.image || '')}
        {input('icon', 'Nombre de icono Lucide', category?.icon)}
        {check('active', 'Visible', category?.active)}
        {check('archived', 'Archivar', category?.archived)}
      </div>
      <button className="primary">Guardar categoría</button>
      <button type="button" onClick={() => setEdit('')}>Cancelar</button>
    </form> : <>
      <button onClick={() => setEdit('new')}>Crear categoría</button>
      {db.categories.map(c => <div key={c.id} className="entry">
        {categoryName(db, c.id)} · {c.archived ? 'Archivada' : c.active ? 'Activa' : 'Inactiva'}
        <button onClick={() => setEdit(c.id)}>Editar categoría</button>
      </div>)}
    </>}
  </details>
}
function Product({ db, run, kind, item: i, done }: Props & { kind: string; item?: Item; done: () => void }) {
  const [initial] = useState(i)
  return <form onSubmit={e => {
    const data = fields(e)
    if (data.archived && !initial?.archived && !confirm('¿Archivar este artículo?')) return
    void run('save', { table: 'items', data: {
      ...initial, kind, ...data, images: String(data.images).split(/\s+/).filter(Boolean),
      max_items: data.max_items || null, category_id: data.category_id || null, category: '',
    } }, done)
  }}>
    <div className="gridform">
      {input('name', 'Nombre', i?.name, true)}
      {input('sku', 'SKU único', i?.sku ?? '')}
      {input('variant', 'Variante con stock propio', i?.variant)}
      <label>Categoría<select name="category_id" defaultValue={i?.category_id || ''}>
        <option value="">Sin categoría</option>
        {db.categories.map(c => <option key={c.id} value={c.id}>{categoryName(db, c.id)}</option>)}
      </select></label>
      {num('price', 'Precio', i?.price, 0, true)}
      {num('stock', 'Stock físico', i?.stock, i?.reserved || 0)}
      {input('description', 'Descripción breve', i?.description)}
      {imageField('image', 'Foto', i?.image || '')}
      <label>Galería · Hasta 12 enlaces HTTPS, uno por línea<textarea name="images" defaultValue={i?.images.join('\n')} /></label>
      {check('featured', 'Destacado', i?.featured)}
      {kind === 'box' ? <>
        <label>Máximo de artículos · Opcional<input type="number" min="1" name="max_items" defaultValue={i?.max_items ?? ''} /></label>
        {check('personalization', 'Permitir dedicatoria', i?.personalization)}
        {num('min', 'Capacidad mínima', i?.min)}
        {num('max', 'Capacidad máxima', i?.max, 1)}
        {input('dimensions', 'Dimensiones', i?.dimensions)}
        {input('eta', 'Plazo de elaboración', i?.eta)}
      </> : <>
        {check('boxable', 'Admitir en cajas', i?.boxable ?? true)}
        {num('space', 'Espacio por unidad', i?.space, 1)}
        <label>Cajas compatibles · Sin selección admite todas<select multiple name="boxes" defaultValue={i?.boxes || []}>{db.items.filter(x => x.kind === 'box').map(x => <option value={x.id} key={x.id}>{x.name}</option>)}</select></label>
      </>}
      {check('active', 'Disponible', i?.active)}
      {check('archived', 'Archivar', i?.archived)}
    </div>
    <div className="row"><button className="primary">Guardar</button>
    </div>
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
  const [visibility,filter] = useState('')
  const promo = tab === 'Descuentos', inv = tab === 'Inventario'
  const kind = tab === 'Cajas' ? 'box' : 'product'
  const items = db.items.filter(i => (inv || i.kind === kind) &&
    (!visibility || (visibility==='available' && i.active && !i.archived && i.stock>i.reserved) ||
      (visibility==='soldOut' && !i.archived && i.stock===i.reserved) ||
      (visibility==='hidden' && !i.active && !i.archived) || (visibility==='archive' && i.archived)) &&
    [i.name, i.variant, i.category, i.sku].join(' ').toLowerCase().includes(search.toLowerCase()))
  const done = () => setEdit('')
  const selected = db.items.find(x => x.id === edit)
  if (edit) return <><button onClick={done}>Volver sin guardar</button>{promo ? <Promo {...{ db, run, done }} p={db.discounts.find(x => x.id === edit)} /> : <Product {...{ db, run, done }} kind={selected?.kind || kind} item={selected} />}</>
  return <>
    {tab === 'Productos' && <Categories {...{ db, run }} />}
    <div className="row catalog-tools">{!promo && <>
      <label>Buscar<input type="search" placeholder="Nombre, categoría o SKU" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <label>Disponibilidad<select value={visibility} onChange={e=>filter(e.target.value)}>
        <option value="">Todos</option><option value="available">Activos con stock</option>
        <option value="soldOut">Sin stock libre</option><option value="hidden">Inactivos</option><option value="archive">Archivados</option>
      </select></label></>}
      {!inv && <button className="primary" onClick={() => setEdit('new')}><Plus size={18} aria-hidden/>Crear {promo ? 'promoción' : kind === 'box' ? 'caja' : 'producto'}</button>}</div>
    {promo ? db.discounts.map(d => <div className="entry" key={d.id}><strong>{db.items.find(x => x.id === d.item_id)?.name}</strong> · {d.percent ? d.percent + '%' : money(d.amount)} · {d.active ? 'Activa' : 'Inactiva'} <button onClick={() => setEdit(d.id)}>Editar</button></div>) : !!items.length && <table className="stock-table">
      <caption className="sr-only">{tab}, existencias y precio por variante</caption>
      <thead><tr><th>Artículo</th><th>Precio</th><th>Visibilidad</th><th>Inventario</th><th>Acción</th></tr></thead>
      <tbody>{items.map(i=><tr key={i.id}>
        <th scope="row">{i.name} {i.variant}<small>{[i.category,i.sku].filter(Boolean).join(' · ')}</small></th>
        <td>{money(i.price)}</td>
        <td><span className="admin-badge">{i.archived?'Archivado':i.active?'Activo':'Inactivo'}</span></td>
        <td><strong>Disponible {i.stock-i.reserved}</strong><small>Físico {i.stock} · Reservado {i.reserved} · Vendido {i.sold}</small></td>
        <td><button aria-label={'Editar '+i.name+' '+i.variant} onClick={()=>setEdit(i.id)}><Pencil size={16} aria-hidden/>Editar</button></td>
      </tr>)}</tbody>
    </table>}
    {!(promo ? db.discounts : items).length && <p className="admin-empty">No hay registros para mostrar.</p>}</>
}
