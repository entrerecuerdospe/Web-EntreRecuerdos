import type { MetadataRoute } from "next"
export default function sitemap(): MetadataRoute.Sitemap {
 return ["","/catalogo","/privacidad","/condiciones"].map(path=>({url:(process.env.URL || "https://entrerecuerdos.netlify.app")+path}))
}
