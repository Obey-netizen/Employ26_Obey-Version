const COPIES = {
  "local-test": {
    mode: "local-test",
    bannerTitle: "测试环境 · 应用内身份认证未启用",
    bannerDetail: "仅可在本机、内网、VPN 或有外层保护的环境使用；当前不能验证真实权限拦截",
    queryTitle: "研究查询仍待服务器真实闭环核验",
    dataTitle: "Employ26 本地分析副本",
    versionTitle: "Employ26 v0.3 · local-test",
    authTitle: "应用内身份认证未启用",
    authDetail: "当前只能验收界面边界，不能声称真实越权阻止",
  },
  "public-no-auth": {
    mode: "public-no-auth",
    bannerTitle: "公网公开试运行 · 无需账户名和密码",
    bannerDetail: "任何互联网用户均可访问当前公开页面和只读 API；应用内账号、角色授权和正式下载授权尚未启用",
    queryTitle: "只读研究查询已通过服务器真实数据核验",
    dataTitle: "Employ26 只读分析副本",
    versionTitle: "Employ26 v0.3 · public-no-auth",
    authTitle: "应用内身份认证未启用",
    authDetail: "当前入口不要求账户名或密码；维护中心仍是实施状态说明，不是实时监控",
  },
};

export function getDeploymentCopy(mode) {
  const copy = COPIES[mode] ?? COPIES["local-test"];
  return Object.freeze({ ...copy });
}
