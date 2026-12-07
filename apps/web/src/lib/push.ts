import 'server-only';
import { rpc, SERVER_SECRET } from './server';

export interface PushMsg { to: string; title: string; body: string; data?: Record<string, string> }

/** Sends through the Expo push service in batches of 100 and drops tokens Expo reports as gone. */
export async function sendExpoPush(msgs: PushMsg[]): Promise<{ sent: number; dropped: number }> {
  let sent = 0; const dead: string[] = [];
  for (let i = 0; i < msgs.length; i += 100) {
    const batch = msgs.slice(i, i + 100).map((m) => ({ ...m, sound: 'default', channelId: 'default' }));
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(process.env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` } : {}) },
      body: JSON.stringify(batch),
    });
    const out = await res.json().catch(() => null) as { data?: { status: string; details?: { error?: string } }[] } | null;
    out?.data?.forEach((t, k) => {
      if (t.status === 'ok') sent++;
      else if (t.details?.error === 'DeviceNotRegistered') dead.push(batch[k].to);
    });
  }
  if (dead.length) await rpc('drop_push_tokens', { p_secret: SERVER_SECRET, p_tokens: dead });
  return { sent, dropped: dead.length };
}
