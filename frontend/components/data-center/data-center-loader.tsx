"use client";

import { useEffect, useState } from "react";
import type { DashboardCapabilityPayload, GuangdongCitySpec } from "../../lib/api";
import { assertGeoFeaturesMatchCities } from "../../lib/data-center/guangdong-city-map";
import type { GuangdongCityGeoJson } from "./guangdong-city-map";
import { DataCenterShell } from "./data-center-shell";

type ResearchChoice = { id: string; name: string; status: "draft" | "archived" };
type CityMapAssets = { cities: GuangdongCitySpec[]; geojson: GuangdongCityGeoJson };

export function DataCenterLoader() {
  const [catalog, setCatalog] = useState<DashboardCapabilityPayload[] | null>(null);
  const [error, setError] = useState(false);
  const [research, setResearch] = useState<ResearchChoice[]>([]);
  const [pendingSourceId, setPendingSourceId] = useState<string | null>(null);
  const [researchId, setResearchId] = useState("");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [cityMapAssets, setCityMapAssets] = useState<CityMapAssets | null>(null);
  const [cityMapAssetError, setCityMapAssetError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/data-center/capabilities", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("capability catalog unavailable");
        return response.json() as Promise<DashboardCapabilityPayload[]>;
      })
      .then(setCatalog)
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setError(true);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([
      fetch("/api/research/registry", { signal: controller.signal }),
      fetch("/geo/guangdong-prefecture-cities.geojson", { signal: controller.signal }),
    ])
      .then(async ([registryResponse, geojsonResponse]) => {
        if (!registryResponse.ok || !geojsonResponse.ok) throw new Error("city map assets unavailable");
        const registry = await registryResponse.json() as { cities?: GuangdongCitySpec[] };
        const geojson = await geojsonResponse.json() as GuangdongCityGeoJson;
        if (!Array.isArray(registry.cities) || !Array.isArray(geojson.features)) throw new Error("invalid city map assets");
        assertGeoFeaturesMatchCities(registry.cities, geojson.features);
        setCityMapAssets({ cities: registry.cities, geojson });
      })
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setCityMapAssetError(true);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    void fetch("/research-api/research")
      .then(async (response) => response.ok ? response.json() as Promise<{ items?: ResearchChoice[] }> : { items: [] })
      .then((payload) => setResearch(Array.isArray(payload.items) ? payload.items.filter((item) => item.status === "draft") : []));
  }, []);

  async function saveToResearch() {
    if (!pendingSourceId || !researchId) return;
    setSaveMessage(null);
    const response = await fetch(`/api/research/${researchId}/blocks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source_id: pendingSourceId }),
    });
    if (!response.ok) {
      setSaveMessage("未能保存冻结来源；请重新查询后重试。");
      return;
    }
    setPendingSourceId(null);
    setResearchId("");
    setSaveMessage("已将服务端冻结结果保存到所选研究。");
  }


  if (error) return <section aria-label="数据中心"><p role="alert">数据中心能力目录暂时无法读取，请稍后重试。</p></section>;
  if (catalog === null) return <section aria-label="数据中心"><p role="status">正在读取已核验的数据中心能力…</p></section>;
  return <>
    <DataCenterShell
      capabilities={catalog}
      cities={cityMapAssets?.cities}
      geojson={cityMapAssets?.geojson}
      mapUnavailableReason={cityMapAssetError ? "广东地图资产暂时无法读取；已核验的数据表仍可使用。" : undefined}
      onSaveFrozenSource={(sourceId) => setPendingSourceId(sourceId)}
    />
    {pendingSourceId ? <section aria-label="加入研究分析块">
      <label>选择目标研究<select aria-label="选择目标研究" value={researchId} onChange={(event) => setResearchId(event.target.value)}>
        <option value="">请选择研究</option>
        {research.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <button type="button" disabled={!researchId} onClick={() => void saveToResearch()}>保存到所选研究</button>
    </section> : null}
    {saveMessage ? <p role="status">{saveMessage}</p> : null}
  </>;
}
