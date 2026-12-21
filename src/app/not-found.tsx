import {Gift} from "./gift"
import {Shell} from "./shell"
import Link from "next/link"
export default function Missing(){return <Shell><section className="sheet"><Gift/><h1>Este recuerdo todavía no existe.</h1><p>No encontramos la página que estabas buscando.</p><Link href="/">Volver al inicio</Link> <Link className="cta" href="/crear">Crear mi caja</Link></section></Shell>}