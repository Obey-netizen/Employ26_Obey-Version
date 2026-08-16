"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Database, Library } from "lucide-react";

type Stage = "home" | "center" | "result" | "library";

const boards = [
  { name: "招聘数据", description: "查看不同时间、地区和平台的招聘信息记录分布", preview: "2026 年上半年 · 广州、深圳、佛山 · 制造业", chartTitle: "招聘信息记录时间变化", metric: "286,430 条演示记录", labels: ["1 月", "2 月", "3 月", "4 月", "5 月", "6 月"], values: [52, 68, 61, 84, 76, 100] },
  { name: "职业匹配", description: "查看招聘信息与职业分类的匹配结果和结构", preview: "职业大类、匹配状态与地区分布", chartTitle: "职业分类匹配占比", metric: "89.6% 匹配率", labels: ["管理", "专业", "技术", "服务", "生产"], values: [68, 94, 87, 53, 76] },
  { name: "技能需求", description: "查看硬技能、软技能及技能类别的需求分布", preview: "技能类型、技能类别与职业关联", chartTitle: "技能类别需求分布", metric: "1,284 个技能标签", labels: ["数字", "工程", "沟通", "管理", "语言"], values: [92, 76, 64, 48, 37] },
  { name: "专业需求", description: "查看专业要求及其与职业、地区和时间的关系", preview: "专业类别、关键词与职业关联", chartTitle: "专业要求出现频次", metric: "426 个专业关键词", labels: ["工学", "管理", "计算机", "经贸", "教育"], values: [88, 73, 69, 51, 34] },
  { name: "标注分析", description: "查看标注状态、标注类别和匹配结果", preview: "标注状态、标注类别与匹配结果", chartTitle: "标注状态分布", metric: "94.2% 已标注", labels: ["已完成", "复核中", "待补充", "待匹配"], values: [94, 41, 22, 15] },
  { name: "趋势变化", description: "按年、半年、季度或月比较招聘数据变化", preview: "连续时间周期与同比、环比比较", chartTitle: "招聘记录趋势变化", metric: "+18.4% 同比", labels: ["一季度", "二季度", "三季度", "四季度"], values: [48, 63, 79, 91] },
  { name: "数据明细查询", description: "按关键词和多个条件查询具体招聘信息记录", preview: "关键词、筛选、排序与分页的查询入口", chartTitle: "查询结果来源分布", metric: "12,645 条命中", labels: ["平台 A", "平台 B", "平台 C", "平台 D"], values: [89, 72, 56, 38] },
  { name: "数据字典", description: "查看指标、字段、分类和可查询范围的中文说明", preview: "中文名称、适用板块与支持的查询操作", chartTitle: "已定义指标覆盖情况", metric: "128 项可用指标", labels: ["招聘", "职业", "技能", "专业", "标注"], values: [100, 86, 82, 71, 65] },
] as const;

const blocks = ["招聘信息记录概览", "招聘信息时间变化", "招聘数据表"];

function BoardVisual({ board }: { board: (typeof boards)[number] }) {
  if (board.name === "招聘数据" || board.name === "趋势变化") {
    return <figure className="obey-demo-line-figure" role="img" aria-label={`${board.name}趋势图`}><svg viewBox="0 0 640 220" aria-hidden="true"><path d="M30 182H620 M30 120H620 M30 58H620" className="obey-demo-chart-grid"/><path d="M30 175 L145 132 L260 148 L375 78 L490 102 L610 38" className="obey-demo-area"/><path d="M30 175 L145 132 L260 148 L375 78 L490 102 L610 38" className="obey-demo-line"/>{[[30,175],[145,132],[260,148],[375,78],[490,102],[610,38]].map(([cx, cy]) => <circle key={cx} cx={cx} cy={cy} r="5" className="obey-demo-line-point"/>)}</svg><div>{board.labels.map((label) => <small key={label}>{label}</small>)}</div><figcaption>{board.metric}</figcaption></figure>;
  }

  if (board.name === "职业匹配") {
    return <figure className="obey-demo-donut-figure" role="img" aria-label="职业匹配占比图"><div className="obey-demo-donut"><strong>89.6%</strong><span>匹配率</span></div><figcaption><span><i className="is-primary" />已匹配 89.6%</span><span><i className="is-muted" />待复核 10.4%</span></figcaption></figure>;
  }

  if (board.name === "标注分析") {
    return <figure className="obey-demo-stacked-figure" role="img" aria-label="标注分析状态图"><div className="obey-demo-stacked-bar"><span style={{ width: "68%" }}>已完成 68%</span><span style={{ width: "18%" }}>复核</span><span style={{ width: "9%" }}>待补</span><span style={{ width: "5%" }}>待匹</span></div><figcaption><span>已完成</span><span>复核中</span><span>待补充</span><span>待匹配</span></figcaption></figure>;
  }

  if (board.name === "数据明细查询") {
    return <table className="obey-demo-detail-table" aria-label="数据明细查询演示表"><thead><tr><th>岗位</th><th>城市</th><th>匹配度</th><th>更新时间</th></tr></thead><tbody>{[["制造工程师", "广州市", "92%", "2026-06-28"], ["工艺技术员", "深圳市", "86%", "2026-06-27"], ["设备管理岗", "佛山市", "81%", "2026-06-26"]].map((row) => <tr key={row[0]}>{row.map((cell) => <td key={cell}>{cell}</td>)}</tr>)}</tbody></table>;
  }

  if (board.name === "数据字典") {
    return <ul className="obey-demo-dictionary-list" aria-label="数据字典演示列表">{[["招聘信息记录", "记录单位与时间范围"], ["职业分类", "职业大类及匹配规则"], ["技能标签", "技能类型与标准化名称"], ["专业要求", "专业类别与关键词说明"]].map(([term, definition]) => <li key={term}><strong>{term}</strong><span>{definition}</span><ArrowRight aria-hidden="true" /></li>)}</ul>;
  }

  return <figure className="obey-demo-horizontal-figure" role="img" aria-label={`${board.name}演示图表`}>{board.values.map((value, index) => <div key={board.labels[index]}><span>{board.labels[index]}</span><i><b style={{ width: `${value}%` }} /></i><strong>{value}</strong></div>)}<figcaption>{board.metric}</figcaption></figure>;
}

export function ObeyCoreLoopDemo() {
  const [stage, setStage] = useState<Stage>("home");
  const [queryApplied, setQueryApplied] = useState(false);
  const [selectedBlocks, setSelectedBlocks] = useState<Set<string>>(new Set());
  const [joined, setJoined] = useState(false);
  const [selectedBoard, setSelectedBoard] = useState<(typeof boards)[number]["name"]>("招聘数据");
  const board = boards.find((item) => item.name === selectedBoard) ?? boards[0];

  const toggleBlock = (name: string) => setSelectedBlocks((previous) => {
    const next = new Set(previous);
    if (next.has(name)) {
      next.delete(name);
    } else {
      next.add(name);
    }
    return next;
  });

  return (
    <div className="obey-demo">
      <p className="obey-demo-kicker">Obey Version Update · 交互 Demo</p>
      <nav className="obey-demo-steps" aria-label="演示路径">
        <button className={stage === "home" ? "is-current" : ""} onClick={() => setStage("home")}>研究首页</button>
        <span aria-hidden="true">/</span><button className={stage === "center" ? "is-current" : ""} onClick={() => setStage("center")}>数据中心</button>
        {stage === "result" && <><span aria-hidden="true">/</span><span aria-current="page">招聘数据</span></>}
      </nav>
      {stage === "home" && <section className="obey-demo-home" aria-labelledby="obey-home-title">
        <div><p className="eyebrow">研究首页</p><h1 id="obey-home-title">选择数据中心或研究库，开始组织研究</h1><p>先查询并核对图表与数据表，再将已完成的分析结果主动加入研究。</p></div>
        <div className="obey-demo-entry-grid">
          <article className="obey-demo-primary-entry"><Database aria-hidden="true" /><p className="section-index">主要入口</p><h2>数据中心</h2><p>选择分析板块，设置查询条件，查看图表与对应数据表。</p><small>八个分析板块 · 仅招聘数据配置本轮 Demo 场景</small><button className="button button-primary" onClick={() => setStage("center")}>进入数据中心 <ArrowRight aria-hidden="true" /></button></article>
          <article><Library aria-hidden="true" /><h2>研究库</h2><p>研究会汇集用户主动加入的分析块，并保留可追溯的分析上下文。</p><button className="button button-secondary" onClick={() => setStage("library")}>查看研究库 Demo</button></article>
        </div>
      </section>}
      {stage === "library" && <section className="obey-demo-library" aria-labelledby="obey-library-title"><p className="eyebrow">研究库</p><h1 id="obey-library-title">研究库 Demo 待展示</h1><p>本轮只验证将成功查询结果加入研究的反馈，不创建、保存或展示真实研究。</p><button className="button button-secondary" onClick={() => setStage("home")}><ArrowLeft aria-hidden="true" /> 返回研究首页</button></section>}
      {stage === "center" && <section aria-labelledby="obey-center-title"><header className="obey-demo-section-heading"><div><p className="eyebrow">数据中心</p><h1 id="obey-center-title">数据中心</h1><p>按已核验的用户任务组织分析入口，而不显示数据库物理结构。</p></div><span>8 个面向用户的分析板块</span></header><div className="obey-demo-center-layout"><nav className="obey-demo-board-nav" aria-label="数据中心分析板块">{boards.map((item) => <button key={item.name} aria-label={`查看${item.name}`} className={item.name === selectedBoard ? "is-selected" : ""} aria-current={item.name === selectedBoard ? "page" : undefined} onClick={() => setSelectedBoard(item.name)}><span><strong>{item.name}</strong><small>查看数据</small></span><ArrowRight aria-hidden="true" /></button>)}</nav><article className="obey-demo-board-preview"><p className="section-index">界面演示数据 · 查询成功状态</p><h2>{board.name}</h2><p>{board.description}</p><div className="obey-demo-preview-detail"><span>{board.preview}</span><strong>{board.metric}</strong></div><section className="obey-demo-direct-chart" aria-labelledby="obey-direct-chart-title"><div><p className="section-index">结果图表</p><h3 id="obey-direct-chart-title">{board.chartTitle}</h3><p>图形按数据关系选择；切换左侧板块后，结果与指标同步更新。</p></div><BoardVisual board={board} /></section></article></div></section>}
      {stage === "result" && <section aria-labelledby="obey-result-title"><header className="obey-demo-section-heading"><div><button className="obey-demo-back" onClick={() => setStage("center")}><ArrowLeft aria-hidden="true" /> 返回数据中心</button><p className="eyebrow">招聘数据 · 交互 Demo</p><h1 id="obey-result-title">招聘数据</h1><p>查询条件、图表和表格在同一成功结果状态下呈现。</p></div><p className="obey-demo-boundary">界面演示数据，不代表正式查询结果</p></header>
        <section className="obey-demo-controls" aria-label="查询条件"><div><span>时间周期</span><strong>2026 年上半年</strong></div><div><span>城市</span><strong>广州、深圳、佛山</strong></div><div><span>来源平台</span><strong>全部平台</strong></div><div><span>行业</span><strong>制造业</strong></div><button className="button button-primary" onClick={() => setQueryApplied(true)}>查询数据</button></section>
        <p className={queryApplied ? "obey-demo-success" : "obey-demo-pending"}>{queryApplied ? "查询成功 · 已应用条件：图表已根据当前查询条件更新" : "查询条件已修改，点击“查询数据”更新图表"}</p>
        {queryApplied && <><div className="obey-demo-result-grid"><section className="obey-demo-chart" aria-labelledby="obey-chart-title"><div><p className="section-index">结果概览</p><h2 id="obey-chart-title">招聘信息记录时间变化</h2><strong>286,430 <small>条演示记录</small></strong><p>2026 年 1–6 月的示例记录量按月变化；数值只用于验证图表布局。</p></div><div className="obey-demo-sparkline" aria-label="1 月至 6 月的招聘信息记录量示例折线图"><svg viewBox="0 0 600 190" role="img" aria-label="示例折线在 1 月到 6 月之间起伏上升"><path d="M20 155 L130 120 L240 135 L350 75 L460 95 L580 35" fill="none" stroke="currentColor" strokeWidth="4"/><path d="M20 170H580" stroke="currentColor" strokeOpacity=".2"/></svg><div><span>1 月</span><span>2 月</span><span>3 月</span><span>4 月</span><span>5 月</span><span>6 月</span></div></div></section><aside className="obey-demo-ranking"><p className="section-index">地区排名</p><h2>示例城市记录量</h2>{[["广州市", "96,820"],["深圳市", "88,140"],["佛山市", "41,260"]].map(([city, value]) => <div key={city}><span>{city}</span><strong>{value}</strong></div>)}<p>排名与折线图均为同一组界面演示数据。</p></aside></div>
        <section className="obey-demo-table-wrap"><h2>招聘数据表</h2><p>对应数据表提供图表的可读替代。</p><div><table aria-label="招聘数据演示表"><thead><tr><th>城市</th><th>招聘信息记录</th><th>来源平台</th><th>时间范围</th></tr></thead><tbody>{[["广州市","96,820","全部平台","2026 年上半年"],["深圳市","88,140","全部平台","2026 年上半年"],["佛山市","41,260","全部平台","2026 年上半年"]].map((row) => <tr key={row[0]}>{row.map((cell) => <td key={cell}>{cell}</td>)}</tr>)}</tbody></table></div></section>
        <section className="obey-demo-blocks" aria-labelledby="obey-blocks-title"><div><p className="eyebrow">分析块</p><h2 id="obey-blocks-title">选择要加入研究的分析结果</h2><p>只能选择本次成功查询已经呈现的图表或对应数据表。</p></div><div>{blocks.map((name) => <label key={name}><input type="checkbox" checked={selectedBlocks.has(name)} onChange={() => toggleBlock(name)} aria-label={`选择${name}`} /><span><strong>{name}</strong><small>{name === "招聘数据表" ? "对应数据表" : "图表与对应数据表"}</small></span><Check aria-hidden="true" /></label>)}</div><button className="button button-primary" disabled={selectedBlocks.size === 0} onClick={() => setJoined(true)}>加入研究</button>{joined && <p className="obey-demo-joined" role="status">已将 {selectedBlocks.size} 个分析块加入研究 Demo。<br/><small>本次操作不会创建或保存真实研究。</small></p>}</section></>}</section>}
    </div>
  );
}
