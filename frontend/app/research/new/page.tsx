import { NewResearchWizard } from "@/components/new-research-wizard";

export default function NewResearchPage() {
  return <div className="product-page narrow-page page-frame"><header className="page-intro compact"><div><p className="eyebrow">创建研究</p><h1>创建研究，定义问题、起始分析结构和数据范围</h1><p>三步只保存研究的起始定义，不会执行招聘数据查询；进入工作区后仍可调整变量、筛选和质量层。</p></div></header><NewResearchWizard /></div>;
}
