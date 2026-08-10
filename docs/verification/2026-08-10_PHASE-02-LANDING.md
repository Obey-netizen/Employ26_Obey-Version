# 阶段 2 验证：设计令牌、产品壳层与 Landing

> 日期：2026-08-10  
> 对应决策：IA-001、UI-001、UI-002、UX-004、AUTH-001

## 已完成

- 四段式统一 Landing。
- 唯一主要行动“进入科研工作台”。
- 方法与质量、维护中心次入口。
- 路由感知的新旧产品壳层隔离。
- 测试环境状态常显。
- 360–1440px 响应式规则、焦点环、44px 触控和 reduced-motion。

## 已执行验证

- `git diff --check`：待本阶段提交前执行。
- 代码冲突标记扫描：待本阶段提交前执行。
- 敏感信息扫描：沿用阶段 0 规则，待本阶段提交前执行。

## 服务器验证结果

- 本机 `npm ci`：npm 11.12.1 在 Node 24.15.0 下以内部 `Exit handler never called` 失败；锁文件未修改。
- TypeScript `tsc --noEmit`：通过，无错误输出。
- Next.js `next build --webpack`：通过；20 个静态/动态页面与 3 个研究 API 路由完成编译、类型检查和页面生成。
- Turbopack 默认 build：因测试环境 `node_modules` 使用跨目录 junction，被 Turbopack 拒绝；改用 Webpack 后通过。这是依赖复用方式限制，不是源代码错误。
- ESLint：首次运行发现正式基线缺少 `eslint.config.mjs`；已新增 Next.js 16 flat config，等待下一提交同步后复跑。

## 尚未执行

- 浏览器多视口截图与控制台核查：等待构建成功后执行。

未执行项不得写成通过。
