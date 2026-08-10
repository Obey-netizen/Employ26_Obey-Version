import { Activity, Database, Server, ShieldAlert } from "lucide-react";

export default function MaintenancePage() {
  return (
    <div className="product-page page-frame">
      <header className="page-intro compact">
        <div>
          <p className="eyebrow">维护中心</p>
          <h1>运行状态与受控诊断</h1>
          <p>维护员只查看服务、版本、任务和错误摘要，不默认查看研究正文与完整样本。</p>
        </div>
      </header>
      <section className="maintenance-grid" aria-label="维护状态">
        <article><Activity aria-hidden="true" /><span>API 状态</span><strong>待试运行核验</strong><small>不以历史进程代替新站状态</small></article>
        <article><Database aria-hidden="true" /><span>数据连接</span><strong>Employ26 · 只读阶段</strong><small>禁止连接 eps 执行写操作</small></article>
        <article><Server aria-hidden="true" /><span>应用版本</span><strong>v0.3 · 本地实施中</strong><small>基线 382d056</small></article>
        <article className="status-warning"><ShieldAlert aria-hidden="true" /><span>权限状态</span><strong>身份认证未启用</strong><small>只能验收界面边界，不能声称真实越权阻止</small></article>
      </section>
    </div>
  );
}
