import { serverClient } from '@/lib/supabase';
import { RZP_KEY_ID, isUuid, paymentsEnabled, rzp } from '@/lib/razorpay';

export const runtime = 'nodejs';

/** Create a Razorpay order for an invoice. The amount always comes from the database, never from the browser. */
export async function POST(req: Request) {
  if (!paymentsEnabled()) return Response.json({ error: 'Online payment is not set up for this business.' }, { status: 501 });
  const { token } = await req.json().catch(() => ({}));
  if (!isUuid(token)) return Response.json({ error: 'Invalid invoice link.' }, { status: 400 });
  const { data: inv } = await serverClient().rpc('get_public_invoice', { p_token: token });
  if (!inv) return Response.json({ error: 'Invoice not found.' }, { status: 404 });
  if (inv.status !== 'sent') return Response.json({ error: 'This invoice is not open for payment.' }, { status: 400 });
  if (inv.currency !== 'INR') return Response.json({ error: 'Online payment is available for INR invoices only.' }, { status: 400 });
  try {
    const amount = Math.round(Number(inv.total) * 100);
    const order = await rzp('/orders', { method: 'POST', body: { amount, currency: 'INR', receipt: String(inv.number).slice(0, 40), notes: { token } } });
    return Response.json({
      order_id: order.id, amount, currency: 'INR', key_id: RZP_KEY_ID,
      name: inv.business.name, description: `Invoice ${inv.number}`,
      prefill: { name: inv.client?.name, email: inv.client?.email },
    });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
