import { Activity, Database, Server, ShieldAlert } from "lucide-react";

export default function MaintenancePage() {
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
        <article><Activity aria-hidden="true" /><span>研究查询服务</span><strong>服务器真实闭环未验证</strong><small>阶段 5 本地代码已实现；FastAPI、PostgreSQL、真实 API 与浏览器查询尚未验收</small></article>
        <article><Database aria-hidden="true" /><span>数据连接</span><strong>本地尚未连接核验</strong><small>服务器阶段 4 曾验证只读连接；禁止对 eps 执行写入、迁移或刷新</small></article>
        <article><Server aria-hidden="true" /><span>应用版本</span><strong>Employ26 v0.3</strong><small>COPY-001 本地实现；尚未推送、合并或部署，本页不是实时监控</small></article>
        <article className="status-warning"><ShieldAlert aria-hidden="true" /><span>权限状态</span><strong>身份认证未启用</strong><small>只能验收界面边界，不能声称真实越权阻止</small></article>
      </section>
    </div>
  );
}
