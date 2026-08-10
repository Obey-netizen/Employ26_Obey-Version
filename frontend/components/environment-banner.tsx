import { ShieldAlert } from "lucide-react";

export function EnvironmentBanner() {
  return (
    <div className="environment-banner" role="status">
      <ShieldAlert aria-hidden="true" />
      <span>测试环境 · 身份认证未启用</span>
      <span className="environment-note">仅限本机、内网、VPN 或有外层保护的访问环境</span>
    </div>
  );
}
