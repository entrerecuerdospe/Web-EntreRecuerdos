"use client"
import Link from "next/link"
import Image from "next/image"
import {ArrowRight,ArrowUpRight,ChevronDown,Gift,HeartHandshake,PackageCheck,Sparkle,Star} from "lucide-react"
import {Shell,Boxes} from "./shell"
import {useCatalog} from "./shop"
import {Collection,Photo,products} from "./collection"

const guide=[
 ["Elige una caja","Compara los tamaños y el espacio disponible para tus detalles."],
 ["Dale tu toque","Combina sus favoritos y añade una dedicatoria si tu caja lo permite."],
 ["Sigue tu regalo","Reserva, paga con Yape y consulta el avance con tu ticket."]
]
const faq=[
 ["¿Puedo comprar un solo detalle?","Sí. Elige un artículo del catálogo y agrégalo al carrito. También puedes combinarlo con una o más cajas."],
 ["¿Necesito una cuenta?","Compras como invitado. Guarda el número de pedido y tu clave privada para consultarlo desde otro dispositivo."],
 ["¿Cuándo se confirma mi pago?","Después de que envíes tu comprobante de Yape, el equipo revisará el ingreso. Consulta el resultado en Mis pedidos."],
 ["¿Cómo consulto los plazos de entrega?","Revisa el plazo de preparación de la caja y consulta la cobertura y la fecha de entrega con el equipo antes de reservar."]
]
export default function Home(){
 const state=useCatalog(),data=state.data
 const categories=data?.categories?.filter(c=>!c.parent_id)??[]
 const featured=data?products(data).filter(i=>i.featured).slice(0,4):[]
 const reviews=data?.reviews?.filter(v=>v.published)
 return <Shell data={data}>
 <section className="hero wrap">
 <div className="hero-copy">
 <p className="eyebrow"><Sparkle size={15} fill="currentColor" aria-hidden/>Boutique de regalos</p>
 <h1 data-reveal="editorial">{data?.settings.headline||<>Pequeños detalles,<br/><em>grandes recuerdos.</em></>}</h1>
 <p className="lead">Elige un detalle para ti o combina tus favoritos en una caja.</p>
 <div className="hero-actions">
 <Link className="cta" data-magnetic href="/crear?modo=caja"><Gift size={20} aria-hidden/>Arma tu caja</Link>
 <Link className="back" href="/catalogo">Ver catálogo <ArrowRight size={18} aria-hidden/></Link>
 </div></div>
 <Image className="hero-art" data-reveal="image" unoptimized preload src="/brand/regalo-acuarela.webp" width={1536} height={1024} alt="Acuarela de una caja con lazo borgoña, flores y un sobre sellado con un corazón"/>
 </section>
 <div className="service-band"><ul className="wrap">
 <li><Gift/><span><strong>Cajas a tu medida</strong>Elige cada detalle</span></li>
 <li><HeartHandshake/><span><strong>Atención personal</strong>Conversa con nuestro equipo</span></li>
 <li><PackageCheck/><span><strong>Seguimiento del pedido</strong>Consulta el avance con tu ticket</span></li>
 </ul></div>
 {state.failed&&<p className="wrap load-failure" role="alert">No pudimos consultar la disponibilidad. <button className="back" onClick={state.reload}>Reintentar</button></p>}
 {categories.length>0&&<section className="wrap families">
  <div className="family-heading"><div><p className="eyebrow">Encuentra tu próximo detalle</p><h2>Explora por categoría</h2></div><p>Una selección para regalar o guardar para ti.</p></div>
  <div className="category-editorial" data-stagger>{categories.map(c=><Link className="category-story" data-reveal="editorial-card" key={c.id} href={"/catalogo?categoria="+encodeURIComponent(c.id)}>
    <span className="category-photo"><Photo src={c.image||undefined} alt={c.image?c.name:""}/></span>
    <span className="category-caption"><span>{c.name}</span><ArrowUpRight size={20} aria-hidden/></span>
  </Link>)}</div>
 </section>}
 {data&&featured.length>0&&<section className="wrap picks"><div className="section-top"><h2>Detalles destacados</h2><Link className="back" href="/catalogo">Ver todos <ArrowRight size={17}/></Link></div><Collection items={featured} data={data}/></section>}
 {data&&<Boxes data={data}/>}
 <section id="como" className="guide"><div className="wrap guide-layout">
  <header className="guide-intro"><p className="eyebrow"><Sparkle size={13} aria-hidden/>Cómo funciona</p>
   <h2>Un regalo en tres pasos</h2><p>Elige, combina y revisa tu creación antes de hacer el pedido.</p>
   <Link className="back" href="/crear?modo=caja">Empezar mi caja <ArrowRight size={18}/></Link>
  </header>
  <ol>{guide.map(([title,text],index)=><li key={title}>
   <span className="guide-step">Paso {index+1}</span>
   <Image unoptimized src={"/brand/paso-"+(index+1)+".webp"} alt="" width={180} height={180}/>
   <div><h3>{title}</h3><p>{text}</p></div></li>)}</ol>
 </div></section>
 {!!reviews?.length&&<section className="wrap opinions"><h2>Opiniones</h2>{reviews.map(r=><blockquote key={r.id}><span aria-label={r.rating+" de 5 estrellas"}>{Array.from({length:r.rating},(_,i)=><Star key={i} size={16} aria-hidden/>)}</span>{r.comment}</blockquote>)}</section>}
 <section className="faq" id="preguntas"><div className="wrap">
 <div><h2>Preguntas frecuentes</h2><a href="#contacto" className="back">Hablar con el equipo <ArrowRight size={17}/></a></div>
 <div>{faq.map(([q,a])=><details key={q}><summary>{q}<ChevronDown aria-hidden size={18}/></summary><p>{a}</p></details>)}</div>
 </div></section></Shell>
}
