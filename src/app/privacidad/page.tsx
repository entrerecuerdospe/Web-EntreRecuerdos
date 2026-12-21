import {Shell} from "../shell"
export const metadata={title:"Privacidad"}
export default function Page(){
 return <Shell><article className="wrap" style={{maxWidth:"44rem",paddingBlock:"4rem",lineHeight:1.7}}>
 <h1 style={{fontSize:"clamp(2rem, 6vw, 4rem)"}}>Privacidad</h1>
 <p style={{marginTop:"1.5rem"}}>Para preparar y entregar tu caja usamos tu nombre, WhatsApp y los datos de entrega que correspondan. Guardamos el pedido, el comprobante y su referencia para verificar el ingreso. El equipo de atención puede consultar tus mensajes.</p>
<p style={{marginTop:"1.5rem"}}>Usamos cookies para reconocer tu navegador y limitar el acceso a tus consultas. Conserva el enlace privado del pedido. Evita compartirlo en redes sociales.</p>
<p style={{marginTop:"1.5rem"}}>La tienda utiliza Netlify y Supabase. Si eliges WhatsApp, el mensaje se comparte con ese servicio cuando lo envías. No incluyas claves ni contraseñas.</p>
<p style={{marginTop:"1.5rem"}}>Puedes pedir acceso, corrección o eliminación de tus datos a través del chat de atención. Antes de abrir ventas debemos publicar los datos del responsable y los plazos de conservación.</p>
 </article></Shell>
}