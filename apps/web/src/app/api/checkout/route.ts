import { NextResponse } from 'next/server';
import { payosConfigured, payosCreateLink, rpc } from '@/lib/server';

interface Order { id: string; order_code: number; amount_vnd: number; product: string }

/**
 * Starts a web payment for a class or for Pro. The user's own token creates the order (RLS and price rules
 * live in Postgres), then PayOS returns a checkout link with a VietQR code.
 * Body: { kind: 'class', classId } | { kind: 'pro', product: 'pro_month' | 'pro_year' } | { kind: 'cosmetic', cosmeticId, giftTo?, note? }
 */
export async function POST(req: Request) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return NextResponse.json({ error: 'login required' }, { status: 401 });
  const body = await req.json();
  const origin = new URL(req.url).origin;
  try {
    const order = body.kind === 'pro'
      ? await rpc<Order>('create_pro_order', { p_product: body.product }, token)
      : body.kind === 'cosmetic'
      ? await rpc<Order>('create_cosmetic_order', { p_cosmetic: body.cosmeticId, p_to: body.giftTo ?? null, p_note: body.note ?? null }, token)
      : await rpc<Order>('create_order', { p_class: body.classId, p_channel: 'web', p_method: 'payos', p_ref: body.ref ?? null }, token);
    if (!payosConfigured()) {
      return NextResponse.json({ order, pending: true, message: 'Cổng thanh toán chưa được cấu hình (PAYOS_*).' });
    }
    const link = await payosCreateLink({
      orderCode: order.order_code,
      amount: order.amount_vnd,
      description: `XIU ${order.order_code}`,
      returnUrl: `${origin}/thanh-toan/xong?ma=${order.order_code}`,
      cancelUrl: `${origin}/thanh-toan/huy?ma=${order.order_code}`,
    });
    return NextResponse.json({ order, checkoutUrl: link.checkoutUrl, qrCode: link.qrCode });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'error' }, { status: 400 });
  }
}
