import type { DashboardQueryRow, GuangdongCitySpec } from "../api";

type GeoFeature = {
  properties?: Record<string, unknown>;
  geometry?: { type?: string; coordinates?: unknown };
};

export type CityDataAvailability = "available" | "unavailable";

export type GuangdongCityMapRow = {
  code: string;
  name: string;
  displayName: string;
  availability: CityDataAvailability;
  value: number | null;
};

function isFinitePosition(position: unknown): boolean {
  return Array.isArray(position)
    && position.length >= 2
    && typeof position[0] === "number"
    && Number.isFinite(position[0])
    && typeof position[1] === "number"
    && Number.isFinite(position[1]);
}

function isValidMultiPolygon(coordinates: unknown): boolean {
  return Array.isArray(coordinates)
    && coordinates.length > 0
    && coordinates.every((polygon) => Array.isArray(polygon)
      && polygon.length > 0
      && polygon.every((ring) => Array.isArray(ring)
        && ring.length >= 4
        && ring.every(isFinitePosition)));
}

export function assertGeoFeaturesMatchCities(
  cities: GuangdongCitySpec[],
  features: GeoFeature[],
): void {
  const codes = features.map((feature) => String(feature.properties?.adcode ?? ""));
  const expectedCodes = cities.map((city) => city.code);

  if (expectedCodes.length !== 21 || new Set(expectedCodes).size !== 21 || expectedCodes.some((code) => !/^44\d{4}$/.test(code))) {
    throw new Error("广东城市注册表必须包含 21 个唯一城市代码");
  }

  if (codes.length !== 21 || new Set(codes).size !== 21) {
    throw new Error("广东地图边界必须包含 21 个唯一城市代码");
  }

  if (features.some((feature) => feature.geometry?.type !== "MultiPolygon" || !isValidMultiPolygon(feature.geometry.coordinates))) {
    throw new Error("广东地图边界必须全部为坐标有效的 MultiPolygon");
  }

  if (expectedCodes.some((code) => !codes.includes(code))) {
    throw new Error("广东地图边界与城市注册表不一致");
  }
}

export function buildGuangdongCityMapRows(
  cities: GuangdongCitySpec[],
  rows: DashboardQueryRow[],
): GuangdongCityMapRow[] {
  const values = new Map<string, number>();

  for (const row of rows) {
    const city = cities.find((candidate) => (
      row.label === candidate.name || row.label === candidate.display_name
    ));

    if (!city) throw new Error("城市数据包含未登记城市标签");

    if (typeof row.value !== "number" || !Number.isFinite(row.value) || row.value < 0) {
      throw new Error("城市数据值必须是非负有限数");
    }

    if (values.has(city.code)) {
      throw new Error("城市数据包含重复行政区划码");
    }

    values.set(city.code, row.value);
  }

  return cities.map((city) => {
    const value = values.get(city.code);
    return value === undefined
      ? { code: city.code, name: city.name, displayName: city.display_name, availability: "unavailable", value: null }
      : { code: city.code, name: city.name, displayName: city.display_name, availability: "available", value };
  });
}
