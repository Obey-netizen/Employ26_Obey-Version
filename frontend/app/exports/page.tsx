import { ExportConfigurator } from "@/components/export-configurator";

export default function ExportsPage() {
  return <div className="product-page page-frame"><header className="page-intro"><div><p className="eyebrow">导出中心</p><h1>从研究快照配置科研材料</h1><p>导出默认继承来源研究，可缩小范围；扩大或实质改变范围时必须建立研究副本或新快照。</p></div></header><ExportConfigurator /></div>;
}
