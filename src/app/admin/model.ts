export type Role = 'owner' | 'catalog' | 'orders' | 'payments' | 'support'
export type Category = {id:string;name:string;image:string;icon:string;parent_id:string|null;active:boolean;archived:boolean;sort_order:number}
export type Item = { images:string[];sku:string|null;category_id:string|null;boxable:boolean;featured:boolean;personalization:boolean;max_items:number|null; id: string; kind: 'box' | 'product'; name: string; description: string; image: string; category: string; variant: string; dimensions: string; eta: string; price: number; stock: number; reserved: number; sold: number; space: number; min: number; max: number; boxes: string[]; active: boolean; archived: boolean }
export type Discount = { id: string; item_id: string; percent: number; amount: number; minimum: number; starts: string; ends: string; active: boolean }
export const payments = { pending: 'Pendiente', review: 'En revisión', confirmed: 'Confirmado', rejected: 'Rechazado', correction: 'Requiere corrección', cancelled: 'Cancelado', refund_pending: 'Por reembolsar', refunded: 'Reembolsado' }
export const states = { received: 'Recibido', waiting: 'En espera', preparing: 'En armado', ready: 'Listo para entregar', completed: 'Completado', cancelled: 'Cancelado' }
export type Order = { preparation:string; delivery_state:string; delivery:boolean; code: string; created_at: string; expires_at: string; name: string; phone: string; address: string; notes: string; method: string; total: number; fee: number; discount: number; lines: { id: string; name: string; qty: number; price: number; discount: number; kind: string; group_index?:number; message?:string }[]; payment: keyof typeof payments; status: keyof typeof states; reason: string; eta: string; archived: boolean; internal: string }
export type Dashboard = {
  sessions:string[][]; role:Role; admins:{id:string;role:Role}[]; categories:Category[];
  items: Item[]; discounts: Discount[]; orders: Order[]; settings: Record<string, string | boolean | number>;
  reviews: { id: string; rating: number; comment: string; published: boolean }[];
  proofs: { id: string; code: string; reference: string; hash: string; created_at: string }[];
  audit: { actor: string; action: string; data: unknown; created_at: string }[];
  messages: { id: string; guest: string; body: string; staff: boolean; created_at: string; code: string; closed: boolean; seen: boolean }[]
}
export type Run = (action: string, data?: object, success?: () => void) => Promise<void>
export const money = (n: number) => 'S/ ' + (n / 100).toFixed(2)
export const stamp = (s: string) => new Date(s).toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' })
export class ApiError extends Error { constructor(public status: number, message: string) { super(message) } }
export async function request<T>(action: string, data: object = {}): Promise<T> {
  const multi = data instanceof FormData
  if (multi) data.set('action', action)
  const res = await fetch('/api', { method: 'POST', headers: multi ? {} : { 'Content-Type': 'application/json' }, body: multi ? data : JSON.stringify({ action, ...data }), cache: 'no-store' })
  const body = await res.json()
  if (!res.ok) throw new ApiError(res.status, body.error || 'No se pudo completar la solicitud.')
  return body
}
export function showError(e: unknown) { return e instanceof ApiError ? e.message : 'Revisa tu conexión e inténtalo de nuevo.' }
