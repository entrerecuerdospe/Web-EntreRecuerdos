import {estimate,type CartEntry,type Catalog} from "./shop"
export const cartKey="er_cart_v2"
export function storedCart(): CartEntry[]{
 const raw=sessionStorage.getItem(cartKey)
 const cart=raw?JSON.parse(raw).cart:[]
 if(!Array.isArray(cart))throw Error("Carrito no disponible")
 return cart
}
export function addProduct(data:Catalog,id:string,qty:number){
 try{
  const cart=storedCart()
  const current=cart.find(e=>"id" in e&&e.id===id)
  if(current&&"id" in current) current.qty+=qty
  else cart.push({id,qty})
  const quote=estimate(data,cart)
  if(!quote.valid)return quote.issues[0]||"Revisa el total en tu carrito."
  sessionStorage.setItem(cartKey,JSON.stringify({cart,idempotency:crypto.randomUUID()}))
  window.dispatchEvent(new Event("er-cart"))
 }catch{return "No se pudo guardar la selección. Abre el carrito y comprueba el almacenamiento del navegador."}
}
