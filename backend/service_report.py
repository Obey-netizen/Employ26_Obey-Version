"""报告导出服务：从各页面缓存/查询数据生成 Markdown / PDF 报告。"""

from __future__ import annotations

import datetime
from io import BytesIO
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from fpdf import FPDF

from cache import TTLCache
from service import OverviewService
from service_jobs import JobsService
from service_occupations import OccupationsService
from service_skills import SkillsService
from service_major import MajorService
from service_annotations import AnnotationsService
from service_trends import TrendsService


def _md_header(title: str) -> str:
    now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    return f"# {title}\n\n> 生成时间：{now}\n\n---\n\n"


def _md_table(headers: list[str], rows: list[list[str]]) -> str:
    if not rows:
        return "*暂无数据*\n\n"
    lines = ["| " + " | ".join(headers) + " |"]
    lines.append("| " + " | ".join(["---"] * len(headers)) + " |")
    for row in rows:
        lines.append("| " + " | ".join(str(c) for c in row) + " |")
    return "\n".join(lines) + "\n\n"


def _md_to_pdf(md_content: str) -> BytesIO:
    """将 Markdown 文本转换为 PDF 字节流（使用 fpdf2）。"""
    try:
        from fpdf import FPDF
    except ModuleNotFoundError as exc:
        raise RuntimeError("PDF 导出需要已核验的 fpdf2 运行时") from exc

    pdf = FPDF()
    pdf.add_page()
    # 注册中文字体
    font_paths = [
        "C:/Windows/Fonts/msyh.ttc",
        "C:/Windows/Fonts/simsun.ttc",
        "C:/Windows/Fonts/simhei.ttf",
    ]
    font_name = "Helvetica"
    for fp in font_paths:
        try:
            pdf.add_font("CJK", "", fp, uni=True)
            pdf.add_font("CJK", "B", fp, uni=True)
            font_name = "CJK"
            break
        except Exception:
            continue

    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.set_left_margin(15)
    pdf.set_right_margin(15)

    for line in md_content.split("\n"):
        stripped = line.strip()
        if not stripped:
            pdf.ln(4)
            continue

        if stripped.startswith("# ") and not stripped.startswith("## "):
            pdf.set_font(font_name, "B", 16)
            pdf.ln(4)
            pdf.cell(0, 10, stripped[2:], new_x="LMARGIN", new_y="NEXT")
            pdf.ln(2)

        elif stripped.startswith("## "):
            pdf.set_font(font_name, "B", 13)
            pdf.ln(6)
            pdf.cell(0, 8, stripped[3:], new_x="LMARGIN", new_y="NEXT")
            pdf.ln(2)

        elif stripped.startswith("> "):
            pdf.set_font(font_name, "", 9)
            pdf.set_text_color(100, 116, 139)
            pdf.cell(0, 6, stripped[2:], new_x="LMARGIN", new_y="NEXT")

        elif stripped.startswith("| "):
            cells = [c.strip() for c in stripped.split("|")[1:-1]]
            # Skip separator rows like | --- | --- |
            if all(c.replace("-", "").strip() == "" for c in cells):
                continue
            _write_table_row(pdf, cells, font_name)

        elif stripped.startswith("- "):
            pdf.set_font(font_name, "", 10)
            pdf.cell(0, 6, "  • " + stripped[2:], new_x="LMARGIN", new_y="NEXT")

        else:
            pdf.set_font(font_name, "", 10)
            pdf.set_text_color(30, 41, 59)
            pdf.multi_cell(0, 5.5, stripped)

        pdf.set_text_color(30, 41, 59)

    buf = BytesIO()
    pdf.output(buf)
    buf.seek(0)
    return buf


def _write_table_row(pdf: FPDF, cells: list[str], font_name: str) -> None:
    """渲染一行表格，超长文本自动换行，且整行所有列保持同一高度。"""
    n = len(cells)
    page_w = pdf.w - 30  # 左右边距 15+15
    col_w = page_w / n
    line_h = 5
    pdf.set_font(font_name, "", 8)

    # 估算每 cell 需要的行数，取最大值决定本行高度
    max_lines = 1
    for c in cells:
        text_w = pdf.get_string_width(c) + 3  # 加一点内边距
        lines = max(1, int(text_w / col_w) + 1) if text_w > col_w else 1
        if lines > max_lines:
            max_lines = lines
    row_h = max_lines * line_h

    x0 = pdf.get_x()
    y0 = pdf.get_y()

    # 若行超出页底，先翻页
    if y0 + row_h > pdf.h - 15:
        pdf.add_page()
        x0 = pdf.get_x()
        y0 = pdf.get_y()

    # 1) 先画整行外框 + 列分隔竖线，覆盖完整行高（所有列高度一致）
    pdf.set_draw_color(60, 60, 60)
    pdf.set_line_width(0.2)
    pdf.rect(x0, y0, page_w, row_h)
    for i in range(1, n):
        pdf.line(x0 + i * col_w, y0, x0 + i * col_w, y0 + row_h)

    # 2) 逐 cell 写文本（无边框，自动换行，带小内边距）
    for i, c in enumerate(cells):
        pdf.set_xy(x0 + i * col_w + 1.5, y0 + 0.5)
        pdf.multi_cell(col_w - 3, line_h, c, border=0, align="L", new_x="RIGHT", new_y="TOP")
    pdf.set_xy(x0, y0 + row_h)


def _fmt(n: int) -> str:
    return f"{n:,}"


def _pct(part: int, total: int) -> str:
    if not total:
        return "0.0%"
    return f"{(part / total * 100):.1f}%"


class ReportService:
    """报告生成服务，依赖各页面 Service 读取缓存数据。"""

    def __init__(self, cache: TTLCache):
        self._cache = cache
        self._overview = OverviewService(cache)
        self._jobs = JobsService(cache)
        self._occupations = OccupationsService(cache)
        self._skills = SkillsService(cache)
        self._major = MajorService(cache)
        self._annotations = AnnotationsService(cache)
        self._trends = TrendsService(cache)

    # ── Overview ──
    def overview(self) -> str:
        metrics = self._overview.get_metrics()
        trends = self._overview.get_trends()
        distributions = self._overview.get_distributions()

        md = _md_header("总览仪表盘 — 数据分析报告")
        md += "## 核心指标\n\n"
        md += _md_table(
            ["指标", "数值"],
            [
                ["招聘记录总数", _fmt(metrics.total_jobs)],
                ["平台数量", str(metrics.platform_count)],
                ["覆盖城市数量", _fmt(metrics.city_count)],
                ["岗位数量", _fmt(metrics.job_title_count)],
                ["已解析描述数量", _fmt(metrics.parsed_count)],
                ["技能抽取样本数", _fmt(metrics.skill_count)],
                ["已完成职业匹配数量", _fmt(metrics.match_count)],
                ["标注任务数量", _fmt(metrics.annotation_task_count)],
            ],
        )

        md += "## 招聘趋势（按月）\n\n"
        md += _md_table(
            ["月份", "数量"],
            [[p.month, _fmt(p.value)] for p in trends.points],
        )

        for key, label in [
            ("platform", "平台分布"),
            ("city_top15", "城市 Top 15"),
            ("occupation_major", "职业大类分布"),
            ("hard_skill_top15", "硬技能 Top 15"),
            ("soft_skill_dimension", "软技能维度"),
        ]:
            items = getattr(distributions, key, [])
            md += f"## {label}\n\n"
            md += _md_table(
                ["名称", "数量"],
                [[it.label, _fmt(it.value)] for it in items],
            )

        return md

    # ── Jobs ──
    def jobs(self, platform: str = "", city: str = "",
             start: str = "", end: str = "", education: str = "",
             experience: str = "", industry: str = "") -> str:
        filters = dict(
            platform=platform, city=city, start=start, end=end,
            education=education, experience=experience, industry=industry,
        )
        dist = self._jobs.get_distributions({k: v for k, v in filters.items() if v})
        trends = self._jobs.get_trends({k: v for k, v in filters.items() if v})

        filters_str = "、".join(
            f"{k}={v}" for k, v in [
                ("平台", platform), ("城市", city), ("学历", education),
                ("经验", experience), ("行业", industry),
                ("开始", start), ("结束", end),
            ] if v
        ) or "无筛选"

        md = _md_header(f"招聘数据分析报告（筛选：{filters_str}）")
        md += f"**筛选结果总数**：{_fmt(dist.total_filtered)}\n\n"

        md += "## 招聘趋势（按月）\n\n"
        md += _md_table(
            ["月份", "数量"],
            [[p.month, _fmt(p.value)] for p in trends.points],
        )

        for key, label in [
            ("platform", "平台分布"),
            ("city_top", "城市分布"),
            ("education", "学历要求"),
            ("experience", "经验要求"),
            ("industry_top", "行业分布"),
            ("company_size", "公司规模"),
        ]:
            items = getattr(dist, key, [])
            md += f"## {label}\n\n"
            md += _md_table(
                ["名称", "数量"],
                [[it.label, _fmt(it.value)] for it in items],
            )

        return md

    # ── Occupations ──
    def occupations(self) -> str:
        dist = self._occupations.get_distributions()

        total = sum(it.value for it in dist.match_rate)
        high = next((it for it in dist.match_rate if it.label == "高置信度"), None)

        md = _md_header("职业匹配分析报告")
        md += f"**总匹配数**：{_fmt(total)}"
        if high:
            md += f"，高置信度 {_pct(high.value, total)}"
        md += "\n\n"

        for key, label in [
            ("major", "职业大类分布"),
            ("medium_top", "职业中类 Top 15"),
            ("minor_top", "职业小类 Top 15"),
            ("detail_top", "职业细类 Top 15"),
            ("match_rate", "匹配成功率"),
        ]:
            items = getattr(dist, key, [])
            md += f"## {label}\n\n"
            md += _md_table(
                ["名称", "数量"],
                [[it.label, _fmt(it.value)] for it in items],
            )

        md += "## 匹配分数分布\n\n"
        md += _md_table(
            ["区间", "数量"],
            [[it.label, _fmt(it.value)] for it in dist.score_hist],
        )

        md += "## 平台 × 职业大类\n\n"
        md += _md_table(
            ["平台", "大类", "数量"],
            [[it.platform, it.major, _fmt(it.value)] for it in dist.platform_structure],
        )

        return md

    # ── Skills ──
    def skills(self) -> str:
        dist = self._skills.get_distributions()

        md = _md_header("技能需求分析报告")
        md += f"**技能抽取样本数**：{_fmt(dist.total_samples)}\n\n"

        for key, label in [
            ("hard_top", "硬技能 Top 15"),
            ("hard_category", "硬技能类别分布"),
            ("hard_count_hist", "单岗位硬技能数量分布"),
            ("soft_top", "软技能 Top 15"),
            ("soft_dimension", "软技能维度分布"),
            ("soft_count_hist", "单岗位软技能数量分布"),
        ]:
            items = getattr(dist, key, [])
            md += f"## {label}\n\n"
            md += _md_table(
                ["名称", "数量"],
                [[it.label, _fmt(it.value)] for it in items],
            )

        return md

    # ── Major ──
    def major(self) -> str:
        metrics = self._major.get_metrics()
        dist = self._major.get_distributions()

        md = _md_header("专业需求分析报告")
        md += "## 核心指标\n\n"
        md += _md_table(
            ["指标", "数值"],
            [
                ["专业匹配岗位数", _fmt(metrics.total_matched)],
                ["覆盖学科门类", str(metrics.discipline_count)],
                ["覆盖专业类别", str(metrics.category_count)],
                ["覆盖本科专业", str(metrics.unique_majors)],
            ],
        )

        for key, label in [
            ("discipline", "学科门类需求分布"),
            ("category_top15", "专业类别 Top 15"),
            ("major_top15", "本科专业 Top 15"),
        ]:
            items = getattr(dist, key, [])
            md += f"## {label}\n\n"
            md += _md_table(
                ["名称", "数量"],
                [[it.label, _fmt(it.value)] for it in items],
            )

        return md

    # ── Annotations ──
    def annotations(self) -> str:
        dist = self._annotations.get_distributions()

        md = _md_header("标注分析报告")
        md += f"**总任务数**：{_fmt(dist.total_tasks)}，**标注明细数**：{_fmt(dist.total_annotations)}\n\n"

        for key, label in [
            ("choice_dist", "候选选择分布"),
            ("annotator_dist", "标注员标注数量"),
            ("lead_time_hist", "标注耗时分布"),
            ("task_coverage", "任务标注覆盖"),
        ]:
            items = getattr(dist, key, [])
            md += f"## {label}\n\n"
            md += _md_table(
                ["名称", "数量"],
                [[it.label, _fmt(it.value)] for it in items],
            )

        return md


    # ── Trends ──
    def trends(self, granularity: str = "year", growth_mode: str = "year") -> str:
        data = self._trends.get_trends(granularity, growth_mode)

        md = _md_header(f"趋势变化分析报告（粒度：{granularity}，比较：{growth_mode}）")
        s = data.summary
        md += f"**比较区间**：{s.years_label}，**覆盖周期**：{s.period_count} 个，**增长专业数**：{s.growth_up}，**下降专业数**：{s.growth_down}\n\n"

        # 专业趋势 Top 10（取总量最高的）
        totals: dict[str, int] = {}
        for p in data.major_trend:
            totals[p.label] = totals.get(p.label, 0) + p.value
        top10 = sorted(totals, key=totals.get, reverse=True)[:10]
        md += "## 本科专业趋势 Top 10（按周期）\n\n"
        periods = sorted(set(p.period for p in data.major_trend))
        rows = []
        for label in top10:
            vals = [str(next((p.value for p in data.major_trend if p.label == label and p.period == per), 0)) for per in periods]
            rows.append([label, *vals])
        md += _md_table(["专业", *periods], rows)

        # 学历趋势
        md += "## 学历需求趋势（按周期）\n\n"
        edu_labels = sorted(set(p.label for p in data.edu_trend))
        edu_rows = []
        for label in edu_labels:
            vals = [str(next((p.value for p in data.edu_trend if p.label == label and p.period == per), 0)) for per in periods]
            edu_rows.append([label, *vals])
        md += _md_table(["学历", *periods], edu_rows)

        # 专业增长率
        md += "## 专业增长率 Top 15\n\n"
        gr = [g for g in data.major_growth if g.growth_pct is not None]
        gr.sort(key=lambda g: g.growth_pct or 0, reverse=True)
        md += _md_table(["专业", "上年", "当年", "增长率%"],
                        [[g.label, _fmt(g.prev), _fmt(g.curr), f"{g.growth_pct:+.1f}"] for g in gr[:15]])

        md += "## 专业增长率 Bottom 15\n\n"
        gr.sort(key=lambda g: g.growth_pct or 0)
        md += _md_table(["专业", "上年", "当年", "增长率%"],
                        [[g.label, _fmt(g.prev), _fmt(g.curr), f"{g.growth_pct:+.1f}"] for g in gr[:15]])

        # 职业细类增长率
        md += "## 职业细类增长率 Top/Bottom 10\n\n"
        og = [g for g in data.occ_growth if g.growth_pct is not None]
        og.sort(key=lambda g: g.growth_pct or 0, reverse=True)
        combined = og[:10] + og[-10:]
        md += _md_table(["细类", "上年", "当年", "增长率%"],
                        [[g.label, _fmt(g.prev), _fmt(g.curr), f"{g.growth_pct:+.1f}"] for g in combined])

        return md
