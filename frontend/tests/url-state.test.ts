import assert from "node:assert/strict";
import test from "node:test";

import type { DataCenterUrlRegistry } from "../lib/data-center/url-state";

const { parseDataCenterUrl, toDataCenterUrl } = await import(
  new URL("../lib/data-center/url-state.ts", import.meta.url).href,
);

test("invalid and sensitive parameters never survive URL parsing", () => {
  const state = parseDataCenterUrl("?board=jobs&sort=unknown&sql=select+1&fingerprint=x");

  assert.equal(state.boardId, "jobs");
  assert.equal(state.sort, "value");
  assert.equal(toDataCenterUrl(state).includes("fingerprint"), false);
  assert.equal(toDataCenterUrl(state).includes("sql"), false);
});

test("valid period, sort, page, and chart selection round-trip through the URL", () => {
  const state = parseDataCenterUrl(
    "?board=trends&period_kind=quarter&period_anchor=2024-Q2&sort=-period&page=3&chart=table&chart=line",
  );

  assert.deepEqual(state.period, {
    kind: "quarter",
    start: "2024-04-01",
    end: "2024-06-30",
  });
  assert.equal(state.sort, "-period");
  assert.equal(state.page, 3);
  assert.deepEqual(state.chartSelection, ["table", "line"]);
  assert.match(toDataCenterUrl(state), /period_anchor=2024-Q2/);
});

test("registered multi-select filters use registry order and discard unknown values", () => {
  const registry: DataCenterUrlRegistry = {
    filters: {
      city: ["广州市", "深圳市", "珠海市"],
      platform: ["前程无忧", "智联招聘", "猎聘"],
    },
  };

  const state = parseDataCenterUrl(
    "?board=jobs&filter.city=%E7%8F%A0%E6%B5%B7%E5%B8%82&filter.city=%E5%B9%BF%E5%B7%9E%E5%B8%82&filter.city=not-registered&filter.platform=%E7%8C%8E%E8%81%98",
    registry,
  );

  assert.deepEqual(state.filters, {
    city: ["广州市", "珠海市"],
    platform: ["猎聘"],
  });
  assert.match(toDataCenterUrl(state, registry), /filter.city=%E5%B9%BF%E5%B7%9E%E5%B8%82/);
  assert.equal(toDataCenterUrl(state, registry).includes("not-registered"), false);
});

test("invalid periods and pagination safely fall back to URL defaults", () => {
  const state = parseDataCenterUrl(
    "?board=not-a-board&period_kind=month&period_anchor=2024-15&page=-2&chart=pie",
  );

  assert.equal(state.boardId, "jobs");
  assert.equal(state.period, undefined);
  assert.equal(state.page, 1);
  assert.deepEqual(state.chartSelection, ["table"]);
});

test("serialization drops malformed natural-period state", () => {
  const url = toDataCenterUrl({
    boardId: "jobs",
    period: { kind: "month", start: "2024-02-02", end: "2024-02-29" },
    filters: {},
    sort: "value",
    page: 1,
    chartSelection: ["table"],
  });

  assert.equal(url.includes("period_kind"), false);
});

test("years 0001 through 0099 retain their calendar year in all URL period forms", () => {
  const naturalCases = [
    ["year", "0001", { kind: "year", start: "0001-01-01", end: "0001-12-31" }],
    ["half-year", "0001-H1", { kind: "half-year", start: "0001-01-01", end: "0001-06-30" }],
    ["quarter", "0001-Q1", { kind: "quarter", start: "0001-01-01", end: "0001-03-31" }],
    ["month", "0099-02", { kind: "month", start: "0099-02-01", end: "0099-02-28" }],
  ] as const;

  for (const [kind, anchor, expected] of naturalCases) {
    const state = parseDataCenterUrl(`?board=trends&period_kind=${kind}&period_anchor=${anchor}`);
    assert.deepEqual(state.period, expected);
  }

  const custom = parseDataCenterUrl(
    "?board=detail&period_kind=custom&period_start=0001-02-01&period_end=0001-02-28",
  );
  assert.deepEqual(custom.period, {
    kind: "custom",
    start: "0001-02-01",
    end: "0001-02-28",
  });
});

test("year 0000 is rejected in natural and custom URL period forms", () => {
  for (const [kind, anchor] of [
    ["year", "0000"],
    ["half-year", "0000-H1"],
    ["quarter", "0000-Q1"],
    ["month", "0000-01"],
  ]) {
    const state = parseDataCenterUrl(`?board=trends&period_kind=${kind}&period_anchor=${anchor}`);
    assert.equal(state.period, undefined);
  }

  const custom = parseDataCenterUrl(
    "?board=detail&period_kind=custom&period_start=0000-01-01&period_end=0000-01-31",
  );
  assert.equal(custom.period, undefined);
});
