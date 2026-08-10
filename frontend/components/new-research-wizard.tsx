"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, FlaskConical } from "lucide-react";
import { RESEARCH_TEMPLATES } from "@/lib/research";

export function NewResearchWizard() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [question, setQuestion] = useState("");
  const [description, setDescription] = useState("");
  const [template, setTemplate] = useState("blank");
  const [dateRange, setDateRange] = useState("最近完整自然月（待数据源核验）");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (step < 3) return setStep(step + 1);
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/research-api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, question, description, template, dateRange }),
      });
      if (!response.ok) throw new Error("研究保存失败");
      const item = (await response.json()) as { id: string };
      router.push(`/research/${item.id}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "研究保存失败");
      setSubmitting(false);
    }
  }

  return (
    <form className="research-wizard" onSubmit={submit}>
      <ol className="wizard-steps" aria-label="新建研究步骤">
        {["研究问题", "起始结构", "范围确认"].map((label, index) => (
          <li className={step >= index + 1 ? "is-active" : ""} key={label} aria-current={step === index + 1 ? "step" : undefined}>
            <span>{step > index + 1 ? <Check aria-hidden="true" /> : index + 1}</span>{label}
          </li>
        ))}
      </ol>

      {step === 1 ? (
        <fieldset>
          <legend>先写下这项研究要回答什么</legend>
          <label>研究名称<input required value={name} onChange={(event) => setName(event.target.value)} placeholder="例如：2025 年广东城市招聘记录变化" /></label>
          <label>研究问题<textarea required rows={4} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="用一句可核查的问题描述研究目标" /></label>
          <label>补充说明（可选）<textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="记录背景、预期比较或边界" /></label>
        </fieldset>
      ) : null}

      {step === 2 ? (
        <fieldset>
          <legend>选择一个起始分析结构</legend>
          <p className="field-help">模板只预填变量角色，不代表产品默认研究方向。</p>
          <div className="template-grid">
            {RESEARCH_TEMPLATES.map((item) => (
              <label className={template === item.id ? "is-selected" : ""} key={item.id}>
                <input type="radio" name="template" value={item.id} checked={template === item.id} onChange={() => setTemplate(item.id)} />
                <FlaskConical aria-hidden="true" /><strong>{item.name}</strong><span>{item.description}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      {step === 3 ? (
        <fieldset>
          <legend>确认数据范围与测试边界</legend>
          <label>时间范围<select value={dateRange} onChange={(event) => setDateRange(event.target.value)}><option>最近完整自然月（待数据源核验）</option><option>2025 年全年（需完整性核验）</option><option>自定义区间（进入工作区设置）</option></select></label>
          <div className="scope-confirmation">
            <p><strong>地理：</strong>广东省及 21 个地级市</p>
            <p><strong>平台：</strong>前程无忧、猎聘、智联招聘</p>
            <p><strong>默认质量层：</strong>已验证、高置信度</p>
            <p><strong>持久化：</strong>服务器测试空间；身份认证尚未启用</p>
          </div>
        </fieldset>
      ) : null}

      {error ? <p className="inline-error" role="alert">{error}</p> : null}
      <div className="wizard-actions">
        <button className="button button-secondary" type="button" onClick={() => step === 1 ? router.push("/research") : setStep(step - 1)}>
          <ArrowLeft aria-hidden="true" />{step === 1 ? "返回研究库" : "上一步"}
        </button>
        <button className="button button-primary" type="submit" disabled={submitting || (step === 1 && (!name.trim() || !question.trim()))}>
          {step === 3 ? (submitting ? "正在保存…" : "创建并进入工作区") : "下一步"}<ArrowRight aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
