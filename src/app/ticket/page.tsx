"use client"
import {useState} from "react"
import Ticket from "../receipt"
import {Shell} from "../shell"
import {api,useCatalog,type Order} from "../shop"
export default function Track(){
 const {data}=useCatalog(),[order,show]=useState<Order>(),[error,warn]=useState(false),[busy,wait]=useState(false)
 return <Shell data={data} code={order?.code}>{order?<><Ticket initial={order} credentials={{code:order.code,token:order.token}}/><div className="wrap"><button onClick={()=>show(undefined)}>Consultar otro pedido</button></div></>:<section className="sheet"><h1>Mi pedido</h1>
 <form onSubmit={async e=>{
 e.preventDefault();wait(true)
 const f=new FormData(e.currentTarget),code=String(f.get("code")).trim().toUpperCase(),token=String(f.get("token")).trim()||undefined
 try{show({...await api<Order>("track",{code,token}),token});warn(false)}catch{warn(true)}finally{wait(false)}
 }}>
 <label>Código del ticket<input required name="code" placeholder="ER-…" maxLength={24}/></label>
 <label>Clave privada (si cambiaste de navegador)<input type="password" name="token" autoComplete="off" maxLength={180}/></label>
 <button disabled={busy} className="cta">Consultar pedido</button>
 {error&&<p role="alert">No encontramos el ticket o el acceso venció. Revisa la clave, vuelve a intentarlo o escríbenos por el chat.</p>}
 </form></section>}</Shell>
}