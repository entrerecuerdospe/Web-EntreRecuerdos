"use client"
import Link from "next/link"
import {Gift} from "./gift"
import {Shell,Boxes} from "./shell"
import {useCatalog} from "./shop"
export default function Home(){
 const state=useCatalog(),reviews=state.data?.reviews?.filter(v=>v.published)
 return <Shell data={state.data}>
 <section className="hero wrap"><div>
 <h1>{state.data?.settings?.headline||"Una caja para decir «te conozco»."}</h1>
 <p>Elige sus detalles favoritos y arma un regalo que solo tú podrías imaginar.</p>
 <Link className="cta" href="/crear">Crea tu caja</Link></div><Gift/></section>
 <section className="catalog" id="cajas"><div className="wrap"><h2>Nuestras cajas</h2><Boxes state={state}/></div></section>
 <div className="wrap guide"><section id="como"><h2>Cómo funciona</h2>
 <ol><li>Elige el tamaño de tu caja.</li><li>Combina los detalles y revisa el total.</li><li>Reserva tu pedido y envía el comprobante.</li></ol></section>
 <section><h2>Preguntas frecuentes</h2>
 <details><summary>¿Necesito una cuenta?</summary>Compra como invitado. Guarda tu ticket y la clave privada para consultar el estado.</details>
 <details><summary>¿Cuándo se confirma mi pago?</summary>El equipo revisa el ingreso después de recibir tu comprobante. Puedes seguir el proceso en «Mi pedido».</details>
 <details><summary>¿Cuánto tarda la preparación?</summary>Consulta el plazo de la caja que elegiste o escríbenos por el chat antes de reservar.</details></section></div>
 {!!reviews?.length&&<section className="catalog"><div className="wrap"><h2>Opiniones</h2>{reviews.map(r=><blockquote key={r.id}><span aria-label={r.rating+" de 5"}>{"★".repeat(r.rating)}</span> {r.comment}</blockquote>)}</div></section>}
 </Shell>
}