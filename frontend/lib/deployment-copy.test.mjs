import test from "node:test";
import assert from "node:assert/strict";
import { getDeploymentCopy } from "./deployment-copy.mjs";

test("protected public IP mode names outer protection without claiming app auth", () => {
  const copy = getDeploymentCopy("protected-public-ip");
  assert.equal(copy.bannerTitle, "公网受保护试运行 · 应用内身份认证尚未启用");
  assert.match(copy.bannerDetail, /Caddy 外层认证/);
  assert.match(copy.authDetail, /不是应用内账号或角色授权/);
  assert.doesNotMatch(JSON.stringify(copy), /尚未部署|服务器真实闭环未验证|本地尚未连接核验/);
});

test("unknown mode falls back to the conservative local-test wording", () => {
  const copy = getDeploymentCopy("unexpected");
  assert.equal(copy.mode, "local-test");
  assert.match(copy.bannerTitle, /测试环境/);
  assert.match(copy.authTitle, /应用内身份认证未启用/);
});
