export type Business = {
  id: string; owner_id: string; name: string; slug: string; kind: string; timezone: string;
  currency: string; email: string | null; phone: string | null; address: string | null;
  tax_rate: number; tax_label: string; invoice_prefix: string; slot_step_min: number;
};
export type Service = { id: string; business_id: string; name: string; duration_min: number; price: number; active: boolean };
export type Hours = { business_id: string; weekday: number; open_time: string; close_time: string };
export type Client = { id: string; name: string; email: string; phone: string | null; created_at: string };
export type BookingStatus = 'confirmed' | 'completed' | 'cancelled' | 'no_show';
export type Booking = {
  id: string; starts_at: string; ends_at: string; price: number; status: BookingStatus; notes: string | null;
  service: { name: string } | null; client: { name: string; email: string; phone: string | null } | null;
  invoice: { id: string }[] | null;
};
export type InvoiceItem = { description: string; qty: number; unit_price: number };
export type Invoice = {
  id: string; number: string; issue_date: string; due_date: string; items: InvoiceItem[];
  tax_rate: number; subtotal: number; tax: number; total: number; currency: string;
  status: 'draft' | 'sent' | 'paid' | 'void'; public_token: string; paid_at: string | null; payment_ref: string | null;
  client: { name: string; email: string } | null;
};
