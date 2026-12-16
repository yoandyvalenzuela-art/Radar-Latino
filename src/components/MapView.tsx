"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

/** Mapa con teselas de OpenStreetMap (atribución obligatoria, visible). */
export function MapView({ lat, lng, label }: { lat: number; lng: number; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: import("leaflet").Map | undefined;
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !ref.current) return;
      map = L.map(ref.current, { scrollWheelZoom: false }).setView([lat, lng], 15);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      L.circleMarker([lat, lng], { radius: 10, color: "#a3411f", fillColor: "#c4532d", fillOpacity: 0.9, weight: 3 })
        .addTo(map)
        .bindTooltip(label);
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [lat, lng, label]);
  return <div ref={ref} className="h-72 w-full overflow-hidden rounded-3xl ring-1 ring-sand" role="img" aria-label={label} />;
}
