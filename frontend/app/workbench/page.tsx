import Link from "next/link";
import { ArrowRight, CirclePlus, Clock3, Database, FlaskConical, Library } from "lucide-react";

export default function WorkbenchHomePage() {
  return (
    <div className="product-page page-frame">
      <header className="page-intro">
        <div>
          <p className="eyebrow">科研工作台</p>
          <h1>创建研究，设置研究问题、数据范围和分析变量</h1>
          <p>每项研究会保存范围、指标、变量、筛选、质量层、统计口径和版本，便于继续分析、创建快照和复现。</p>
        </div>
        <Link className="button button-primary" href="/research/new">
          <CirclePlus aria-hidden="true" /> 创建研究
        </Link>
      </header>
      <section className="workbench-grid" aria-label="研究入口">
        <article className="workbench-primary">
          <FlaskConical aria-hidden="true" />
          <p className="section-index">建议起点</p>
          <h2>创建一项研究</h2>
          <p>用三步设置研究名称与问题、起始分析结构和数据范围，之后进入统一科研工作区。</p>
          <Link href="/research/new">创建研究 <ArrowRight aria-hidden="true" /></Link>
        </article>
        <article>
          <Library aria-hidden="true" />
          <h2>项目级研究库</h2>
          <p>查看草稿、已归档研究与不可变快照。当前测试阶段不区分“我的研究”。</p>
          <Link href="/research">查看研究库 <ArrowRight aria-hidden="true" /></Link>
        </article>
        <article className="workbench-data-entry">
          <Database aria-hidden="true" />
          <p className="section-index">当前数据</p>
          <h2>核查当前招聘信息记录</h2>
          <p>查看记录总量、来源平台、日期边界和原始城市文本分布，并核查这些统计来自哪些只读聚合视图。</p>
          <Link href="/data">查看当前招聘数据 <ArrowRight aria-hidden="true" /></Link>
        </article>
        <article>
          <Clock3 aria-hidden="true" />
          <h2>继续已有研究</h2>
          <p>前往项目级研究库查看可继续的草稿、已归档研究和研究快照数量。</p>
          <Link href="/research">查看研究库 <ArrowRight aria-hidden="true" /></Link>
        </article>
      </section>
    </div>
  );
}
