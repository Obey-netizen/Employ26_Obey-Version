import Link from "next/link";
import { ArrowRight, CirclePlus, Clock3, Database, FlaskConical, Library } from "lucide-react";

export default function WorkbenchHomePage() {
  return (
    <div className="product-page page-frame">
      <header className="page-intro">
        <div>
          <p className="eyebrow">科研工作台</p>
          <h1>从一个清楚的问题开始研究。</h1>
          <p>研究将保存范围、指标、变量、筛选、质量层、口径和版本，便于继续与复现。</p>
        </div>
        <Link className="button button-primary" href="/research/new">
          <CirclePlus aria-hidden="true" /> 新建研究
        </Link>
      </header>
      <section className="workbench-grid" aria-label="研究入口">
        <article className="workbench-primary">
          <FlaskConical aria-hidden="true" />
          <p className="section-index">建议起点</p>
          <h2>建立新的研究问题</h2>
          <p>用三步确定问题、数据范围和起始分析结构，之后进入统一科研工作区。</p>
          <Link href="/research/new">开始构建 <ArrowRight aria-hidden="true" /></Link>
        </article>
        <article>
          <Library aria-hidden="true" />
          <h2>项目级研究库</h2>
          <p>查看草稿、已归档研究与不可变快照。当前测试阶段不区分“我的研究”。</p>
          <Link href="/research">打开研究库 <ArrowRight aria-hidden="true" /></Link>
        </article>
        <article className="workbench-data-entry">
          <Database aria-hidden="true" />
          <p className="section-index">当前数据</p>
          <h2>查看数据库中的招聘数据</h2>
          <p>查看记录总量、平台、时间边界和原始城市文本分布，并核查它们来自哪些只读聚合视图。</p>
          <Link href="/data">浏览当前数据 <ArrowRight aria-hidden="true" /></Link>
        </article>
        <article>
          <Clock3 aria-hidden="true" />
          <h2>最近研究</h2>
          <p>尚无服务端研究记录。创建研究后，这里显示可继续的草稿。</p>
          <span className="status-chip">等待第一项研究</span>
        </article>
      </section>
    </div>
  );
}
