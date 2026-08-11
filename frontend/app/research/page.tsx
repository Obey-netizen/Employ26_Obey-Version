import Link from "next/link";
import { CirclePlus } from "lucide-react";
import { ResearchLibrary } from "@/components/research-library";

export default function ResearchLibraryPage() {
  return <div className="product-page page-frame"><header className="page-intro"><div><p className="eyebrow">项目级研究库</p><h1>管理研究、归档状态和研究快照</h1><p>测试阶段使用单一项目级研究库，不区分“我的研究”。研究定义保存在项目服务器测试空间，身份认证尚未启用。</p></div><Link className="button button-primary" href="/research/new"><CirclePlus aria-hidden="true" />创建研究</Link></header><ResearchLibrary /></div>;
}
