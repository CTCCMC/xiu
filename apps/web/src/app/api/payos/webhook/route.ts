import { NextResponse } from 'next/server';
import { payosVerify, rpc, SERVER_SECRET } from '@/lib/server';

interface Order { id: string | null; amount_vnd: number }

/** PayOS calls this after a payment. We verify the signature, then mark the order paid in Postgres. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body?.data || !body?.signature) return NextResponse.json({ ok: false }, { status: 400 });
  if (!payosVerify(body.data, body.signature)) return NextResponse.json({ ok: false, error: 'bad signature' }, { status: 401 });
  // PayOS sends a test webhook with orderCode 123 when the URL is registered.
  if (body.data.orderCode === 123) return NextResponse.json({ ok: true });
  if (body.code !== '00' || !body.success) return NextResponse.json({ ok: true, ignored: true });
  try {
    const order = await rpc<Order>('order_by_code', { p_secret: SERVER_SECRET, p_code: body.data.orderCode });
    if (!order?.id) return NextResponse.json({ ok: false, error: 'order not found' }, { status: 404 });
    const result = await rpc<string>('confirm_order', { p_secret: SERVER_SECRET, p_order: order.id, p_provider_ref: String(body.data.reference ?? body.data.paymentLinkId ?? ''), p_amount: Number(body.data.amount) });
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : 'error' }, { status: 500 });
  }
}
