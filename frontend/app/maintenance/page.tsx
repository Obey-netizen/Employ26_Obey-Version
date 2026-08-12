import { Activity, Database, Server, ShieldAlert } from "lucide-react";
import { getDeploymentCopy } from "@/lib/deployment-copy.mjs";

export default function MaintenancePage() {
  const copy = getDeploymentCopy(process.env.NEXT_PUBLIC_EMPLOY26_DEPLOYMENT_MODE);
  return (
    <div className="product-page page-frame">
      <header className="page-intro compact">
        <div>
          <p className="eyebrow">维护中心</p>
          <h1>查看应用运行状态、数据连接和权限边界</h1>
          <p>本页是当前实施状态说明，不是实时监控。维护员只查看服务、版本、任务和错误摘要，不默认查看研究正文与完整样本。</p>
        </div>
      </header>
      <section className="maintenance-grid" aria-label="维护状态">
        <article><Activity aria-hidden="true" /><span>研究查询服务</span><strong>{copy.queryTitle}</strong><small>只读查询能力与真实数据连接状态按当前部署模式说明。</small></article>
        <article><Database aria-hidden="true" /><span>数据连接</span><strong>{copy.dataTitle}</strong><small>分析副本仅用于研究查询；禁止写入、迁移或刷新生产数据。</small></article>
        <article><Server aria-hidden="true" /><span>应用版本</span><strong>{copy.versionTitle}</strong><small>本页展示实施状态，不是实时监控。</small></article>
        <article className="status-warning"><ShieldAlert aria-hidden="true" /><span>权限状态</span><strong>{copy.authTitle}</strong><small>{copy.authDetail}</small></article>
      </section>
    </div>
  );
}
