"use client"
import {Gift} from "./gift"
import {Shell} from "./shell"
export default function ErrorPage({reset}:{reset:()=>void}){return <Shell><section className="sheet"><Gift/><h1>Algo no salió como esperábamos.</h1><p>Revisa tu conexión o contacta con el equipo por el chat.</p><button className="cta" onClick={reset}>Reintentar</button></section></Shell>}