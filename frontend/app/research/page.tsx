import Link from "next/link";
import { CirclePlus } from "lucide-react";
import { ResearchLibrary } from "@/components/research-library";

export default function ResearchLibraryPage() {
  return <div className="product-page page-frame"><header className="page-intro"><div><p className="eyebrow">项目级研究库</p><h1>研究、快照与复现</h1><p>测试阶段使用单一项目研究库，不区分“我的研究”。研究配置保存在服务端测试空间。</p></div><Link className="button button-primary" href="/research/new"><CirclePlus aria-hidden="true" />新建研究</Link></header><ResearchLibrary /></div>;
}
