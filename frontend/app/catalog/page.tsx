import Link from "next/link";
import { AlertTriangle, ArrowRight, BarChart3, Database, Layers3, TableProperties } from "lucide-react";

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
        <div><p className="eyebrow">数据目录</p><h1>查看可用于研究的数据组、分析变量和版本状态</h1><p>目录说明每类数据的现实含义和研究用途，也列出尚未核验的版本、完整性与统计口径。</p></div>
        <Link className="button button-primary" href="/data">查看当前招聘数据 <ArrowRight aria-hidden="true" /></Link>
      </header>
      <section className="catalog-summary">
        <article><Database aria-hidden="true" /><span>项目分析副本</span><strong>Employ26</strong><small>分析数据库的技术名称；本项目只读使用</small></article>
        <article><TableProperties aria-hidden="true" /><span>只读聚合视图</span><strong>54 张</strong><small>PostgreSQL 物化视图（mv_dash_*），用于读取预先计算的统计结果</small></article>
        <article><Layers3 aria-hidden="true" /><span>上游数据源</span><strong>eps</strong><small>技术名称；新站禁止写入、迁移或刷新</small></article>
        <article className="status-warning"><AlertTriangle aria-hidden="true" /><span>最近完整月</span><strong>待核验</strong><small>不能用当前日期简单推算</small></article>
      </section>
      <section className="catalog-dashboards" aria-labelledby="dashboard-assets-title">
        <div className="section-heading">
          <p className="section-index">可查看分析仪表盘</p>
          <h2 id="dashboard-assets-title">从数据资产进入可核查的分析画布</h2>
        </div>
        <article className="catalog-dashboard-asset">
          <div className="catalog-dashboard-icon" aria-hidden="true"><BarChart3 /></div>
          <div className="catalog-dashboard-copy">
            <p className="catalog-dashboard-kicker">只读分析仪表盘 · 远端 Employ26 分析副本</p>
            <h3>招聘数据分析</h3>
            <p>查看平台构成、按月趋势、城市招聘 Top 15、公司行业 Top 15，以及学历、经验和公司规模分布。</p>
            <dl className="catalog-dashboard-meta">
              <div><dt>当前范围</dt><dd>10,520,753 条原始招聘信息记录 · 3 个平台</dd></div>
              <div><dt>数据边界</dt><dd>记录不等于真实岗位；最近完整月、去重口径与跨期可比性仍待核验</dd></div>
            </dl>
          </div>
          <div className="catalog-dashboard-actions">
            <span className="status-chip catalog-dashboard-status">可查看</span>
            <Link className="button button-primary" href="/jobs">查看招聘数据分析 <ArrowRight aria-hidden="true" /></Link>
            <Link className="text-link" href="/methodology">查看数据口径</Link>
          </div>
        </article>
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
