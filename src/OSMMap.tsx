import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { OSMPlace } from "./places";

export default function OSMMap({
  center,
  places,
  selectedId,
  onSelect,
}: {
  center: { lat: number; lng: number };
  places: OSMPlace[];
  selectedId?: string;
  onSelect: (place: OSMPlace) => void;
}) {
  const elementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelect);
  const [tileError, setTileError] = useState(false);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!elementRef.current) return;
    const map = L.map(elementRef.current, {
      center: [center.lat, center.lng],
      zoom: 15,
      scrollWheelZoom: false,
      zoomControl: true,
      attributionControl: true,
      keyboard: true,
    });
    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);
    const tiles = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap 기여자</a>',
      },
    ).addTo(map);
    tiles.on("tileerror", () => setTileError(true));
    tiles.on("tileload", () => setTileError(false));
    const resize = window.setTimeout(() => map.invalidateSize(), 80);
    return () => {
      window.clearTimeout(resize);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const locations = [
      [center.lat, center.lng] as [number, number],
      ...places.flatMap((place) =>
        place.lat !== undefined && place.lng !== undefined
          ? [[place.lat, place.lng] as [number, number]]
          : [],
      ),
    ];
    if (locations.length > 1) {
      map.fitBounds(L.latLngBounds(locations), {
        padding: [24, 24],
        maxZoom: 15,
      });
    } else {
      map.setView([center.lat, center.lng], 15);
    }
    const resize = window.setTimeout(() => map.invalidateSize(), 60);
    return () => window.clearTimeout(resize);
  }, [center, places]);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    L.circleMarker([center.lat, center.lng], {
      radius: 9,
      color: "#ffffff",
      weight: 3,
      fillColor: "#9a5538",
      fillOpacity: 1,
    })
      .bindTooltip("내가 선택한 위치", { direction: "top" })
      .addTo(layer);
    places.forEach((place, index) => {
      if (place.lat === undefined || place.lng === undefined) return;
      const number = index + 1;
      const icon = L.divIcon({
        className: "hanipick-map-icon",
        html: `<span class="map-marker${place.id === selectedId ? " selected" : ""}">${number}</span>`,
        iconSize: [32, 38],
        iconAnchor: [16, 35],
      });
      L.marker([place.lat, place.lng], {
        icon,
        keyboard: true,
        title: place.name,
        alt: `${number}번 ${place.name}`,
      })
        .on("click", () => onSelectRef.current(place))
        .addTo(layer);
    });
  }, [center, places, selectedId]);

  return (
    <div className="map-wrap">
      <div
        ref={elementRef}
        className="leaflet-map"
        role="application"
        aria-label="OpenStreetMap 주변 지도. 방향키로 이동하고 더하기와 빼기 키로 확대하거나 축소할 수 있어요."
      />
      {tileError && (
        <div className="map-error" role="status">
          지도 타일을 불러오지 못했어요. 장소 목록과 OpenStreetMap 링크는 계속
          사용할 수 있어요.
        </div>
      )}
    </div>
  );
}
