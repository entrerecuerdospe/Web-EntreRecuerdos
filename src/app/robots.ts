export default function robots(){
 return {rules:{userAgent:"*",allow:"/",disallow:["/api","/ticket","/admin"]},sitemap:(process.env.URL || "https://entrerecuerdos.netlify.app")+"/sitemap.xml"}
}
