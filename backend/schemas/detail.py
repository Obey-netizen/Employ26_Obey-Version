"""数据明细查询页响应模型。

命名风格沿用 schemas/jobs.py。职业层级列在 SQL 侧取 ASCII 别名，故此处字段名全为 ASCII；
可空字段统一用 `T | None`，对应职业未匹配、技能缺失、坏文本等情况。
"""

from __future__ import annotations

from pydantic import BaseModel


class DetailRow(BaseModel):
    """明细表格单行（10 列展示字段 + is_matched 渲染辅助）。"""

    recruitment_record_id: str
    source_platform: str | None
    work_city: str | None
    job_title: str | None
    publish_date: str | None
    education_requirement_raw: str | None
    experience_requirement_raw: str | None
    occupation_title: str | None
    is_matched: bool | None
    hard_skill_count: int | None
    soft_skill_count: int | None


class DetailRecordsResponse(BaseModel):
    """分页查询响应。total_is_estimate 为真时 total 来自 reltuples 估算。"""

    rows: list[DetailRow]
    total: int
    page: int
    page_size: int
    total_is_estimate: bool


class DetailOccupation(BaseModel):
    """单条详情的职业识别块（中文层级列已取 ASCII 别名）。"""

    occupation_code: str | None
    occupation_title: str | None
    category_major: str | None
    category_medium: str | None
    category_minor: str | None
    category_detail: str | None
    top1_score: float | None
    is_matched: bool | None


class DetailSkills(BaseModel):
    """单条详情的技能抽取块（hard/soft 为 jsonb 解码后的字符串列表）。"""

    hard_skills: list[str]
    hard_skill_count: int | None
    soft_skills: list[str]
    soft_skill_count: int | None


class DetailRecord(BaseModel):
    """单条记录全详情：主表扁平字段 + 可选职业块 + 可选技能块。"""

    recruitment_record_id: str
    source_platform: str | None
    work_city: str | None
    job_title: str | None
    publish_date: str | None
    education_requirement_raw: str | None
    experience_requirement_raw: str | None
    job_description_raw: str | None
    salary_raw: str | None
    company_name: str | None
    company_size_raw: str | None
    company_industry_raw: str | None
    occupation: DetailOccupation | None
    skills: DetailSkills | None
