import { NewResearchWizard } from "@/components/new-research-wizard";

export default function NewResearchPage() {
  return <div className="product-page narrow-page page-frame"><header className="page-intro compact"><div><p className="eyebrow">新建研究</p><h1>把问题变成可复查的研究定义</h1><p>三步只建立起始结构；进入工作区后仍可调整变量、筛选和质量层。</p></div></header><NewResearchWizard /></div>;
}
