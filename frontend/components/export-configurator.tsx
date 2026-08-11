"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Check, Download, FileClock } from "lucide-react";

const contents = ["研究定义", "图表", "同数据表格", "证据摘要", "人工研判", "方法与质量"];
const formats = ["PDF", "Markdown"];

export function ExportConfigurator() {
  const [selected, setSelected] = useState(["研究定义", "图表", "同数据表格", "方法与质量"]);
  const [format, setFormat] = useState("PDF");
  const count = useMemo(() => selected.length, [selected]);
  function toggle(item: string) { setSelected(selected.includes(item) ? selected.filter((value) => value !== item) : [...selected, item]); }
  return <section className="export-configurator"><div className="export-options"><div><p className="section-index">导出内容预览</p><h2>选择科研材料计划包含的内容</h2>{contents.map((item) => <label key={item}><input type="checkbox" checked={selected.includes(item)} onChange={() => toggle(item)} /><span>{item}</span>{selected.includes(item) ? <Check aria-hidden="true" /> : null}</label>)}</div><div><p className="section-index">文件格式预览</p><h2>当前格式仍需正式工程核验</h2>{formats.map((item) => <label key={item}><input type="radio" name="format" checked={format === item} onChange={() => setFormat(item)} /><span>{item}</span>{format === item ? <Check aria-hidden="true" /> : null}</label>)}<div className="export-warning"><AlertTriangle aria-hidden="true" /><p>PDF 和 Markdown 尚未完成正式工程核验；CSV 与 XLSX 尚未核查，因此不在当前预览选项中。</p></div></div></div><aside className="export-preview"><FileClock aria-hidden="true" /><p className="section-index">本页配置预览</p><h2>来源研究选择尚未启用</h2><dl><div><dt>计划内容</dt><dd>{count} 项</dd></div><div><dt>计划格式</dt><dd>{format}</dd></div><div><dt>质量层</dt><dd>待继承来源研究</dd></div><div><dt>估算行数</dt><dd>待来源研究与查询结果</dd></div><div><dt>文件大小</dt><dd>待估算</dd></div></dl><button className="button button-primary" type="button" disabled><Download aria-hidden="true" />创建导出任务</button><small>当前选择只用于本页预览，不会保存为导出任务。来源研究选择和导出任务接口均尚未启用。</small></aside></section>;
}
