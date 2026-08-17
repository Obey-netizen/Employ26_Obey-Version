import { ExportConfigurator } from "@/components/export-configurator";

export default function ExportsPage() {
  return <div className="product-page page-frame">
    <header className="page-intro">
      <div>
        <p className="eyebrow">导出中心</p>
        <h1>下载服务端冻结的研究分析块</h1>
        <p>当前可创建 Markdown、CSV 与 PDF 三种下载任务。每项导出仅使用所选研究中的服务端冻结分析块；测试环境中的任务、产物与下载授权保存在内存中，服务重启后会清空。</p>
      </div>
    </header>
    <ExportConfigurator />
  </div>;
}
