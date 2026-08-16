export type ResearchStatus = "draft" | "archived";
export type QualityLayer = "verified" | "high-confidence" | "exploratory" | "unmatched";

export interface ResearchDefinition {
  metric: string;
  observation: string;
  groupBy: string;
  comparison: string;
  filters: string[];
  qualityLayers: QualityLayer[];
  dateRange: string;
  platforms: string[];
}

export interface ResearchVersions {
  data: string;
  model: string;
  metricDictionary: string;
  application: string;
}

export interface EvidenceReference {
  id: string;
  label: string;
  note: string;
}

export interface ResearchSnapshot {
  id: string;
  name: string;
  createdAt: string;
  research: Omit<Research, "snapshots">;
}

export interface Research {
  id: string;
  name: string;
  question: string;
  description: string;
  status: ResearchStatus;
  createdAt: string;
  updatedAt: string;
  definition: ResearchDefinition;
  interpretation: string;
  evidence: EvidenceReference[];
  versions: ResearchVersions;
  analysisBlocks: AnalysisBlock[];
  snapshots: ResearchSnapshot[];
}

export interface ResearchInput {
  name: string;
  question: string;
  description?: string;
  template?: string;
  dateRange?: string;
  platforms?: string[];
}

export const QUALITY_LAYER_LABELS: Record<QualityLayer, string> = {
  verified: "已验证",
  "high-confidence": "高置信度",
  exploratory: "探索性",
  unmatched: "未匹配或未处理",
};

export const RESEARCH_METRIC_LABELS: Record<string, string> = {
  recruitment_record_count: "原始招聘信息记录数",
  matched_recruitment_record_count: "职业匹配招聘信息记录数",
  skill_tagged_record_count: "技能标签关联记录数",
  major_match_association_count: "专业匹配关联条次",
  major_matched_record_count: "专业匹配关联条次",
  原始招聘信息记录数: "原始招聘信息记录数",
};

export const RESEARCH_COMPLETENESS_LABELS: Record<string, string> = {
  full_view: "来源聚合视图全部返回",
  top_n_partial: "仅返回排名靠前类别（Top N，非完整分布）",
  matched_subset: "仅返回已匹配记录子集",
  processed_subset: "仅返回已处理记录子集",
};

export const VARIABLE_REGISTRY = [
  { id: "publish_month", name: "发布时间（月）", group: "时间", roles: ["观察", "比较"] },
  { id: "work_city", name: "广东地级市（标准化）", group: "地区", roles: ["观察", "分组", "筛选"] },
  { id: "source_platform", name: "来源平台", group: "平台", roles: ["分组", "比较", "筛选"] },
  { id: "occupation_major", name: "职业大类", group: "职业", roles: ["观察", "分组", "筛选"] },
  { id: "hard_skill", name: "硬技能", group: "技能", roles: ["观察", "分组", "筛选"] },
  { id: "hard_skill_category", name: "硬技能类别", group: "技能", roles: ["观察", "分组", "筛选"] },
  { id: "soft_skill_dimension", name: "软技能维度", group: "技能", roles: ["观察", "分组", "筛选"] },
  { id: "major_name", name: "专业名称", group: "专业", roles: ["观察", "分组", "筛选"] },
] as const;

export function getResearchMetricLabel(metric: string): string {
  return RESEARCH_METRIC_LABELS[metric] ?? "未识别指标";
}

export function getResearchVariableLabel(variable: string): string {
  return VARIABLE_REGISTRY.find((item) => item.id === variable)?.name ?? "未识别变量";
}

export function getResearchCompletenessLabel(completeness: string): string {
  return RESEARCH_COMPLETENESS_LABELS[completeness] ?? "未登记返回范围";
}

export const RESEARCH_TEMPLATES = [
  {
    id: "blank",
    name: "空白研究",
    description: "从问题与变量开始，不预设研究方向。",
    definition: { observation: "", groupBy: "", comparison: "" },
  },
  {
    id: "time-city",
    name: "时间与地区变化",
    description: "先查看月份变化；当前城市来源仅为 Top N，需在工作区另行切换并持续显示局部覆盖限制。",
    definition: { observation: "publish_month", groupBy: "", comparison: "自定义两期" },
  },
  {
    id: "occupation-skill",
    name: "职业与技能结构",
    description: "用于检验职业分类、技能质量层和样本回溯。",
    definition: { observation: "hard_skill_category", groupBy: "occupation_major", comparison: "" },
  },
  {
    id: "platform-quality",
    name: "平台构成与 NLP 质量",
    description: "用于检验平台透明度、未匹配分母和质量降级。",
    definition: { observation: "source_platform", groupBy: "", comparison: "质量层" },
  },
] as const;

export function createResearch(input: ResearchInput): Research {
  const now = new Date().toISOString();
  const template = RESEARCH_TEMPLATES.find((item) => item.id === input.template) ?? RESEARCH_TEMPLATES[0];
  return {
    id: crypto.randomUUID(),
    name: input.name.trim(),
    question: input.question.trim(),
    description: input.description?.trim() ?? "",
    status: "draft",
    createdAt: now,
    updatedAt: now,
    definition: {
      metric: "recruitment_record_count",
      observation: template.definition.observation,
      groupBy: template.definition.groupBy,
      comparison: template.definition.comparison,
      filters: [],
      qualityLayers: ["verified", "high-confidence"],
      dateRange: input.dateRange ?? "最近完整自然月（待数据源核验）",
      platforms: input.platforms?.length ? input.platforms : ["前程无忧", "猎聘", "智联招聘"],
    },
    interpretation: "",
    evidence: [],
    versions: {
      data: "Employ26 · 待建立正式数据版本号",
      model: "待核验生产模型版本",
      metricDictionary: "v0.3-draft",
      application: "Employ26-v0.3",
    },
    analysisBlocks: [],
    snapshots: [],
  };
}

export function normalizeResearch(value: Omit<Research, "analysisBlocks"> | Research): Research {
  return {
    ...value,
    analysisBlocks: Array.isArray((value as Partial<Research>).analysisBlocks)
      ? (value as Research).analysisBlocks
      : [],
  };
}
import type { AnalysisBlock } from "./analysis-block";
