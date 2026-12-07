/** Por qué un pago quedó en revisión (`review_reason` del servidor). */
export const MOTIVOS: Record<string, string> = {
  amount_mismatch: 'El monto recibido no coincide con el cobrado.',
  qr_paid_twice: 'El mismo QR se pagó dos veces.',
  exceeds_balance: 'El pago supera el saldo pendiente (posible pago doble).',
  paid_after_cancel: 'Se pagó después de cancelar la venta.',
  insufficient_stock: 'Se pagó, pero no había existencias suficientes.',
  printed_qr_inactive: 'Se pagó un QR impreso que ya estaba desactivado.',
}
