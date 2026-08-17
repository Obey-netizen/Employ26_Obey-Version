import { ExportConfigurator } from "@/components/export-configurator";

export default function ExportsPage() {
  return <div className="product-page page-frame"><header className="page-intro"><div><p className="eyebrow">导出中心</p><h1>下载服务端冻结的研究分析块</h1><p>当前开放 CSV 与 XLSX。导出始终继承服务端冻结来源，且需在任务完成后获取短期下载授权；PDF、Word、ZIP 等格式会在实际生成、解析和打开验证完成前保持隐藏。</p></div></header><ExportConfigurator /></div>;
}
