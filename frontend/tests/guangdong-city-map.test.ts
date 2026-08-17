import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { GuangdongCitySpec } from "../lib/api";
import {
  assertGeoFeaturesMatchCities,
  buildGuangdongCityMapRows,
} from "../lib/data-center/guangdong-city-map";

const geojson = JSON.parse(
  readFileSync(join(process.cwd(), "public", "geo", "guangdong-prefecture-cities.geojson"), "utf8"),
) as { features: Array<{ properties?: Record<string, unknown>; geometry?: { type?: string } }> };

const CITIES: GuangdongCitySpec[] = [
  ["440100", "广州", "广州市"], ["440200", "韶关", "韶关市"], ["440300", "深圳", "深圳市"],
  ["440400", "珠海", "珠海市"], ["440500", "汕头", "汕头市"], ["440600", "佛山", "佛山市"],
  ["440700", "江门", "江门市"], ["440800", "湛江", "湛江市"], ["440900", "茂名", "茂名市"],
  ["441200", "肇庆", "肇庆市"], ["441300", "惠州", "惠州市"], ["441400", "梅州", "梅州市"],
  ["441500", "汕尾", "汕尾市"], ["441600", "河源", "河源市"], ["441700", "阳江", "阳江市"],
  ["441800", "清远", "清远市"], ["441900", "东莞", "东莞市"], ["442000", "中山", "中山市"],
  ["445100", "潮州", "潮州市"], ["445200", "揭阳", "揭阳市"], ["445300", "云浮", "云浮市"],
].map(([code, name, display_name]) => ({ code, name, display_name }));

describe("Guangdong prefecture GeoJSON", () => {
  it("requires exactly one licensed boundary for every registered Guangdong city", () => {
    expect(geojson.features).toHaveLength(21);
    expect(() => assertGeoFeaturesMatchCities(CITIES, geojson.features)).not.toThrow();
  });

  it("rejects a registry or boundary asset that cannot provide exactly 21 unique city regions", () => {
    const wrongGeometry = { ...geojson.features[0], geometry: { ...geojson.features[0].geometry, type: "Polygon" } };
    expect(() => assertGeoFeaturesMatchCities(CITIES.slice(0, 20), geojson.features)).toThrow("广东城市注册表必须包含 21 个唯一城市代码");
    expect(() => assertGeoFeaturesMatchCities(CITIES, [wrongGeometry, ...geojson.features.slice(1)])).toThrow("广东地图边界必须全部为坐标有效的 MultiPolygon");
    const wrongCoordinates = { ...geojson.features[0], geometry: { ...geojson.features[0].geometry, coordinates: [] } };
    expect(() => assertGeoFeaturesMatchCities(CITIES, [wrongCoordinates, ...geojson.features.slice(1)])).toThrow("广东地图边界必须全部为坐标有效的 MultiPolygon");
  });
});

describe("Guangdong city Top N coverage", () => {
  it("keeps cities absent from Top N unavailable rather than representing them as zero", () => {
    const cities = buildGuangdongCityMapRows(CITIES, [
      { label: "深圳市", value: 12 },
      { label: "佛山市", value: 9 },
    ]);

    expect(cities).toHaveLength(21);
    expect(cities.find((city) => city.code === "440300")).toMatchObject({
      availability: "available",
      value: 12,
    });
    expect(cities.find((city) => city.code === "440100")).toMatchObject({
      availability: "unavailable",
      value: null,
    });
  });

  it("rejects duplicate rows for a registered city rather than summing them", () => {
    expect(() => buildGuangdongCityMapRows(CITIES, [
      { label: "深圳市", value: 12 },
      { label: "深圳市", value: 4 },
    ])).toThrow("城市数据包含重复行政区划码");
  });

  it("rejects an unregistered returned label rather than recasting it as unavailable", () => {
    expect(() => buildGuangdongCityMapRows(CITIES, [
      { label: "未知城市", value: 12 },
    ])).toThrow("城市数据包含未登记城市标签");
  });
});
