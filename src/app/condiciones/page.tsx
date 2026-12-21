import {Shell} from "../shell"
export const metadata={title:"Condiciones de compra"}
export default function Page(){
 return <Shell><article className="wrap" style={{maxWidth:"44rem",paddingBlock:"4rem",lineHeight:1.7}}>
 <h1 style={{fontSize:"clamp(2rem, 6vw, 4rem)"}}>Condiciones de compra</h1>
 <p style={{marginTop:"1.5rem"}}>La disponibilidad se valida al generar el ticket. Antes de reservar, revisa los artículos, el importe en soles y los cargos de entrega. Una reserva vencida puede liberar los productos.</p>
<p style={{marginTop:"1.5rem"}}>Los pagos se revisan manualmente. El comprobante por sí solo no confirma el pedido. Espera la confirmación antes de coordinar la entrega.</p>
<p style={{marginTop:"1.5rem"}}>Consulta al equipo por el chat si necesitas cambiar tu pedido o comunicar una incidencia. Antes de abrir ventas debemos confirmar la cobertura, los plazos de entrega y las condiciones de cambios, cancelaciones y devoluciones.</p>
 </article></Shell>
}