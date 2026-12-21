import type { MetadataRoute } from "next"
export default function sitemap(): MetadataRoute.Sitemap {
 return ["","/crear","/privacidad","/condiciones"].map(path=>({url:(process.env.URL || "https://entre-recuerdos-g7ic.netlify.app")+path}))
}