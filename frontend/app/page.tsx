import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  Database,
  FileCheck2,
  FlaskConical,
  Layers3,
  ShieldCheck,
} from "lucide-react";
import { EnvironmentBanner } from "@/components/environment-banner";

const flow = ["构建研究", "核查证据", "固化快照", "配置导出"];

export default function LandingPage() {
  return (
    <div className="landing-page">
      <EnvironmentBanner />
      <header className="landing-header page-frame" aria-label="产品导航">
        <Link href="/" className="wordmark" aria-label="Employ26 首页">
          <span className="wordmark-mark" aria-hidden="true">E26</span>
          <span>
            <strong>Employ26</strong>
            <small>广东招聘数据科研工作台</small>
          </span>
        </Link>
        <nav className="landing-links" aria-label="次要入口">
          <Link href="/methodology">方法与质量</Link>
          <Link href="/maintenance">维护中心</Link>
        </nav>
      </header>

      <main id="main-content">
        <section className="hero-section page-frame" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow">Humanist Digital Research Studio · v0.3</p>
            <h1 id="hero-title">查看广东招聘信息记录，建立可追溯、可复现、可导出的科研分析</h1>
            <p className="hero-lede">
              Employ26 帮助项目核心负责人从招聘信息记录中完成可追溯、可复现、可导出的科研分析。
              系统呈现事实、比较条件和质量限制，研究结论由负责人独立研判。
            </p>
            <div className="hero-actions">
              <Link className="button button-primary" href="/workbench">
                进入科研工作台 <ArrowRight aria-hidden="true" />
              </Link>
              <Link className="text-link" href="/methodology">
                先了解数据口径
              </Link>
            </div>
          </div>
          <div className="research-flow" aria-label="研究流程预览">
            <div className="flow-heading">
              <FlaskConical aria-hidden="true" />
              <span>一条完整研究链路</span>
            </div>
            <ol>
              {flow.map((item, index) => (
                <li key={item}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <strong>{item}</strong>
                </li>
              ))}
            </ol>
            <p>系统不自动生成原因、政策建议或预测。</p>
          </div>
        </section>

        <section className="status-section" aria-labelledby="status-title">
          <div className="page-frame status-grid">
            <div>
              <p className="section-index">01 · 当前可研究数据</p>
              <h2 id="status-title">查看当前可研究的数据范围与未核验项</h2>
            </div>
            <div className="status-ledger">
              <div>
                <span>地理范围</span>
                <strong>广东省 · 21 个地级市</strong>
                <small>全国、省际与区县研究不在第一阶段范围</small>
              </div>
              <div>
                <span>数据规模</span>
                <strong>10,520,753 条招聘信息记录</strong>
                <small>当前实测总量；去重口径与最近完整月仍待工程核验</small>
              </div>
              <div>
                <span>平台范围</span>
                <strong>前程无忧 · 猎聘 · 智联招聘</strong>
                <small>跨期比较必须同时满足平台和采集口径一致</small>
              </div>
              <div className="status-warning">
                <span>技能抽取限制</span>
                <strong>覆盖率 79% · 精确率 72%</strong>
                <small>两项均未达到历史目标；探索性结果不会被静默纳入</small>
              </div>
            </div>
          </div>
        </section>

        <section className="capability-section page-frame" aria-labelledby="capability-title">
          <div className="section-heading">
            <p className="section-index">02 · 研究闭环</p>
            <h2 id="capability-title">通过研究定义、证据核查和快照导出配置保存分析过程</h2>
          </div>
          <div className="capability-list">
            <article>
              <Layers3 aria-hidden="true" />
              <p className="article-number">A</p>
              <h3>构建研究</h3>
              <p>设置范围、指标、观察维度、比较维度、筛选与 NLP 质量层。</p>
              <Link href="/workbench">打开研究首页 <ArrowRight aria-hidden="true" /></Link>
            </article>
            <article>
              <BookOpenCheck aria-hidden="true" />
              <p className="article-number">B</p>
              <h3>核查证据</h3>
              <p>让聚合结果回到样本，并持续显示分母、缺失、版本和可比性。</p>
              <Link href="/methodology">查看质量规则 <ArrowRight aria-hidden="true" /></Link>
            </article>
            <article>
              <FileCheck2 aria-hidden="true" />
              <p className="article-number">C</p>
              <h3>固化与导出</h3>
              <p>创建不可变快照，再预览科研材料的内容、字段、质量层和格式；导出任务尚未启用。</p>
              <Link href="/exports">进入导出中心 <ArrowRight aria-hidden="true" /></Link>
            </article>
          </div>
        </section>

        <section className="method-section" aria-labelledby="method-title">
          <div className="page-frame method-grid">
            <div className="method-illustration" aria-hidden="true">
              <Database />
              <span />
              <ShieldCheck />
              <span />
              <FileCheck2 />
            </div>
            <div>
              <p className="section-index">03 · 方法透明</p>
              <h2 id="method-title">区分系统提供的事实、比较条件与负责人人工研判</h2>
              <p>
                一条招聘信息记录不等于一个真实岗位空缺或就业人数。系统只呈现确定性事实、
                确定性比较与质量信息；人工研判不会被伪装成系统结论。
              </p>
              <div className="method-actions">
                <Link className="button button-secondary" href="/methodology">阅读方法与质量</Link>
                <Link className="text-link" href="/maintenance">进入维护中心</Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer page-frame">
        <span>Employ26 · 科研工作台 v0.3</span>
        <span>测试环境：身份认证与正式权限尚未启用</span>
      </footer>
    </div>
  );
}
