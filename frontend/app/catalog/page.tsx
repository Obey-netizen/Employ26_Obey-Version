import Link from "next/link";
import { AlertTriangle, ArrowRight, Database, Layers3, TableProperties } from "lucide-react";

const groups = [
  { name: "招聘信息记录", type: "共同事实底座", count: "约千万级 · 权威口径待核验", status: "受控可用" },
  { name: "职业分类结果", type: "派生结果 / 质量证据", count: "生产模型版本待核验", status: "待版本登记" },
  { name: "技能抽取结果", type: "派生结果 / 质量证据", count: "覆盖率 79% · 精确率 72%", status: "限制常显" },
  { name: "专业匹配结果", type: "派生结果 / 质量证据", count: "评估口径待工程核验", status: "待版本登记" },
];

export default function CatalogPage() {
  return (
    <div className="product-page page-frame">
      <header className="page-intro">
        <div><p className="eyebrow">数据目录</p><h1>可研究的数据、变量与版本</h1><p>目录描述数据可以如何使用，也明确哪些版本、完整性和权威总量尚未核验。</p></div>
        <Link className="button button-primary" href="/data">浏览当前数据 <ArrowRight aria-hidden="true" /></Link>
      </header>
      <section className="catalog-summary">
        <article><Database aria-hidden="true" /><span>分析数据库</span><strong>Employ26</strong><small>实测 Dashboard 分析副本</small></article>
        <article><TableProperties aria-hidden="true" /><span>物化视图</span><strong>54</strong><small>实测 `mv_dash_*`</small></article>
        <article><Layers3 aria-hidden="true" /><span>上游仓库</span><strong>eps</strong><small>禁止新站执行写操作</small></article>
        <article className="status-warning"><AlertTriangle aria-hidden="true" /><span>最近完整月</span><strong>待核验</strong><small>不能用当前日期简单推算</small></article>
      </section>
      <section className="catalog-table" aria-labelledby="catalog-title">
        <div className="section-heading"><p className="section-index">数据组</p><h2 id="catalog-title">事实底座与派生结果分开登记</h2></div>
        <div role="table" aria-label="数据目录">
          <div className="catalog-row catalog-head" role="row"><span role="columnheader">数据组</span><span role="columnheader">性质</span><span role="columnheader">当前事实</span><span role="columnheader">状态</span></div>
          {groups.map((group) => <div className="catalog-row" role="row" key={group.name}><strong role="cell">{group.name}</strong><span role="cell">{group.type}</span><span role="cell">{group.count}</span><span role="cell" className="status-chip">{group.status}</span></div>)}
        </div>
      </section>
    </div>
  );
}
