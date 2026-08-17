# 广东地图：部分城市数据与灰色暂无数据状态 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 Employ26 数据中心中提供广东 21 市地图；当前城市 Top N 返回值着色，当前数据源未返回的城市灰色显示且明确不等于 0。

**Architecture:** 地图不发起自己的数据库/API 请求。数据中心既有 Top N 契约只公开标准化 `label/value`，不公开 `city_code`；一个纯前端适配器只用公开的 21 市注册表对 `label` 作精确名称匹配，映射到六位行政区划码后与经审核的静态 GeoJSON 合并，输出固定 21 行的 `available`/`unavailable` 模型。任何不能精确匹配注册表的行不着色、不推测归属。地图、城市列表、文字摘要和表格只消费该模型，因此不会在不同视图中把缺失误变成零值。

**Tech Stack:** Next.js 16.2.9、React 19.2.4、TypeScript、Vitest、Testing Library、现有 Tailwind v4 样式与 SVG；不新增地图运行依赖。

## Global Constraints

- `PROJECT_ROADMAP.md` 是任务状态唯一来源；本计划仅实施当前“广东地图：现有城市数据与灰色暂无数据状态”。
- 仅支持 `jobs / jobs_records_by_standard_city_top / records-by-standard-city-top` 的当前成功查询结果；不新增数据库查询、筛选、时间比较或数据中心能力注册。
- `unavailable` 表示“当前数据源未返回该城市”，不等于 0，不进入总和、色阶输入或排名。
- 静态 GeoJSON 必须覆盖并唯一匹配后端 `GUANGDONG_CITIES` 的 21 个六位行政区划码；不能手绘行政边界。候选 `gcoord` 文件的来源链为 Ali DataV，但在许可证明确可用前不得纳入仓库或用于生产功能。
- 地图必须有图例、文字摘要、同数据表格、21 市文本列表、键盘路径和移动端列表优先路径。
- 地图、列表和表格仅在当前查询成功时可加入研究；加载或失败时保持最近一次成功模型，且不能把其误标为新条件结果。
- 保持浅色“人文型数字研究室”视觉方向；色彩不是唯一编码；支持 `prefers-reduced-motion` 和原生 200% 缩放。
- 不修改数据库、不执行 DDL/DML、不刷新物化视图、不部署、不推送、不提交 Git。
- 本任务完成前必须更新 `PROJECT_ROADMAP.md`、`docs/CHANGELOG.md` 和新建的 `TEST_REPORT.md`。

---

## 文件结构

|文件|职责|
|-|-|
|`frontend/public/geo/guangdong-prefecture-cities.geojson`|经过来源/许可证审查的 21 市行政边界静态资产；每个 Feature 有唯一六位 `adcode` 属性|
|`frontend/public/geo/guangdong-prefecture-cities.LICENSE.md`|资产来源 URL、下载日期、许可证、坐标系、属性约定和 21 市代码清单|
|`frontend/lib/data-center/guangdong-city-map.ts`|纯数据适配器：将注册城市、查询行与 GeoJSON 元数据合并为 21 项显示状态|
|`frontend/components/data-center/guangdong-city-map.tsx`|可访问 SVG 地图、图例、文字摘要、21 市列表和同数据表格|
|`frontend/components/data-center/data-center-shell.tsx`|仅在城市 Top N 成功结果时挂载地图，并与当前查询状态和加入研究边界保持一致|
|`frontend/components/data-center/data-center-loader.tsx`|读取现有 `/api/research/registry` 的公开城市目录，并在加载失败时不渲染地图|
|`frontend/tests/guangdong-city-map.test.ts`|适配器、缺失状态、统计边界和 GeoJSON 21 市唯一匹配测试|
|`frontend/tests/guangdong-city-map.component.test.tsx`|地图/列表选择同步、无障碍名称、图例与灰色状态组件测试|
|`frontend/tests/data-center-shell.test.tsx`|数据中心只在成功城市查询结果下呈现地图，加载/失败保留旧模型的集成测试|
|`docs/CHANGELOG.md`、`TEST_REPORT.md`、`PROJECT_ROADMAP.md`|任务完成的变更、验证和路线状态记录|

## 公开接口

```ts
export type CityDataAvailability = "available" | "unavailable";

export type GuangdongCityMapRow = {
  code: string;
  name: string;
  displayName: string;
  availability: CityDataAvailability;
  value: number | null;
};

export function buildGuangdongCityMapRows(
  cities: GuangdongCitySpec[],
  rows: DashboardQueryRow[],
): GuangdongCityMapRow[];

export function assertGeoFeaturesMatchCities(
  cities: GuangdongCitySpec[],
  features: Array<{ properties?: Record<string, unknown> }>,
): void;
```

`buildGuangdongCityMapRows()` accepts a row only when its `label` exactly equals one registered `name` or `display_name` and its `value` is a finite non-negative number. It must not consume undocumented `city_code`: the public dashboard contract does not expose that field. A missing city row produces `{ availability: "unavailable", value: null }`. Any duplicate mapped city or a negative/non-finite matched value throws `Error`; unmatched rows are reported by the adapter as ignored and cannot silently appear as map coverage.

---

### Task 1: 固定合法地图边界资产与 21 市代码校验

**Files:**

- Create: `frontend/public/geo/guangdong-prefecture-cities.geojson`
- Create: `frontend/public/geo/guangdong-prefecture-cities.LICENSE.md`
- Create: `frontend/tests/guangdong-city-map.test.ts`

**Consumes:** `backend/city_mapping.py` 中的 21 个行政区划六位码，前端通过 `ResearchRegistryResponse.cities` 获得相同公开目录。

**Produces:** 含 21 个 Feature、每个 Feature 的 `properties.adcode` 为唯一六位码的 GeoJSON；可由地图组件投影的 FeatureCollection。

- [ ] **Step 1: 写入边界资产合同的失败测试**

```ts
import geojson from "../public/geo/guangdong-prefecture-cities.geojson";
import { assertGeoFeaturesMatchCities } from "../lib/data-center/guangdong-city-map";

it("requires exactly one GeoJSON boundary for every Guangdong prefecture code", () => {
  expect(() => assertGeoFeaturesMatchCities(CITIES, geojson.features)).not.toThrow();
  expect(geojson.features).toHaveLength(21);
});
```

- [ ] **Step 2: 运行测试并确认正确失败**

Run: `npx vitest run tests/guangdong-city-map.test.ts --environment jsdom`

Expected: FAIL，因为 GeoJSON 资产和 `guangdong-city-map.ts` 尚不存在；不得以空数组或手绘轮廓让测试通过。

- [ ] **Step 3: 完成许可证闸门后再引入并登记 GeoJSON**

先完成来源审查。当前仅记录候选来源：`https://github.com/panyanbin/gcoord/blob/master/map/%E5%B9%BF%E4%B8%9C%E7%9C%81_440000_full.json`；其 README 所述数据上游为 Ali DataV。必须在审查中取得可再分发、可在本项目使用的明确许可证及归属文本；没有明确许可证即视为失败，不能下载、提交或替代为手绘边界。

许可证闸门通过后，才从获准的明确来源提取 21 个地级市 Feature，保留 RFC 7946 WGS84 经度/纬度坐标，并统一 `properties.adcode` 为六位字符串。`guangdong-prefecture-cities.LICENSE.md` 必须记录实际来源 URL、实际下载日期、实际许可证/归属原文、坐标系、`adcode` 属性约定和 21 市覆盖范围；这些事实不可用示例值或占位值代替。

- [ ] **Step 4: 实现最小 GeoJSON 匹配断言**

```ts
export function assertGeoFeaturesMatchCities(cities, features) {
  const codes = features.map((feature) => String(feature.properties?.adcode ?? ""));
  const expected = cities.map((city) => city.code);
  if (new Set(codes).size !== 21 || codes.length !== 21) throw new Error("广东地图边界必须包含 21 个唯一城市代码");
  if (expected.some((code) => !codes.includes(code))) throw new Error("广东地图边界与城市注册表不一致");
}
```

- [ ] **Step 5: 运行测试并确认通过**

Run: `npx vitest run tests/guangdong-city-map.test.ts --environment jsdom`

Expected: PASS，且断言 21 个 Feature 与 21 个注册代码一一对应。

### Task 2: 以 TDD 建立“有数据 / 暂无数据”纯适配器

**Files:**

- Create: `frontend/lib/data-center/guangdong-city-map.ts`
- Modify: `frontend/tests/guangdong-city-map.test.ts`

**Consumes:** `GuangdongCitySpec[]` 与 `DashboardQueryResult.table_data` 中公开的 `label`、`value`。

**Produces:** 固定顺序的 `GuangdongCityMapRow[]`，含 21 项；只对 `available` 项保留数值。

- [ ] **Step 1: 写入缺失城市不是零值的失败测试**

```ts
it("keeps cities missing from Top N as unavailable rather than zero", () => {
  const result = buildGuangdongCityMapRows(CITIES, [
    { label: "深圳市", value: 12 },
    { label: "佛山市", value: 9 },
  ]);

  expect(result).toHaveLength(21);
  expect(result.find((city) => city.code === "440300")).toMatchObject({ availability: "available", value: 12 });
  expect(result.find((city) => city.code === "440100")).toMatchObject({ availability: "unavailable", value: null });
});

it("rejects duplicate city results instead of silently summing them", () => {
  expect(() => buildGuangdongCityMapRows(CITIES, [
    { label: "深圳市", value: 12 },
    { label: "深圳市", value: 4 },
  ])).toThrow("城市数据包含重复行政区划码");
});
```

- [ ] **Step 2: 运行测试并确认正确失败**

Run: `npx vitest run tests/guangdong-city-map.test.ts --environment jsdom`

Expected: FAIL，因为 `buildGuangdongCityMapRows` 尚不存在。

- [ ] **Step 3: 实现最小适配器**

```ts
export function buildGuangdongCityMapRows(cities, rows) {
  const values = new Map<string, number>();
  for (const row of rows) {
    const city = cities.find((candidate) => row.label === candidate.name || row.label === candidate.display_name);
    const value = typeof row.value === "number" ? row.value : Number.NaN;
    if (!city) continue;
    if (!Number.isFinite(value) || value < 0) throw new Error("城市数据值必须是非负有限数");
    if (values.has(city.code)) throw new Error("城市数据包含重复行政区划码");
    values.set(city.code, value);
  }
  return cities.map((city) => values.has(city.code)
    ? { code: city.code, name: city.name, displayName: city.display_name, availability: "available", value: values.get(city.code)! }
    : { code: city.code, name: city.name, displayName: city.display_name, availability: "unavailable", value: null });
}
```

- [ ] **Step 4: 运行测试并确认通过**

Run: `npx vitest run tests/guangdong-city-map.test.ts --environment jsdom`

Expected: PASS；21 项固定、缺失项为 `null`、重复代码受控失败。

### Task 3: 实现可访问地图、列表、摘要和表格组件

**Files:**

- Create: `frontend/components/data-center/guangdong-city-map.tsx`
- Create: `frontend/tests/guangdong-city-map.component.test.tsx`

**Consumes:** `GuangdongCityMapRow[]`、GeoJSON FeatureCollection、受控 `selectedCityCode` 与 `onCitySelect(code)`。

**Produces:** `<GuangdongCityMap>`；地图路径、21 市列表和数据表共享同一选择状态。

- [ ] **Step 1: 写入组件失败测试**

```tsx
it("labels unavailable cities as not returned rather than zero and syncs list selection", async () => {
  const onCitySelect = vi.fn();
  render(<GuangdongCityMap cities={ROWS} geojson={GEOJSON} selectedCityCode={null} onCitySelect={onCitySelect} />);

  expect(screen.getByText("暂无数据（当前数据源未返回，不等于 0）")).toBeVisible();
  const guangzhou = screen.getByRole("button", { name: "广州市：暂无数据" });
  await userEvent.click(guangzhou);
  expect(onCitySelect).toHaveBeenCalledWith("440100");
  expect(screen.getByRole("table", { name: "广东城市数据表" })).toBeVisible();
});
```

- [ ] **Step 2: 运行组件测试并确认正确失败**

Run: `npx vitest run tests/guangdong-city-map.component.test.tsx --environment jsdom`

Expected: FAIL，因为 `GuangdongCityMap` 尚不存在。

- [ ] **Step 3: 实现最小 SVG 组件**

实现要求：

1. 使用 GeoJSON Feature 的真实 `geometry` 经投影生成 SVG path；不使用手绘 path。
2. 每个 Feature 映射为真实 `<button>` 或具有等价键盘可访问路径的聚焦元素，`aria-label` 明确包含城市名和“当前查询有数据：{value}”或“暂无数据”。
3. `available` 使用基于 `available` 值最小/最大范围的低饱和绿色色阶；`unavailable` 固定中性灰；`selectedCityCode` 加陶土色描边与可见文本详情。
4. 地图下渲染图例、文字摘要、21 市按钮列表和 `aria-label="广东城市数据表"` 的表格；表格的未返回值显示“暂无数据”，不能显示 `0`、`—` 或空字符串。
5. CSS 使用现有全局令牌与媒体查询：窄屏先显示列表、地图放在可展开区域；`prefers-reduced-motion` 取消路径/选中位移动画。

- [ ] **Step 4: 运行组件测试并确认通过**

Run: `npx vitest run tests/guangdong-city-map.component.test.tsx --environment jsdom`

Expected: PASS；无数据标签、列表选择、表格替代与图例均可访问。

### Task 4: 将地图接入当前成功的招聘城市查询结果

**Files:**

- Modify: `frontend/components/data-center/data-center-shell.tsx`
- Modify: `frontend/components/data-center/data-center-loader.tsx`
- Modify: `frontend/tests/data-center-shell.test.tsx`
- Modify: `frontend/tests/data-center-loader.test.tsx`
- Modify: `frontend/lib/api.ts`

**Consumes:** `DashboardQueryResult`、公开能力的 `metric_id`、`chart_data`/`table_data`，以及 `ResearchRegistryResponse.cities`（通过当前数据中心加载层提供）。

**Produces:** 仅在 `jobs_records_by_standard_city_top` 所产生的成功结果下显示地图；加载和失败时继续显示同一城市查询的最近一次成功地图。

- [ ] **Step 1: 写入集成失败测试**

```tsx
it("renders the city map from the last successful city query while a replacement request loads", async () => {
  render(<DataCenterShell capabilities={CITY_CAPABILITIES} initialResult={CITY_RESULT} cities={CITIES} fetchQuery={neverResolves} />);
  expect(screen.getByRole("region", { name: "广东城市数据地图" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "查询数据" }));
  expect(screen.getByRole("region", { name: "广东城市数据地图" })).toBeVisible();
  expect(screen.getByText("查询条件已修改，图表加载中")).toBeVisible();
});

it("does not relabel a previous city result as another board's result", () => {
  render(<DataCenterShell capabilities={CITY_AND_SKILL_CAPABILITIES} initialResult={CITY_RESULT} initialResultMetricId="jobs_records_by_standard_city_top" cities={CITIES} />);
  fireEvent.click(screen.getByRole("button", { name: /技能需求/ }));
  expect(screen.queryByRole("region", { name: "广东城市数据地图" })).not.toBeInTheDocument();
  expect(screen.getByText("深圳市")).toBeVisible();
});
```

- [ ] **Step 2: 运行集成测试并确认正确失败**

Run: `npx vitest run tests/data-center-shell.test.tsx --environment jsdom`

Expected: FAIL，因为 `DataCenterShell` 尚未接收城市注册表，也没有地图挂载条件。

- [ ] **Step 3: 以最小方式扩展公开类型和壳层**

1. 在 `DataCenterShellProps` 增加可选 `cities?: GuangdongCitySpec[]` 和仅供已存在测试初始结果使用的 `initialResultMetricId?: string`；`DataCenterLoader` 在现有能力目录读取后并行读取既有 `/api/research/registry`，仅将 `registry.cities` 传给壳层。注册表失败时仍允许表格查询，但显示明确的地图不可用说明，不能自行编造城市目录。
2. 在壳层保存 `lastSuccessfulMetricId`：初始值为 `initialResultMetricId`，随后只在查询成功时随该请求的 `capability.metric_id` 一起更新。仅当 `lastSuccessfulMetricId === "jobs_records_by_standard_city_top"` 且城市目录存在时调用 `buildGuangdongCityMapRows(cities, state.result.table_data)`。不能以当前所选板块替代此来源标识；这样切换板块、加载和失败时都不会把旧结果伪装成新查询结果。
3. 将 `GuangdongCityMap` 放在现有表格之前；保留现有表格作为同数据替代，不变更 API、后端能力注册或查询请求。
4. 不为灰色城市创建筛选请求；城市选择只改变本地展示详情，直到未来经注册的真实城市筛选能力上线。

- [ ] **Step 4: 运行集成测试并确认通过**

Run: `npx vitest run tests/data-center-shell.test.tsx --environment jsdom`

Expected: PASS；旧成功地图在加载期间保留，非城市能力不渲染地图。

### Task 5: 视觉、可访问性与任务记录验收

**Files:**

- Modify: `frontend/app/globals.css`（仅在现有令牌无法支持地图布局时）
- Modify: `PROJECT_ROADMAP.md`
- Modify: `docs/CHANGELOG.md`
- Create: `TEST_REPORT.md`

**Consumes:** Task 1–4 的测试、地图组件与公开数据源边界。

**Produces:** 完整验证记录和路线图状态回填。

- [ ] **Step 1: 写入可访问性与响应式检查清单**

在 `TEST_REPORT.md` 建立“广东地图”章节，逐项记录：360、390、768、1024、1280、1440px；原生 200% 缩放；键盘 Tab/Enter/Space；地图/列表选择同步；屏幕阅读器名称；`prefers-reduced-motion`；有数据、全灰无结果、加载保留旧结果和失败保留旧结果状态。

- [ ] **Step 2: 运行全部相关自动化测试**

Run:

```powershell
npx vitest run tests/guangdong-city-map.test.ts tests/guangdong-city-map.component.test.tsx tests/data-center-shell.test.tsx --environment jsdom
node node_modules/typescript/bin/tsc --noEmit
npm run lint
```

Expected: 所有地图、数据中心、TypeScript 与 ESLint 检查通过；若任一失败，修复相应实现或测试后重跑，不得标记任务完成。

- [ ] **Step 3: 执行人工可视与无障碍验收**

使用当前测试环境真实成功城市 Top N 结果检查：所有 21 市都有边界或列表项；有值城市绿色、未返回城市灰色；灰色说明不等于 0；图例/摘要/表格一致；无横向滚动；移动端默认列表。

- [ ] **Step 4: 回填项目记录，不提交 Git**

1. 在 `docs/CHANGELOG.md` 增加地图功能、灰色暂无数据语义、GeoJSON 来源与测试范围。
2. 在 `TEST_REPORT.md` 填入每条实际命令、退出码、人工验收视口和已知限制；未运行项写“未运行”，不得写成通过。
3. 将 `PROJECT_ROADMAP.md` 的当前地图任务移动到“已完成”，并将下一个经用户确认的任务移动为“当前任务”。
4. 运行 `git diff --check`，只报告结果；根据全局约束不执行 `git add`、`git commit`、push、merge 或部署。
