'use client';
import 'leaflet/dist/leaflet.css';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { Map as LMap, LayerGroup } from 'leaflet';
import type { Post } from '@xiu/core';
import { Shell } from '@/components/Shell';
import { MAP_PLACES, mapPosts } from '@/lib/more';

export default function SignMapPage() {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const map = useRef<LMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [sel, setSel] = useState<Post | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const L = (await import('leaflet')).default;
      if (!alive || !node || map.current) return;
      const start = MAP_PLACES[0];
      const m = L.map(node, { zoomControl: true }).setView([start.lat, start.lng], start.zoom);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(m);
      map.current = m;
      layer.current = L.layerGroup().addTo(m);
      const refresh = async () => {
        const b = m.getBounds();
        const list = await mapPosts({ s: b.getSouth(), w: b.getWest(), n: b.getNorth(), e: b.getEast() });
        if (!alive) return;
        setPosts(list);
        layer.current!.clearLayers();
        for (const p of list) {
          if (p.lat == null || p.lng == null) continue;
          const icon = L.divIcon({
            className: '',
            html: `<div style="width:38px;height:38px;border-radius:10px;background:#B8372B;color:#fff6ee;display:flex;align-items:center;justify-content:center;font-size:20px;box-shadow:0 4px 10px rgba(0,0,0,.25);border:2px solid #fff6ee;font-family:serif">${(p.tags?.[0] ?? p.hanzi ?? '字')}</div>`,
            iconSize: [38, 38], iconAnchor: [19, 19],
          });
          L.marker([p.lat, p.lng], { icon }).addTo(layer.current!).on('click', () => setSel(p));
        }
      };
      m.on('moveend', refresh);
      refresh();
    })();
    return () => { alive = false; map.current?.remove(); map.current = null; };
  }, [node]);

  function go(p: (typeof MAP_PLACES)[number]) { map.current?.setView([p.lat, p.lng], p.zoom); }

  return (
    <Shell>
      <div className="col" style={{ gap: 12 }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div className="col" style={{ gap: 2 }}>
            <h1 style={{ margin: 0 }}>Bản đồ chữ</h1>
            <span className="muted">Chữ Hán thật trên phố Việt Nam: biển hiệu, câu đối, thực đơn. Chụp, ghim, học.</span>
          </div>
          <Link className="btn btn-primary" href="/cau-nho/viet?kind=photo&ghim=1">Ghim biển hiệu</Link>
        </div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {MAP_PLACES.map((p) => <button key={p.name} className="chip" onClick={() => go(p)} style={{ cursor: 'pointer', border: 0 }}>{p.name}</button>)}
          <button className="chip" style={{ cursor: 'pointer', border: 0 }} onClick={() => navigator.geolocation?.getCurrentPosition((g) => map.current?.setView([g.coords.latitude, g.coords.longitude], 16))}>Gần tôi</button>
        </div>
        <div className="row" style={{ gap: 16, alignItems: 'stretch', flexWrap: 'wrap' }}>
          <div ref={setNode} style={{ flex: '1 1 520px', height: 560, borderRadius: 16, overflow: 'hidden', zIndex: 0 }} />
          <div className="col" style={{ flex: '0 1 320px', gap: 10, maxHeight: 560, overflowY: 'auto' }}>
            {sel ? <Spot post={sel} onClose={() => setSel(null)} /> : (
              <>
                <b>{posts.length} biển hiệu trong khung nhìn</b>
                {posts.slice(0, 30).map((p) => (
                  <button key={p.id} className="box row" onClick={() => { setSel(p); if (p.lat && p.lng) map.current?.setView([p.lat, p.lng], 17); }} style={{ padding: 10, gap: 10, textAlign: 'left', border: 0, cursor: 'pointer' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {p.media?.[0]?.url && <img src={p.media[0].url} alt="" style={{ width: 56, height: 56, borderRadius: 10, objectFit: 'cover' }} />}
                    <div className="col" style={{ gap: 2 }}>
                      <b className="han">{p.tags?.join('') || p.hanzi}</b>
                      <span className="muted" style={{ fontSize: 13 }}>{p.place ?? p.city ?? ''}</span>
                    </div>
                  </button>
                ))}
                {!posts.length && <p className="muted">Chưa có ai ghim ở đây. Bạn là người đầu tiên?</p>}
              </>
            )}
          </div>
        </div>
      </div>
    </Shell>
  );
}

function Spot({ post, onClose }: { post: Post; onClose: () => void }) {
  return (
    <div className="box col rise" style={{ padding: 14, gap: 10 }}>
      <button className="btn btn-soft" onClick={onClose} style={{ alignSelf: 'flex-start' }}>← Danh sách</button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {post.media?.map((m) => <img key={m.url} src={m.url} alt={m.caption ?? ''} style={{ width: '100%', borderRadius: 12 }} />)}
      <b>{post.place ?? 'Biển hiệu'}{post.city ? `, ${post.city}` : ''}</b>
      {post.body && <p style={{ margin: 0 }}>{post.body}</p>}
      {!!post.tags?.length && (
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {post.tags.map((h) => <Link key={h} href={`/hoc/${encodeURIComponent(h)}`} className="chip han" style={{ fontSize: 20 }}>{h}</Link>)}
        </div>
      )}
      <Link href={`/cau-nho/${post.id}`} className="btn btn-dark">♥ {post.like_count} · Xem bài</Link>
    </div>
  );
}
