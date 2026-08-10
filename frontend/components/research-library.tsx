"use client";

import Link from "next/link";
import useSWR from "swr";
import { Archive, ArrowRight, CirclePlus, Copy, FileClock, Search } from "lucide-react";
import type { Research } from "@/lib/research";
import { fetcher } from "@/lib/api";

export function ResearchLibrary() {
  const { data, error, isLoading, mutate } = useSWR<{ items: Research[] }>("/research-api/research", fetcher);
  const items = data?.items ?? [];

  async function setArchived(item: Research) {
    await fetch(`/research-api/research/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: item.status === "archived" ? "draft" : "archived" }),
    });
    await mutate();
  }

  async function duplicate(item: Research) {
    await fetch("/research-api/research", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: `${item.name}（副本）`, question: item.question, description: item.description }),
    });
    await mutate();
  }

  return (
    <section className="research-library" aria-label="项目级研究库">
      <div className="library-toolbar">
        <label className="search-field">
          <Search aria-hidden="true" />
          <span className="sr-only">搜索研究</span>
          <input type="search" placeholder="搜索将在研究数量增加后启用" disabled />
        </label>
        <span>{items.length} 项研究</span>
      </div>
      {error ? <div className="inline-error" role="alert">研究库加载失败，旧页面内容未被清空。请稍后重试。</div> : null}
      {isLoading ? <p className="empty-state">正在读取服务端测试空间…</p> : null}
      {!isLoading && !items.length ? (
        <div className="empty-state bordered">
          <FileClock aria-hidden="true" />
          <h2>项目研究库还是空的</h2>
          <p>创建第一项研究后，草稿、快照和归档状态会保存在服务器测试空间。</p>
          <Link className="button button-primary" href="/research/new"><CirclePlus aria-hidden="true" /> 新建研究</Link>
        </div>
      ) : null}
      <div className="research-list">
        {items.map((item) => (
          <article key={item.id}>
            <div className="research-status-row">
              <span className={`status-chip ${item.status}`}>{item.status === "archived" ? "已归档" : "草稿"}</span>
              <time dateTime={item.updatedAt}>更新于 {new Date(item.updatedAt).toLocaleString("zh-CN")}</time>
            </div>
            <h2>{item.name}</h2>
            <p className="research-question">{item.question}</p>
            <dl>
              <div><dt>指标</dt><dd>{item.definition.metric}</dd></div>
              <div><dt>范围</dt><dd>{item.definition.dateRange}</dd></div>
              <div><dt>快照</dt><dd>{item.snapshots.length}</dd></div>
            </dl>
            <div className="research-row-actions">
              <Link href={`/research/${item.id}`}>继续研究 <ArrowRight aria-hidden="true" /></Link>
              <button type="button" onClick={() => duplicate(item)}><Copy aria-hidden="true" />复制</button>
              <button type="button" onClick={() => setArchived(item)}><Archive aria-hidden="true" />{item.status === "archived" ? "恢复" : "归档"}</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
