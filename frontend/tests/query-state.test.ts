import assert from "node:assert/strict";
import test from "node:test";

import { reduceQueryState } from "#query-state";

test("new request wins and failure keeps prior success", () => {
  const prior = {
    requestId: "a",
    status: "success" as const,
    result: { rows: [{ label: "深圳市", value: 1 }] },
  };

  assert.equal(
    reduceQueryState(prior, {
      type: "request-failed",
      requestId: "b",
      message: "网络中断",
    }).result?.rows[0].label,
    "深圳市",
  );
  assert.equal(
    reduceQueryState(prior, {
      type: "request-succeeded",
      requestId: "old",
      result: { rows: [] },
    }).result?.rows[0].label,
    "深圳市",
  );
});

test("starting a newer request preserves the previous result while loading", () => {
  const next = reduceQueryState(
    {
      requestId: "a",
      status: "success" as const,
      result: { rows: [{ label: "广州市", value: 2 }] },
    },
    { type: "request-started", requestId: "b" },
  );

  assert.equal(next.requestId, "b");
  assert.equal(next.status, "loading");
  assert.equal(next.result?.rows[0].label, "广州市");
});
