import type {
  CanonicalPeriod,
  DashboardBoardId,
  DashboardChartSelection,
  DashboardSort,
} from "../api";

/** A per-board caller supplies only currently registered, non-sensitive options. */
export interface DataCenterUrlRegistry {
  filters: Readonly<Record<string, readonly string[]>>;
}

export interface DataCenterUrlState {
  boardId: DashboardBoardId;
  period?: CanonicalPeriod;
  filters: Record<string, string[]>;
  sort: DashboardSort;
  page: number;
  chartSelection: DashboardChartSelection[];
}

const BOARD_IDS = new Set<DashboardBoardId>([
  "jobs", "occupations", "skills", "major", "annotations", "trends", "detail", "dictionary",
]);
const SORTS = new Set<DashboardSort>(["value", "-value", "label", "-label", "period", "-period"]);
const CHARTS = new Set<DashboardChartSelection>(["table", "bar", "line", "map", "stacked_bar"]);
const EMPTY_REGISTRY: DataCenterUrlRegistry = { filters: {} };

const DEFAULT_STATE: DataCenterUrlState = {
  boardId: "jobs",
  filters: {},
  sort: "value",
  page: 1,
  chartSelection: ["table"],
};

/**
 * Parses only recoverable public state. Unknown, stale, internal, and sensitive
 * query parameters are ignored rather than carried into the next generated URL.
 */
export function parseDataCenterUrl(
  search: string,
  registry: DataCenterUrlRegistry = EMPTY_REGISTRY,
): DataCenterUrlState {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const board = params.get("board");
  const sort = params.get("sort");

  return {
    boardId: isBoardId(board) ? board : DEFAULT_STATE.boardId,
    period: parsePeriod(params),
    filters: canonicalizeFilters(params, registry),
    sort: isSort(sort) ? sort : DEFAULT_STATE.sort,
    page: parsePage(params.get("page")),
    chartSelection: parseCharts(params.getAll("chart")),
  };
}

/** Serializes canonical public state without retaining unregistered URL values. */
export function toDataCenterUrl(
  state: DataCenterUrlState,
  registry: DataCenterUrlRegistry = EMPTY_REGISTRY,
): string {
  const params = new URLSearchParams();
  const boardId = isBoardId(state.boardId) ? state.boardId : DEFAULT_STATE.boardId;
  params.set("board", boardId);
  params.set("sort", isSort(state.sort) ? state.sort : DEFAULT_STATE.sort);
  params.set("page", String(normalizePage(state.page)));

  for (const chart of parseCharts(state.chartSelection)) {
    params.append("chart", chart);
  }
  appendPeriod(params, state.period);

  const canonicalFilters = canonicalizeFilterValues(state.filters, registry);
  for (const [field, values] of Object.entries(canonicalFilters)) {
    for (const value of values) {
      params.append(`filter.${field}`, value);
    }
  }

  return `?${params.toString()}`;
}

function parsePeriod(params: URLSearchParams): CanonicalPeriod | undefined {
  const kind = params.get("period_kind");
  if (kind === "custom") {
    return parseRange(kind, params.get("period_start"), params.get("period_end"));
  }

  const anchor = params.get("period_anchor");
  if (!anchor) return undefined;
  if (kind === "year" && /^\d{4}$/.test(anchor)) {
    return parseRange(kind, `${anchor}-01-01`, `${anchor}-12-31`);
  }
  if (kind === "half-year") {
    const match = /^(\d{4})-H([12])$/.exec(anchor);
    if (match) return parseRange(kind, `${match[1]}-${match[2] === "1" ? "01-01" : "07-01"}`, `${match[1]}-${match[2] === "1" ? "06-30" : "12-31"}`);
  }
  if (kind === "quarter") {
    const match = /^(\d{4})-Q([1-4])$/.exec(anchor);
    if (match) {
      const month = (Number(match[2]) - 1) * 3 + 1;
      return parseRange(kind, `${match[1]}-${pad(month)}-01`, isoMonthEnd(Number(match[1]), month + 2));
    }
  }
  if (kind === "month" && /^\d{4}-(0[1-9]|1[0-2])$/.test(anchor)) {
    const [year, month] = anchor.split("-").map(Number);
    return parseRange(kind, `${anchor}-01`, isoMonthEnd(year, month));
  }
  return undefined;
}

function appendPeriod(params: URLSearchParams, period: CanonicalPeriod | undefined): void {
  if (!period || !isCanonicalPeriod(period)) return;
  if (period.kind === "custom") {
    params.set("period_kind", period.kind);
    params.set("period_start", period.start);
    params.set("period_end", period.end);
    return;
  }

  const anchor = anchorForPeriod(period);
  if (!anchor) return;
  params.set("period_kind", period.kind);
  params.set("period_anchor", anchor);
}

function canonicalizeFilters(params: URLSearchParams, registry: DataCenterUrlRegistry): Record<string, string[]> {
  const raw: Record<string, string[]> = {};
  for (const field of Object.keys(registry.filters)) {
    raw[field] = params.getAll(`filter.${field}`);
  }
  return canonicalizeFilterValues(raw, registry);
}

function canonicalizeFilterValues(
  filters: Record<string, readonly string[]>,
  registry: DataCenterUrlRegistry,
): Record<string, string[]> {
  const normalized: Record<string, string[]> = {};
  for (const [field, registryOrder] of Object.entries(registry.filters)) {
    const chosen = new Set(filters[field] ?? []);
    const values = registryOrder.filter((value) => chosen.has(value));
    if (values.length > 0) normalized[field] = [...values];
  }
  return normalized;
}

function parseRange(kind: CanonicalPeriod["kind"], start: string | null, end: string | null): CanonicalPeriod | undefined {
  if (!isIsoDate(start) || !isIsoDate(end) || start > end) return undefined;
  return { kind, start, end };
}

function isCanonicalPeriod(period: CanonicalPeriod): boolean {
  return isIsoDate(period.start) && isIsoDate(period.end) && period.start <= period.end;
}

function anchorForPeriod(period: CanonicalPeriod): string | undefined {
  const { kind, start, end } = period;
  if (kind === "year" && /^\d{4}-01-01$/.test(start) && end === `${start.slice(0, 4)}-12-31`) return start.slice(0, 4);
  if (kind === "half-year") {
    const year = start.slice(0, 4);
    if (start === `${year}-01-01` && end === `${year}-06-30`) return `${year}-H1`;
    if (start === `${year}-07-01` && end === `${year}-12-31`) return `${year}-H2`;
  }
  if (kind === "quarter") {
    const year = start.slice(0, 4);
    for (const quarter of [1, 2, 3, 4]) {
      const month = (quarter - 1) * 3 + 1;
      if (start === `${year}-${pad(month)}-01` && end === isoMonthEnd(Number(year), month + 2)) return `${year}-Q${quarter}`;
    }
  }
  if (kind === "month" && /^\d{4}-(0[1-9]|1[0-2])-01$/.test(start) && end === isoMonthEnd(Number(start.slice(0, 4)), Number(start.slice(5, 7)))) return start.slice(0, 7);
  return undefined;
}

function parseCharts(values: readonly string[]): DashboardChartSelection[] {
  const allowed = values.filter(isChart);
  return allowed.length > 0 ? [...new Set(allowed)] : [...DEFAULT_STATE.chartSelection];
}

function parsePage(value: string | null): number {
  return value && /^\d+$/.test(value) ? normalizePage(Number(value)) : DEFAULT_STATE.page;
}

function normalizePage(value: number): number {
  return Number.isSafeInteger(value) && value >= 1 && value <= 10_000 ? value : DEFAULT_STATE.page;
}

function isBoardId(value: string | null | undefined): value is DashboardBoardId {
  return typeof value === "string" && BOARD_IDS.has(value as DashboardBoardId);
}

function isSort(value: string | null | undefined): value is DashboardSort {
  return typeof value === "string" && SORTS.has(value as DashboardSort);
}

function isChart(value: string): value is DashboardChartSelection {
  return CHARTS.has(value as DashboardChartSelection);
}

function isIsoDate(value: string | null): value is string {
  if (!value || !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || year > 9999) return false;
  const parsed = utcDate(year, month - 1, day);
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}

function isoMonthEnd(year: number, month: number): string {
  const last = utcDate(year, month, 0);
  return `${padYear(last.getUTCFullYear())}-${pad(last.getUTCMonth() + 1)}-${pad(last.getUTCDate())}`;
}

function utcDate(year: number, month: number, day: number): Date {
  const result = new Date(0);
  result.setUTCFullYear(year, month, day);
  return result;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function padYear(value: number): string {
  return String(value).padStart(4, "0");
}
