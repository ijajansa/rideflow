import type { DeliveryConfig, ShopPart } from '@/types';

/** Guest-friendly parts cart in localStorage; login is only needed at checkout.
 *  One cart = one store (pickup/delivery from that store). Adding a part from
 *  another store replaces the cart and the UI tells the customer. */
export interface CartLine {
    part_id: number; qty: number; name: string; sku: string; brand?: string | null;
    image_url?: string | null; selling_price: number; gst_percent: number; price_incl_gst: number;
    stock_qty: number; unit: string; store_id: number; store_name: string; store_city: string;
    compatible_vehicles?: string | null;
}
const KEY = 'rf-parts-cart-v1';
export const CART_EVENT = 'rideflow:parts-cart';

export function getCart(): CartLine[] {
    try {
        const raw = localStorage.getItem(KEY);
        const lines = raw ? JSON.parse(raw) : [];
        return Array.isArray(lines) ? lines.filter((l) => l && l.part_id && l.qty > 0) : [];
    } catch { return []; }
}
export function setCart(lines: CartLine[]) {
    try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* private mode */ }
    window.dispatchEvent(new CustomEvent(CART_EVENT, { detail: lines }));
}
export function lineFromPart(part: ShopPart, qty: number): CartLine {
    return {
        part_id: part.id, qty, name: part.name, sku: part.sku, brand: part.brand,
        image_url: part.image_url, selling_price: Number(part.selling_price),
        gst_percent: Number(part.gst_percent), price_incl_gst: Number(part.price_incl_gst),
        stock_qty: part.stock_qty, unit: part.unit, store_id: part.store_id,
        store_name: part.store?.name ?? 'Store', store_city: part.store?.city ?? '',
        compatible_vehicles: part.compatible_vehicles,
    };
}
/** Returns 'replaced' when the cart switched stores, else 'added'. */
export function addToCart(part: ShopPart, qty = 1): 'added' | 'replaced' {
    const cart = getCart();
    if (cart.length && cart[0].store_id !== part.store_id) {
        setCart([lineFromPart(part, Math.min(qty, part.stock_qty))]);
        return 'replaced';
    }
    const existing = cart.find((l) => l.part_id === part.id);
    if (existing) {
        existing.qty = Math.min(existing.qty + qty, part.stock_qty);
        Object.assign(existing, lineFromPart(part, existing.qty));
    } else {
        cart.push(lineFromPart(part, Math.min(qty, part.stock_qty)));
    }
    setCart(cart);
    return 'added';
}
export function updateCartQty(partId: number, qty: number) {
    const cart = getCart()
        .map((l) => (l.part_id === partId ? { ...l, qty: Math.max(0, Math.min(qty, l.stock_qty || qty)) } : l))
        .filter((l) => l.qty > 0);
    setCart(cart);
}
export function removeFromCart(partId: number) { setCart(getCart().filter((l) => l.part_id !== partId)); }
export function clearCart() { setCart([]); }
export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.qty, 0);

export interface CartTotals { subtotal: number; gst: number; itemsTotal: number; delivery: number; total: number; freeDelivery: boolean }
export function cartTotals(lines: CartLine[], fulfillment: 'pickup' | 'delivery', cfg: DeliveryConfig): CartTotals {
    let subtotal = 0; let gst = 0;
    for (const l of lines) {
        const sub = Math.round(l.qty * l.selling_price * 100) / 100;
        subtotal += sub;
        gst += Math.round(sub * l.gst_percent) / 100;
    }
    subtotal = Math.round(subtotal * 100) / 100;
    gst = Math.round(gst * 100) / 100;
    const itemsTotal = Math.round((subtotal + gst) * 100) / 100;
    const delivery = fulfillment === 'delivery' ? (itemsTotal >= cfg.free_above ? 0 : cfg.charge) : 0;
    return { subtotal, gst, itemsTotal, delivery, total: Math.round((itemsTotal + delivery) * 100) / 100,
        freeDelivery: fulfillment === 'delivery' && delivery === 0 && lines.length > 0 };
}
