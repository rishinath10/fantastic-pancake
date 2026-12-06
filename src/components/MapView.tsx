import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export interface MapPoint { id: string; lat: number; lng: number; label: string; href?: string }

/** OpenStreetMap with price-pill markers. */
export default function MapView({ points, activeId, onSelect, zoom }: {
  points: MapPoint[]; activeId?: string | null; onSelect?: (id: string) => void; zoom?: number;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = L.map(el.current, { scrollWheelZoom: false, zoomControl: true }).setView([3.6, 101.9], 6);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    const ro = new ResizeObserver(() => map.current?.invalidateSize());
    ro.observe(el.current);
    return () => { ro.disconnect(); map.current?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    if (!map.current || !layer.current) return;
    layer.current.clearLayers();
    for (const p of points) {
      const active = p.id === activeId;
      const icon = L.divIcon({
        className: "",
        html: `<div style="transform:translate(-50%,-50%);white-space:nowrap;display:inline-block;padding:4px 10px;border-radius:999px;font:700 13px 'DM Sans',sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.25);background:${active ? "#0e2a2b" : "#fff"};color:${active ? "#fff" : "#0e2a2b"};border:1px solid rgba(0,0,0,.12)">${p.label.replace(/[<>&]/g, "")}</div>`,
        iconSize: [0, 0],
      });
      const m = L.marker([p.lat, p.lng], { icon, zIndexOffset: active ? 1000 : 0 }).addTo(layer.current);
      if (onSelect) m.on("click", () => onSelect(p.id));
    }
  }, [points, activeId, onSelect]);

  // Fit the view only when the set of points changes (not on hover)
  useEffect(() => {
    if (!map.current) return;
    if (points.length === 1) map.current.setView([points[0].lat, points[0].lng], zoom ?? 13);
    else if (points.length > 1) map.current.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [50, 50], maxZoom: 12 });
  }, [points, zoom]);

  return <div ref={el} className="h-full min-h-[300px] w-full rounded-2xl" />;
}
