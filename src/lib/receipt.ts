// Which orders get a printable receipt (same rule as the customer's PDF invoice), and where it lives.
export const RECEIPT_PAYMENT_STATUSES = ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"];
export const hasReceipt = (paymentStatus: string) => RECEIPT_PAYMENT_STATUSES.includes(paymentStatus);
export const receiptHref = (orderNumber: string) => `/admin/orders/${encodeURIComponent(orderNumber)}/receipt`;
