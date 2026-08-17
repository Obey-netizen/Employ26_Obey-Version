"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import type { GuangdongCityMapRow } from "../../lib/data-center/guangdong-city-map";

type Position = number[];
type PolygonCoordinates = Position[][];
type CityGeometry = {
  type: "Polygon" | "MultiPolygon";
  coordinates: PolygonCoordinates | PolygonCoordinates[];
};
type CityFeature = {
  properties?: { adcode?: string | number };
  geometry: CityGeometry;
};

export type GuangdongCityGeoJson = { features: CityFeature[] };

type GuangdongCityMapProps = {
  cities: GuangdongCityMapRow[];
  geojson: GuangdongCityGeoJson;
  selectedCityCode: string | null;
  onCitySelect: (code: string) => void;
  isStale?: boolean;
};

type Bounds = { minLon: number; maxLon: number; minLat: number; maxLat: number };

function cityStatus(city: GuangdongCityMapRow, isStale: boolean): string {
  return city.availability === "available" ? `${isStale ? "上一次成功查询" : "当前查询"}有数据：${city.value?.toLocaleString("zh-CN")}` : "暂无数据";
}

function polygons(geometry: CityGeometry): PolygonCoordinates[] {
  return geometry.type === "Polygon"
    ? [geometry.coordinates as PolygonCoordinates]
    : geometry.coordinates as PolygonCoordinates[];
}

function bounds(features: CityFeature[]): Bounds {
  const positions = features.flatMap((feature) => polygons(feature.geometry).flatMap((polygon) => polygon.flat()));
  return positions.reduce<Bounds>((result, [lon, lat]) => ({
    minLon: Math.min(result.minLon, lon), maxLon: Math.max(result.maxLon, lon),
    minLat: Math.min(result.minLat, lat), maxLat: Math.max(result.maxLat, lat),
  }), { minLon: Infinity, maxLon: -Infinity, minLat: Infinity, maxLat: -Infinity });
}

function pathForGeometry(geometry: CityGeometry, extent: Bounds): string {
  const lonSpan = Math.max(extent.maxLon - extent.minLon, 0.0001);
  const latSpan = Math.max(extent.maxLat - extent.minLat, 0.0001);
  const project = ([lon = 0, lat = 0]: Position) => [20 + ((lon - extent.minLon) / lonSpan) * 960, 580 - ((lat - extent.minLat) / latSpan) * 540] as const;

  return polygons(geometry).map((polygon) => polygon.map((ring) => ring.map((position, index) => {
    const [x, y] = project(position);
    return `${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
  }).join(" ") + " Z").join(" ")).join(" ");
}

function mapFill(city: GuangdongCityMapRow, availableValues: number[]): string {
  if (city.availability === "unavailable") return "var(--studio-line-strong)";
  const minimum = Math.min(...availableValues);
  const maximum = Math.max(...availableValues);
  const ratio = maximum === minimum ? 0.65 : ((city.value ?? minimum) - minimum) / (maximum - minimum);
  return `color-mix(in srgb, var(--studio-sage-soft) ${Math.round((1 - ratio) * 50)}%, var(--studio-pine))`;
}

function useDesktopMapOpen(): boolean {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mediaQuery = window.matchMedia("(min-width: 720px)");
    const sync = () => setIsDesktop(mediaQuery.matches);
    sync();
    mediaQuery.addEventListener("change", sync);
    return () => mediaQuery.removeEventListener("change", sync);
  }, []);

  return isDesktop;
}

export function GuangdongCityMap({ cities, geojson, selectedCityCode, onCitySelect, isStale = false }: GuangdongCityMapProps) {
  const isDesktopMapOpen = useDesktopMapOpen();
  const cityByCode = new Map(cities.map((city) => [city.code, city]));
  const availableValues = cities.flatMap((city) => city.value === null ? [] : [city.value]);
  const extent = bounds(geojson.features);
  const selectedCity = cities.find((city) => city.code === selectedCityCode) ?? null;
  const availableCount = cities.filter((city) => city.availability === "available").length;

  function selectFromKey(event: KeyboardEvent<SVGGElement>, code: string) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onCitySelect(code);
    }
  }

  return <section className="guangdong-city-map" aria-label="广东城市数据地图">
    <header className="guangdong-city-map__header">
      <div><p className="eyebrow">广东城市分布</p><h3>招聘信息记录城市 Top N</h3></div>
      <p>{availableCount} 个城市有{isStale ? "上一次成功结果" : "当前数据"}，{cities.length - availableCount} 个城市暂无数据。</p>
    </header>

    {isStale ? <p className="guangdong-city-map__stale" role="status">正在显示上一次成功的城市 Top N 查询结果</p> : null}

    <p className="guangdong-city-map__notice">暂无数据（当前数据源未返回，不等于 0）</p>
    <div className="guangdong-city-map__legend" aria-label="地图图例">
      <span><i className="guangdong-city-map__legend-swatch guangdong-city-map__legend-swatch--low" />有数据：低值</span>
      <span><i className="guangdong-city-map__legend-swatch guangdong-city-map__legend-swatch--high" />有数据：高值</span>
      <span><i className="guangdong-city-map__legend-swatch guangdong-city-map__legend-swatch--unavailable" />暂无数据</span>
    </div>

    <details className="guangdong-city-map__details" open={isDesktopMapOpen}>
      <summary>展开广东 21 市行政边界图</summary>
      <div className="guangdong-city-map__canvas" aria-label="广东城市行政边界图">
      <svg viewBox="0 0 1000 600" role="img" aria-label="广东 21 市行政边界；可用城市列表或键盘选择城市查看详情">
        {geojson.features.map((feature) => {
          const code = String(feature.properties?.adcode ?? "");
          const city = cityByCode.get(code);
          if (!city) return null;
          const isSelected = city.code === selectedCityCode;
          return <g
            aria-label={`${city.displayName}：${cityStatus(city, isStale)}`}
            aria-pressed={isSelected}
            className={isSelected ? "is-selected" : undefined}
            key={city.code}
            onClick={() => onCitySelect(city.code)}
            onKeyDown={(event) => selectFromKey(event, city.code)}
            role="button"
            tabIndex={0}
          >
            <path d={pathForGeometry(feature.geometry, extent)} fill={mapFill(city, availableValues)} />
          </g>;
        })}
      </svg>
      </div>
    </details>

    {selectedCity ? <p className="guangdong-city-map__selection" role="status">当前选择：{selectedCity.displayName}（{cityStatus(selectedCity, isStale)}）</p> : null}

    <div className="guangdong-city-map__list" aria-label="广东城市列表">
      {cities.map((city) => <button aria-pressed={city.code === selectedCityCode} key={city.code} onClick={() => onCitySelect(city.code)} type="button">
        <span>{city.displayName}</span><small>{cityStatus(city, isStale)}</small>
      </button>)}
    </div>

    <div className="guangdong-city-map__table-wrap">
      <table aria-label="广东城市数据表">
        <caption>与地图一致的广东城市数据表</caption>
        <thead><tr><th scope="col">城市</th><th scope="col">{isStale ? "上一次成功查询数据" : "当前查询数据"}</th><th scope="col">状态</th></tr></thead>
        <tbody>{cities.map((city) => <tr key={city.code}><th scope="row">{city.displayName}</th><td>{city.value === null ? "暂无数据" : city.value.toLocaleString("zh-CN")}</td><td>{city.value === null ? "当前数据源未返回" : "有数据"}</td></tr>)}</tbody>
      </table>
    </div>
  </section>;
}
