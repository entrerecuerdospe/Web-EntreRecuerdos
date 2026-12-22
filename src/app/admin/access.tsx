import { Dashboard, Role, Run, money, stamp } from './model'

const names: Record<Role,string> = {
  owner: 'Propietario', catalog: 'Catálogo', orders: 'Pedidos', payments: 'Verificación de pagos', support: 'Atención'
}

export function Access({db,run}:{db:Dashboard;run:Run}) {
  return <>
    <p>Usa el UUID de una cuenta verificada en Supabase Auth. Confirma su identidad antes de conceder permisos. No puedes cambiar tu propio rol.</p>
    <form onSubmit={e=>{
      e.preventDefault()
      const data=Object.fromEntries(new FormData(e.currentTarget))
      if(confirm('¿Asignar el rol de '+names[data.role as Role]+' a '+data.id+'?')) void run('role',{data})
    }}>
      <label>UUID de la cuenta<input name="id" required pattern="[0-9a-fA-F\-]{36}"/></label>
      <label>Permiso<select name="role" defaultValue="support">
        {Object.entries(names).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select></label>
      <button>Asignar o cambiar rol</button>
    </form>
    {db.admins.map(({id,role})=><p key={id}>{names[role]} · {id} <button onClick={()=>{
      if(confirm('¿Revocar el acceso de '+id+'?')) void run('role',{data:{id,role:null}})
    }}>Revocar acceso</button></p>)}
  </>
}

export function Customers({db}:{db:Dashboard}) {
  const orders=new Map(db.orders.map(o=>[o.code,o]))
  return <>
    <p>Historial por navegador de compra. Las sesiones compartidas pueden corresponder a personas distintas. Verifica la identidad antes de atender solicitudes sobre datos.</p>
    {db.sessions.map(codes=>{
      const latest=orders.get(codes[0])
      if(!latest)return null
      return <details key={latest.code}><summary>{latest.name} · {latest.phone} · {codes.length} pedido(s)</summary>
        {codes.map(code=>{
          const o=orders.get(code)
          return o && <p key={code}>{stamp(o.created_at)} · {code} · {money(o.total)}</p>
        })}
      </details>
    })}
  </>
}
