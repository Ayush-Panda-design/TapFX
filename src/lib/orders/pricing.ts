import { DELIVERY_CHARGE, type Product } from "@/lib/catalog";

export type Quote = { unitPrice: number; mrp: number; quantity: number; subtotal: number; deliveryCharge: number; total: number };

/** Always computed on the server from the catalogue: the browser only ever displays it. */
export function quote(product: Product, quantity: number): Quote {
  const subtotal = product.offerPrice * quantity;
  return { unitPrice: product.offerPrice, mrp: product.price, quantity, subtotal, deliveryCharge: DELIVERY_CHARGE, total: subtotal + DELIVERY_CHARGE };
}
