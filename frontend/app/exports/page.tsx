import { ExportConfigurator } from "@/components/export-configurator";

export default function ExportsPage() {
  return <div className="product-page page-frame"><header className="page-intro"><div><p className="eyebrow">导出中心</p><h1>预览研究导出内容和文件格式（导出任务尚未启用）</h1><p>当前页面只提供本地配置预览，尚不能选择来源研究或创建导出任务。正式导出应继承来源研究；扩大或实质改变范围时必须建立研究副本或新快照。</p></div></header><ExportConfigurator /></div>;
}
