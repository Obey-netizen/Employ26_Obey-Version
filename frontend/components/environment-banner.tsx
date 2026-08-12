import { ShieldAlert } from "lucide-react";
import { getDeploymentCopy } from "@/lib/deployment-copy.mjs";

export function EnvironmentBanner() {
  const copy = getDeploymentCopy(process.env.NEXT_PUBLIC_EMPLOY26_DEPLOYMENT_MODE);
  return (
    <div className="environment-banner" role="status">
      <ShieldAlert aria-hidden="true" />
      <span>{copy.bannerTitle}</span>
      <span className="environment-note">{copy.bannerDetail}</span>
    </div>
  );
}
