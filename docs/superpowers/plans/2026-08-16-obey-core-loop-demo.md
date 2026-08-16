# Obey 核心闭环交互 Demo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 交付独立 `/obey-demo` 路由，展示研究首页双入口、八板块数据中心、成功查询结果和加入研究反馈。

**Architecture:** 路由只挂载客户端 `ObeyCoreLoopDemo`。组件使用本地阶段、已应用查询和已选分析块状态；样例图表与表格为常量，不调用 API、不保存研究。CSS 在现有 Humanist Digital Research Studio 令牌上扩展受限的 Demo 样式。

**Tech Stack:** Next.js 16、React 19、TypeScript、Lucide React、Vitest、Testing Library、jsdom、现有 CSS。

## Global Constraints

- 只新增 `/obey-demo`，不修改、重定向或替代 `/workbench`、`/data`、`/jobs`、`/research`。
- 不调用 API、数据库、缓存、导出、研究存储或 URL 恢复能力。
- 始终显示“界面演示数据，不代表正式查询结果”。
- 招聘数据是唯一可进入查询 Demo 的板块；其余七项仅展示信息架构。
- 复用柔白／墨黑／鼠尾草绿／陶土色与中文衬线标题；不加入深色主题、远程字体、粒子、霓虹或数值动画。
- 控件必须原生可聚焦，最小 44px，保持焦点环、文字状态、表格替代和减少动态效果。
- 不触碰既有未提交的 `frontend/next-env.d.ts` 与 `docs/superpowers/plans/2026-08-15-obey-version-update.md`。

---

### Task 1: 建立并测试核心状态 Demo

**Files:**

- Create: `frontend/app/obey-demo/page.tsx`
- Create: `frontend/components/obey-core-loop-demo.tsx`
- Create: `frontend/tests/obey-core-loop-demo.test.tsx`

**Interfaces:** `ObeyCoreLoopDemo()` 管理 `"home" | "center" | "result" | "library"`、`queryApplied`、`Set<string>` 和 `joined`；由 `/obey-demo` 页面渲染。

- [ ] **Step 1: Write failing tests**

```tsx
import { fireEvent, render, screen } from "@testing-library/react";
import { ObeyCoreLoopDemo } from "@/components/obey-core-loop-demo";

test("opens on the two-entry research home", () => {
  render(<ObeyCoreLoopDemo />);
  expect(screen.getByRole("heading", { name: "选择数据中心或研究库，开始组织研究" })).toBeVisible();
  expect(screen.getByRole("button", { name: "进入数据中心" })).toBeVisible();
  expect(screen.getByRole("button", { name: "查看研究库 Demo" })).toBeVisible();
});

test("shows eight boards and only hiring opens the query demo", () => {
  render(<ObeyCoreLoopDemo />);
  fireEvent.click(screen.getByRole("button", { name: "进入数据中心" }));
  expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(8);
  fireEvent.click(screen.getByRole("button", { name: "查看招聘数据 Demo" }));
  expect(screen.getByRole("heading", { name: "招聘数据" })).toBeVisible();
});

test("applies conditions only after query", () => {
  render(<ObeyCoreLoopDemo />);
  fireEvent.click(screen.getByRole("button", { name: "进入数据中心" }));
  fireEvent.click(screen.getByRole("button", { name: "查看招聘数据 Demo" }));
  expect(screen.getByText("查询条件已修改，点击“查询数据”更新图表")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "查询数据" }));
  expect(screen.getByText("图表已根据当前查询条件更新")).toBeVisible();
  expect(screen.getByText("界面演示数据，不代表正式查询结果")).toBeVisible();
});

test("requires a block before local join feedback", () => {
  render(<ObeyCoreLoopDemo />);
  fireEvent.click(screen.getByRole("button", { name: "进入数据中心" }));
  fireEvent.click(screen.getByRole("button", { name: "查看招聘数据 Demo" }));
  fireEvent.click(screen.getByRole("button", { name: "查询数据" }));
  expect(screen.getByRole("button", { name: "加入研究" })).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox", { name: "选择招聘信息记录概览" }));
  fireEvent.click(screen.getByRole("button", { name: "加入研究" }));
  expect(screen.getByRole("status")).toHaveTextContent("已将 1 个分析块加入研究 Demo");
  expect(screen.getByText("本次操作不会创建或保存真实研究。")).toBeVisible();
});
```

- [ ] **Step 2: Verify RED**

Run from `frontend/`: `npm run test:ui -- obey-core-loop-demo.test.tsx`.

Expected: collection fails because the component does not exist.

- [ ] **Step 3: Implement minimal behavior**

Create the route:

```tsx
import { ObeyCoreLoopDemo } from "@/components/obey-core-loop-demo";
export default function ObeyDemoPage() { return <ObeyCoreLoopDemo />; }
```

Create a client component using semantic `section`/`article`, native buttons and checkboxes. Define one eight-item board array. Render the approved home, center, result and library states. The result displays exact query-state strings, applied filters, a text-described line chart, rank list, table, three checkbox blocks and the disabled join button. Joining only sets local feedback; no API or store import is allowed.

- [ ] **Step 4: Verify GREEN**

Run from `frontend/`: `npm run test:ui -- obey-core-loop-demo.test.tsx`.

Expected: all four tests pass.

- [ ] **Step 5: Commit task**

```bash
git add frontend/app/obey-demo/page.tsx frontend/components/obey-core-loop-demo.tsx frontend/tests/obey-core-loop-demo.test.tsx
git commit -m "feat(OBEY-DEMO): 增加核心闭环交互演示"
```

### Task 2: 接入产品壳层并完成视觉／响应式验证

**Files:**

- Modify: `frontend/components/route-chrome.tsx`
- Modify: `frontend/app/globals.css`
- Modify: `frontend/tests/obey-core-loop-demo.test.tsx`

**Interfaces:** `RouteChrome` 将 `/obey-demo` 加入 `PRODUCT_ROUTES`。`.obey-demo-*` CSS 处理路径、双入口、八板块、查询结果、图表、表格与移动端。

- [ ] **Step 1: Write failing integration tests**

```tsx
test("allows keyboard entry to the eight-board center", () => {
  render(<ObeyCoreLoopDemo />);
  const enter = screen.getByRole("button", { name: "进入数据中心" });
  enter.focus();
  fireEvent.keyDown(enter, { key: "Enter" });
  expect(screen.getByRole("heading", { name: "数据中心" })).toBeVisible();
  expect(screen.getByText("8 个面向用户的分析板块")).toBeVisible();
});

test("pairs successful visual results with table and text status", () => {
  render(<ObeyCoreLoopDemo />);
  fireEvent.click(screen.getByRole("button", { name: "进入数据中心" }));
  fireEvent.click(screen.getByRole("button", { name: "查看招聘数据 Demo" }));
  fireEvent.click(screen.getByRole("button", { name: "查询数据" }));
  expect(screen.getByRole("table", { name: "招聘数据演示表" })).toBeVisible();
  expect(screen.getByText("查询成功 · 已应用条件")).toBeVisible();
});
```

- [ ] **Step 2: Verify RED**

Run from `frontend/`: `npm run test:ui -- obey-core-loop-demo.test.tsx`.

Expected: at least one new assertion fails before table/status semantics are implemented.

- [ ] **Step 3: Implement visual layer**

Add `/obey-demo` to `PRODUCT_ROUTES`. Add `.obey-demo` CSS with a 1240px max width, 1.35:0.65 asymmetric entry grid, 1.2:0.8 result grid, flat token-based borders, 150–250ms color/opacity transitions, a table overflow wrapper and mobile single-column rules at 760px. Add reduced-motion overrides. Use existing tokens only. Add `aria-label="招聘数据演示表"` and exact success text “查询成功 · 已应用条件”.

- [ ] **Step 4: Verify focused tests and complete checks**

Run from `frontend/`:

```bash
npm run test:ui -- obey-core-loop-demo.test.tsx
node node_modules/typescript/bin/tsc --noEmit
node node_modules/eslint/bin/eslint.js .
npm run test:ui
```

Open `/obey-demo` at 1440px and 390px. Verify all four states, the visible demo-data boundary, keyboard control, table, no page-level horizontal overflow and reduced-motion compatible styling.

- [ ] **Step 5: Commit task**

```bash
git add frontend/app/globals.css frontend/components/route-chrome.tsx frontend/components/obey-core-loop-demo.tsx frontend/tests/obey-core-loop-demo.test.tsx
git commit -m "feat(OBEY-DEMO): 完善核心闭环演示布局与响应式"
```

## Plan Self-Review

| 规格要求 | 任务 |
|---|---|
| 独立路由、旧页不动 | Task 1、Task 2 |
| 双入口、八板块、成功查询和加入反馈 | Task 1 |
| 演示与正式能力边界 | Global Constraints、Task 1 |
| 人文型视觉与可访问响应式 | Task 2 |
| 无 API、导出、存储 | Global Constraints、Task 1 |

Placeholder scan: no TBD/TODO or deferred implementation wording. `ObeyCoreLoopDemo`、`queryApplied`、selected blocks and `/obey-demo` are consistent across tasks.
