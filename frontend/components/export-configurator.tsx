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
  return <section className="export-configurator"><div className="export-options"><div><p className="section-index">导出内容</p><h2>选择科研材料包含什么</h2>{contents.map((item) => <label key={item}><input type="checkbox" checked={selected.includes(item)} onChange={() => toggle(item)} /><span>{item}</span>{selected.includes(item) ? <Check aria-hidden="true" /> : null}</label>)}</div><div><p className="section-index">文件格式</p><h2>格式需通过工程核验</h2>{formats.map((item) => <label key={item}><input type="radio" name="format" checked={format === item} onChange={() => setFormat(item)} /><span>{item}</span>{format === item ? <Check aria-hidden="true" /> : null}</label>)}<div className="export-warning"><AlertTriangle aria-hidden="true" /><p>CSV / XLSX 尚未通过正式工程核查，不在当前可选格式中。</p></div></div></div><aside className="export-preview"><FileClock aria-hidden="true" /><p className="section-index">配置预览</p><h2>尚未选择来源研究</h2><dl><div><dt>内容</dt><dd>{count} 项</dd></div><div><dt>格式</dt><dd>{format}</dd></div><div><dt>质量层</dt><dd>继承来源研究</dd></div><div><dt>估算行数</dt><dd>待来源研究与查询结果</dd></div><div><dt>文件大小</dt><dd>待估算</dd></div></dl><button className="button button-primary" type="button" disabled><Download aria-hidden="true" />创建导出任务</button><small>导出任务接口将在快照与查询适配完成后启用。</small></aside></section>;
}
