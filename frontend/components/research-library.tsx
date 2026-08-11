"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { Archive, ArrowRight, CirclePlus, Copy, FileClock, Search } from "lucide-react";
import { getResearchMetricLabel, type Research } from "@/lib/research";
import { fetcher } from "@/lib/api";

export function ResearchLibrary() {
  const { data, error, isLoading, mutate } = useSWR<{ items: Research[] }>("/research-api/research", fetcher);
  const items = data?.items ?? [];
  const [busyAction, setBusyAction] = useState("");
  const [actionMessage, setActionMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  async function setArchived(item: Research) {
    const restoring = item.status === "archived";
    const action = restoring ? "恢复" : "归档";
    setBusyAction(`${action}-${item.id}`);
    setActionMessage(null);
    try {
      const response = await fetch(`/research-api/research/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: restoring ? "draft" : "archived" }),
      });
      if (!response.ok) throw new Error(`${action}请求未成功`);
      await mutate();
      setActionMessage({ kind: "success", text: `研究“${item.name}”已${action}。` });
    } catch {
      setActionMessage({ kind: "error", text: `研究“${item.name}”未能${action}，研究状态没有改变。请重试${action}研究。` });
    } finally {
      setBusyAction("");
    }
  }

  async function duplicate(item: Research) {
    setBusyAction(`复制-${item.id}`);
    setActionMessage(null);
    try {
      const response = await fetch("/research-api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: `${item.name}（副本）`, question: item.question, description: item.description }),
      });
      if (!response.ok) throw new Error("复制请求未成功");
      await mutate();
      setActionMessage({ kind: "success", text: `已创建研究“${item.name}”的草稿副本。` });
    } catch {
      setActionMessage({ kind: "error", text: `研究“${item.name}”未能复制，原研究没有改变。请重试复制研究。` });
    } finally {
      setBusyAction("");
    }
  }

  return (
    <section className="research-library" aria-label="项目级研究库">
      <div className="library-toolbar">
        <label className="search-field">
          <Search aria-hidden="true" />
          <span>研究搜索（尚未启用）</span>
          <input type="search" aria-label="研究搜索（尚未启用）" placeholder="研究数量增加后启用" disabled />
        </label>
        <span>{items.length} 项研究</span>
      </div>
      {error ? <div className="inline-error" role="alert"><p>项目级研究库未能读取，研究列表没有更新。页面其他内容仍可使用。</p><button className="button button-secondary" type="button" onClick={() => void mutate()}>重新读取研究库</button></div> : null}
      {actionMessage ? <div className={actionMessage.kind === "error" ? "inline-error" : "inline-status"} role={actionMessage.kind === "error" ? "alert" : "status"}>{actionMessage.text}</div> : null}
      {isLoading ? <p className="empty-state" role="status">正在读取项目服务器测试空间中的研究…</p> : null}
      {!isLoading && !error && !items.length ? (
        <div className="empty-state bordered">
          <FileClock aria-hidden="true" />
          <h2>项目级研究库中还没有研究</h2>
          <p>创建第一项研究后，研究定义、快照数量和归档状态会保存在项目服务器测试空间。</p>
          <Link className="button button-primary" href="/research/new"><CirclePlus aria-hidden="true" /> 创建研究</Link>
        </div>
      ) : null}
      <div className="research-list">
        {items.map((item) => {
          const archiveAction = item.status === "archived" ? "恢复" : "归档";
          return <article key={item.id}>
            <div className="research-status-row">
              <span className={`status-chip ${item.status}`}>{item.status === "archived" ? "已归档" : "草稿"}</span>
              <time dateTime={item.updatedAt}>更新于 {new Date(item.updatedAt).toLocaleString("zh-CN")}</time>
            </div>
            <h2>{item.name}</h2>
            <p className="research-question">{item.question}</p>
            <dl>
              <div><dt>指标</dt><dd>{getResearchMetricLabel(item.definition.metric)}</dd></div>
              <div><dt>范围</dt><dd>{item.definition.dateRange}</dd></div>
              <div><dt>快照</dt><dd>{item.snapshots.length}</dd></div>
            </dl>
            <div className="research-row-actions">
              <Link href={`/research/${item.id}`}>打开研究工作区 <ArrowRight aria-hidden="true" /></Link>
              <button type="button" disabled={Boolean(busyAction)} onClick={() => duplicate(item)}><Copy aria-hidden="true" />{busyAction === `复制-${item.id}` ? "正在复制研究" : "复制研究"}</button>
              <button type="button" disabled={Boolean(busyAction)} onClick={() => setArchived(item)}><Archive aria-hidden="true" />{busyAction === `${archiveAction}-${item.id}` ? `正在${archiveAction}研究` : `${archiveAction}研究`}</button>
            </div>
          </article>
        } )}
      </div>
    </section>
  );
}
