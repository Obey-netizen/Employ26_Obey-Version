import test from "node:test";
import assert from "node:assert/strict";
import { getDeploymentCopy } from "./deployment-copy.mjs";

test("public no-auth mode states unrestricted public access", () => {
  const copy = getDeploymentCopy("public-no-auth");
  assert.equal(copy.bannerTitle, "公网公开试运行 · 无需账户名和密码");
  assert.match(copy.bannerDetail, /任何互联网用户/);
  assert.match(copy.authTitle, /应用内身份认证未启用/);
  assert.doesNotMatch(JSON.stringify(copy), /外层认证已启用|公网受保护/);
});

test("unknown mode falls back to the conservative local-test wording", () => {
  const copy = getDeploymentCopy("unexpected");
  assert.equal(copy.mode, "local-test");
  assert.match(copy.bannerTitle, /测试环境/);
  assert.match(copy.authTitle, /应用内身份认证未启用/);
});
