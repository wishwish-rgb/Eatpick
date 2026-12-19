export type OSMPlaceType = "restaurant" | "convenience_store";

export type OSMPlace = {
  id: string;
  name: string;
  address?: string;
  lat?: number;
  lng?: number;
  openingHours?: string;
  cuisine?: string;
  phone?: string;
  website?: string;
  distanceM?: number;
  mapsUrl: string;
};

type PhotonFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_type?: "N" | "W" | "R";
    osm_id?: number;
    name?: string;
    postcode?: string;
    city?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    locality?: string;
    extra?: Record<string, string>;
  };
};

type GeocodeResult = {
  lat: string;
  lon: string;
  display_name: string;
};

export class PlacesServiceError extends Error {
  constructor(
    message: string,
    readonly code = "PLACES_UPSTREAM_ERROR",
    readonly status = 502,
  ) {
    super(message);
    this.name = "PlacesServiceError";
  }
}

const searchCache = new Map<string, { expires: number; value: OSMPlace[] }>();
const detailCache = new Map<string, { expires: number; value: OSMPlace }>();
const geocodeCache = new Map<
  string,
  {
    expires: number;
    value: { lat: number; lng: number; address: string } | null;
  }
>();
let nominatimQueue: Promise<void> = Promise.resolve();
const SEARCH_CACHE_MS = 60_000;
const DETAIL_CACHE_MS = 10 * 60_000;
const GEOCODE_CACHE_MS = 10 * 60_000;
const MAX_CACHE_ITEMS = 100;
let lastNominatimRequestAt = 0;

function cacheSet<T>(
  cache: Map<string, { expires: number; value: unknown }>,
  key: string,
  value: T,
  ttl: number,
) {
  if (cache.size >= MAX_CACHE_ITEMS) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { expires: Date.now() + ttl, value });
}

function cacheGet<T>(
  cache: Map<string, { expires: number; value: unknown }>,
  key: string,
): T | undefined {
  const item = cache.get(key);
  if (!item) return undefined;
  if (item.expires <= Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return item.value as T;
}

function mapFeature(
  feature: PhotonFeature,
  origin?: { lat: number; lng: number },
): OSMPlace {
  const properties = feature.properties ?? {};
  const coordinates = feature.geometry?.coordinates;
  const lng = coordinates?.[0];
  const lat = coordinates?.[1];
  const type =
    properties.osm_type === "W"
      ? "way"
      : properties.osm_type === "R"
        ? "relation"
        : "node";
  const id = `${type}:${properties.osm_id ?? "unknown"}`;
  const extra = properties.extra ?? {};
  const street = [properties.street, properties.housenumber]
    .filter(Boolean)
    .join(" ");
  const address = [
    properties.postcode,
    properties.city ?? properties.district ?? properties.locality,
    street,
  ]
    .filter(Boolean)
    .join(" ");
  const hasCoordinates = Number.isFinite(lat) && Number.isFinite(lng);
  const website = extra.website ?? extra["contact:website"];
  return {
    id,
    name: properties.name ?? "이름이 등록되지 않은 장소",
    address: address || undefined,
    lat: hasCoordinates ? lat : undefined,
    lng: hasCoordinates ? lng : undefined,
    openingHours: extra.opening_hours,
    cuisine: extra.cuisine,
    phone: extra.phone ?? extra["contact:phone"],
    website: website && /^https?:\/\//i.test(website) ? website : undefined,
    distanceM:
      hasCoordinates && origin
        ? Math.round(distanceBetween(origin, { lat: lat!, lng: lng! }))
        : undefined,
    mapsUrl: `https://www.openstreetmap.org/${type}/${properties.osm_id ?? ""}`,
  };
}

export function distanceBetween(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
) {
  const radians = (degree: number) => (degree * Math.PI) / 180;
  const lat1 = radians(from.lat);
  const lat2 = radians(to.lat);
  const dLat = lat2 - lat1;
  const dLng = radians(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function fetchJson<T>(url: string, timeout = 10_000): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        Accept: "application/json",
        ...(typeof document === "undefined"
          ? { "User-Agent": "Pyeontem/1.0 (Korean food finder)" }
          : {}),
      },
      signal: AbortSignal.timeout(timeout),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new PlacesServiceError(
        "공개 지도 서버의 응답이 늦어요. 잠시 후 다시 검색해 주세요.",
        "PLACES_TIMEOUT",
        504,
      );
    }
    throw new PlacesServiceError(
      "공개 지도 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.",
    );
  }
  if (
    response.status === 429 ||
    response.status === 503 ||
    response.status === 509
  ) {
    throw new PlacesServiceError(
      "공개 지도 서비스의 요청이 잠시 많아요. 잠시 뒤 다시 시도해 주세요.",
      "PLACES_RATE_LIMITED",
      503,
    );
  }
  if (!response.ok) {
    throw new PlacesServiceError(
      "공개 지도 서비스에서 장소를 가져오지 못했어요. 잠시 후 다시 시도해 주세요.",
    );
  }
  try {
    return (await response.json()) as T;
  } catch {
    throw new PlacesServiceError(
      "공개 지도 서비스의 응답을 읽지 못했어요. 잠시 후 다시 시도해 주세요.",
    );
  }
}

export async function geocodeAddress(address: string) {
  const query = address.trim();
  if (query.length < 2 || query.length > 120) {
    throw new PlacesServiceError(
      "주소나 장소 이름을 2~120자로 입력해 주세요.",
      "INVALID_ADDRESS",
      400,
    );
  }
  const key = query.toLocaleLowerCase("ko-KR");
  const cached = cacheGet<{
    lat: number;
    lng: number;
    address: string;
  } | null>(geocodeCache, key);
  if (cached !== undefined) return cached;

  let resultPromise!: Promise<{
    lat: number;
    lng: number;
    address: string;
  } | null>;
  const queued = nominatimQueue.then(async () => {
    const wait = Math.max(0, lastNominatimRequestAt + 1000 - Date.now());
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    lastNominatimRequestAt = Date.now();
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("limit", "1");
    url.searchParams.set("accept-language", "ko");
    url.searchParams.set("q", query);
    const results = await fetchJson<GeocodeResult[]>(url.toString());
    const first = results[0];
    resultPromise = Promise.resolve(
      first
        ? {
            lat: Number(first.lat),
            lng: Number(first.lon),
            address: first.display_name,
          }
        : null,
    );
  });
  nominatimQueue = queued.then(
    () => undefined,
    () => undefined,
  );
  await queued;
  const result = await resultPromise;
  cacheSet(geocodeCache, key, result, GEOCODE_CACHE_MS);
  return result;
}

function prioritizeMenu(places: OSMPlace[], menu: string) {
  const normalizedMenu = menu.trim().toLocaleLowerCase("ko-KR");
  return [...places].sort((a, b) => {
    const aMatches = normalizedMenu
      ? `${a.name} ${a.cuisine ?? ""}`
          .toLocaleLowerCase("ko-KR")
          .includes(normalizedMenu)
      : false;
    const bMatches = normalizedMenu
      ? `${b.name} ${b.cuisine ?? ""}`
          .toLocaleLowerCase("ko-KR")
          .includes(normalizedMenu)
      : false;
    return (
      Number(bMatches) - Number(aMatches) ||
      (a.distanceM ?? Infinity) - (b.distanceM ?? Infinity)
    );
  });
}

export async function searchNearbyPlaces(
  lat: number,
  lng: number,
  type: OSMPlaceType,
  menu = "",
) {
  const cacheKey = `${lat.toFixed(4)}:${lng.toFixed(4)}:${type}:${menu
    .trim()
    .toLocaleLowerCase("ko-KR")}`;
  const cached = cacheGet<OSMPlace[]>(searchCache, cacheKey);
  if (cached) return prioritizeMenu(cached, menu);

  const origin = { lat, lng };
  let features: PhotonFeature[] = [];
  if (type === "restaurant" && menu.trim()) {
    const textSearch = new URL("https://photon.komoot.io/api");
    textSearch.searchParams.set("q", menu.trim());
    textSearch.searchParams.set("osm_tag", "amenity:restaurant");
    textSearch.searchParams.set("lat", String(lat));
    textSearch.searchParams.set("lon", String(lng));
    textSearch.searchParams.set("zoom", "16");
    textSearch.searchParams.set("limit", "35");
    const latitudeDelta = 1800 / 111_320;
    const longitudeDelta = 1800 / (111_320 * Math.cos((lat * Math.PI) / 180));
    textSearch.searchParams.set(
      "bbox",
      [
        lng - longitudeDelta,
        lat - latitudeDelta,
        lng + longitudeDelta,
        lat + latitudeDelta,
      ].join(","),
    );
    const data = await fetchJson<{ features?: PhotonFeature[] }>(
      textSearch.toString(),
    );
    features = (data.features ?? []).filter((feature) => {
      const coordinates = feature.geometry?.coordinates;
      return (
        coordinates?.length === 2 &&
        Number.isFinite(coordinates[0]) &&
        Number.isFinite(coordinates[1]) &&
        distanceBetween(origin, {
          lat: coordinates[1],
          lng: coordinates[0],
        }) <= 1800
      );
    });
  }
  if (!features.length) {
    const nearby = new URL("https://photon.komoot.io/reverse");
    nearby.searchParams.set("lat", String(lat));
    nearby.searchParams.set("lon", String(lng));
    nearby.searchParams.set("radius", "1.8");
    nearby.searchParams.set("limit", "35");
    nearby.searchParams.set(
      "osm_tag",
      type === "convenience_store" ? "shop:convenience" : "amenity:restaurant",
    );
    const data = await fetchJson<{ features?: PhotonFeature[] }>(
      nearby.toString(),
    );
    features = data.features ?? [];
  }
  const places = features
    .map((feature) => mapFeature(feature, origin))
    .filter((place) => place.lat !== undefined && place.lng !== undefined)
    .sort((a, b) => (a.distanceM ?? Infinity) - (b.distanceM ?? Infinity))
    .slice(0, 35);
  cacheSet(searchCache, cacheKey, places, SEARCH_CACHE_MS);
  places.forEach((place) => {
    cacheSet(detailCache, place.id, place, DETAIL_CACHE_MS);
  });
  return prioritizeMenu(places, menu);
}

export async function getPlaceDetails(id: string) {
  const cached = cacheGet<OSMPlace>(detailCache, id);
  if (cached) return cached;
  if (!/^(node|way|relation):(\d{1,14})$/.test(id)) {
    throw new PlacesServiceError(
      "장소 ID가 올바르지 않아요.",
      "INVALID_PLACE_ID",
      400,
    );
  }
  throw new PlacesServiceError(
    "검색 결과에서 장소를 다시 선택해 주세요.",
    "PLACE_NOT_FOUND",
    404,
  );
}
