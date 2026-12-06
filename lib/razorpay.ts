import crypto from 'node:crypto';

export const RZP_KEY_ID = process.env.RAZORPAY_KEY_ID || '';
const RZP_SECRET = process.env.RAZORPAY_KEY_SECRET || '';
export const SUPABASE_SECRET = process.env.SUPABASE_SECRET_KEY || '';
export const paymentsEnabled = () => !!(RZP_KEY_ID && RZP_SECRET && SUPABASE_SECRET);

const auth = () => 'Basic ' + Buffer.from(`${RZP_KEY_ID}:${RZP_SECRET}`).toString('base64');

export async function rzp(path: string, init?: { method?: string; body?: unknown }) {
  const r = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: init?.method || 'GET',
    headers: { authorization: auth(), 'content-type': 'application/json' },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    cache: 'no-store',
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j?.error?.description || `Razorpay error ${r.status}`);
  return j;
}

/** Razorpay signs "order_id|payment_id" with your key secret (HMAC-SHA256). */
export function validSignature(orderId: string, paymentId: string, signature: string): boolean {
  const expected = crypto.createHmac('sha256', RZP_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const isUuid = (s: unknown) => typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
