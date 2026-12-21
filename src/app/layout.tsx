import type { Metadata } from "next"
import "./globals.css"

export const metadata:Metadata={
 title:{default:"Entre Recuerdos · Cajas de regalo personalizadas",template:"%s · Entre Recuerdos"},
 description:"Elige una caja, combina los detalles y sigue tu pedido en Entre Recuerdos.",
 openGraph:{title:"Entre Recuerdos",description:"Cajas de regalo personalizadas",locale:"es_PE",type:"website"}
}
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="es-PE"><body>{children}</body></html>
}