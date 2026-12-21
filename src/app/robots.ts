export default function robots(){
 return {rules:{userAgent:"*",allow:"/",disallow:["/api","/ticket","/admin"]},sitemap:(process.env.URL || "https://entre-recuerdos-c1k6.netlify.app")+"/sitemap.xml"}
}
