export default function robots(){
 return {rules:{userAgent:"*",allow:"/",disallow:["/api","/ticket","/admin"]},sitemap:(process.env.URL || "https://entre-recuerdos-g7ic.netlify.app")+"/sitemap.xml"}
}