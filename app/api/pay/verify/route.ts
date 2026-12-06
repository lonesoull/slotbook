import { serverClient } from '@/lib/supabase';
import { SUPABASE_SECRET, isUuid, paymentsEnabled, rzp, validSignature } from '@/lib/razorpay';

export const runtime = 'nodejs';

/** Verify Razorpay's signature, double-check the order, then mark the invoice paid. */
export async function POST(req: Request) {
  if (!paymentsEnabled()) return Response.json({ error: 'Payments not configured.' }, { status: 501 });
  const b = await req.json().catch(() => ({}));
  const { token, razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: sig } = b;
  if (!isUuid(token) || !orderId || !paymentId || !sig) return Response.json({ error: 'Missing payment details.' }, { status: 400 });
  if (!validSignature(orderId, paymentId, sig)) return Response.json({ error: 'Payment signature is not valid.' }, { status: 400 });
  try {
    const order = await rzp(`/orders/${encodeURIComponent(orderId)}`);
    const { data: inv } = await serverClient().rpc('get_public_invoice', { p_token: token });
    if (!inv || order.notes?.token !== token || order.amount !== Math.round(Number(inv.total) * 100)) {
      return Response.json({ error: 'Payment does not match this invoice.' }, { status: 400 });
    }
    const admin = serverClient(SUPABASE_SECRET);
    const { error } = await admin.from('invoices').update({ status: 'paid', payment_ref: paymentId })
      .eq('public_token', token).eq('status', 'sent');
    if (error) throw error;
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
