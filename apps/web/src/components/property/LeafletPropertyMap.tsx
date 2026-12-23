'use client';

import 'leaflet/dist/leaflet.css';
import { MapPin } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface LeafletPropertyMapProps {
  lat: number;
  lng: number;
  name: string;
  addressLine: string;
}

export function LeafletPropertyMap({ lat, lng, name, addressLine }: LeafletPropertyMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [mapFailed, setMapFailed] = useState(!Number.isFinite(lat) || !Number.isFinite(lng));

  useEffect(() => {
    if (mapFailed || !containerRef.current) return;
    let disposed = false;
    let mapInstance: { remove: () => void } | null = null;

    import('leaflet')
      .then((L) => {
        if (disposed || !containerRef.current) return;
        const map = L.map(containerRef.current, { scrollWheelZoom: false }).setView([lat, lng], 14);
        mapInstance = map;

        const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19,
        });
        tileLayer.on('tileerror', () => {
          if (!disposed) setMapFailed(true);
        });
        tileLayer.addTo(map);

        L.circleMarker([lat, lng], {
          radius: 9,
          color: '#FFFFFF',
          weight: 2,
          fillColor: '#EA580C',
          fillOpacity: 1,
        })
          .addTo(map)
          .bindPopup(name);
      })
      .catch(() => {
        if (!disposed) setMapFailed(true);
      });

    return () => {
      disposed = true;
      if (mapInstance) mapInstance.remove();
    };
  }, [lat, lng, mapFailed, name]);

  if (mapFailed) {
    return (
      <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-4">
        <p className="flex items-center gap-1.5 text-sm font-bold text-[var(--color-ink)]">
          <MapPin className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
          <span>{name}</span>
        </p>
        <p className="mt-1 text-xs text-[var(--color-ink-muted)]">{addressLine}</p>
        <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
          Coordinates: {lat.toFixed(4)}, {lng.toFixed(4)}
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--color-card-border)] bg-white">
      <div ref={containerRef} className="h-64 w-full" aria-label={`Map showing ${name}`} />
      <p className="border-t border-[var(--color-divider)] px-3 py-1.5 text-[11px] text-[var(--color-ink-muted)]">
        Map data &copy;{' '}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          OpenStreetMap contributors
        </a>
      </p>
    </div>
  );
}
