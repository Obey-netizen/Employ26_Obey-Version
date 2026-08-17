// 封装对后端 /api 的调用；经 Next.js rewrites 同源代理到 FastAPI。
// 前端不含任何数据库连接信息，只消费聚合 JSON。

export interface Metrics {
  total_jobs: number;
  platform_count: number;
  city_count: number;
  job_title_count: number;
  parsed_count: number;
  skill_count: number;
  match_count: number;
  annotation_task_count: number;
}

export interface TrendPoint {
  month: string;
  value: number;
}

export interface TrendsResponse {
  points: TrendPoint[];
}

export interface DistributionItem {
  label: string;
  value: number;
}

// —— 数据中心公共查询契约 ——
// 这些结构可以通过浏览器传输；SQL、物理数据源、缓存键、指纹和内部版本只留在服务端。
export type DashboardBoardId =
  | "jobs"
  | "occupations"
  | "skills"
  | "major"
  | "annotations"
  | "trends"
  | "detail"
  | "dictionary";

export type DashboardSort = "value" | "-value" | "label" | "-label" | "period" | "-period";

export type DashboardChartSelection = "table" | "bar" | "line" | "map" | "stacked_bar";

export interface CanonicalPeriod {
  kind: "month" | "quarter" | "half-year" | "year" | "custom";
  start: string;
  end: string;
}

export interface AppliedFilter {
  field: string;
  label: string;
  values: string[];
}

export interface DashboardQueryRequest {
  board_id: DashboardBoardId;
  metric_id: string;
  period?: CanonicalPeriod | null;
  filters: AppliedFilter[];
  group_by?: string | null;
  sort: DashboardSort;
  page: number;
  page_size: number;
  chart_selection: DashboardChartSelection[];
}

export type DashboardQueryRow = Record<string, string | number | boolean | null>;

export interface DashboardQueryResult {
  rows: DashboardQueryRow[];
  period: CanonicalPeriod | null;
  filters: AppliedFilter[];
  page: number;
  page_size: number;
  total: number;
  data_updated_at: string | null;
  chart_data: DashboardQueryRow[];
  table_data: DashboardQueryRow[];
  correlation_id: string;
  /** Opaque server handle for creating a research analysis block; not a cache key. */
  frozen_source_id: string | null;
}

export interface QueryError {
  code: "invalid_request" | "unsupported_capability" | "no_results" | "busy" | "timeout" | "query_failed";
  message: string;
  correlation_id: string;
  retryable: boolean;
}

export interface DashboardCapabilityDefinition {
  metric_id: string;
  registry_query: string;
  title: string;
  description: string;
  metric_label: string;
  metric_unit: string;
  observation: string;
  observation_id: string;
  observation_label: string;
  group_by: string | null;
  group_by_id: string | null;
  group_by_label: string | null;
  filters: Array<{ field: string; label: string }>;
  supported_sorts: DashboardSort[];
  supported_charts: DashboardChartSelection[];
  period_supported: boolean;
}

export interface DashboardCapabilityPayload {
  board_id: DashboardBoardId;
  title: string;
  capabilities: DashboardCapabilityDefinition[];
}

export interface DistributionsResponse {
  platform: DistributionItem[];
  city_top15: DistributionItem[];
  occupation_major: DistributionItem[];
  hard_skill_top15: DistributionItem[];
  soft_skill_dimension: DistributionItem[];
}

// 招聘数据分析页（/jobs）响应类型，复用既有 DistributionItem / TrendPoint
export interface JobsDistributionsResponse {
  platform: DistributionItem[];
  city_top: DistributionItem[];
  education: DistributionItem[];
  experience: DistributionItem[];
  industry_top: DistributionItem[];
  company_size: DistributionItem[];
  total_filtered: number;
}

export interface JobsTrendsResponse {
  points: TrendPoint[];
  total_filtered: number;
}

export interface FilterOptionsResponse {
  platforms: string[];
  cities: string[];
  educations: string[];
  experiences: string[];
  company_sizes: string[];
  industries: string[];
  date_min: string | null;
  date_max: string | null;
}

// —— v0.3 确定性研究注册表、聚合、证据和样本回溯 ——
export interface ResearchMetricSpec {
  id: string;
  name: string;
  unit: string;
  definition: string;
  additive: boolean;
}

export interface ResearchVariableSpec {
  id: string;
  name: string;
  group: string;
  roles: string[];
  description: string;
  recommended_metric: string;
}

export interface ResearchCombinationSpec {
  id: string;
  metric: string;
  observation: string;
  group_by: string;
  completeness: string;
  sample_supported: boolean;
}

export interface GuangdongCitySpec {
  code: string;
  name: string;
  display_name: string;
}

export interface ResearchRegistryResponse {
  city_mapping_version: string;
  metrics: ResearchMetricSpec[];
  variables: ResearchVariableSpec[];
  combinations: ResearchCombinationSpec[];
  cities: GuangdongCitySpec[];
}

export interface ResearchQueryContext {
  date_range: string;
  platforms: string[];
  quality_layers: string[];
  filters: string[];
  comparison: string;
}

export interface ResearchQueryRequest {
  metric: string;
  observation: string;
  group_by: string;
  context: ResearchQueryContext;
}

export interface ResearchQueryPoint {
  id: string;
  label: string;
  group: string | null;
  value: number;
  dimensions: Record<string, string>;
  raw_city_labels: string[];
  city_code: string | null;
  sample_supported: boolean;
}

export interface ResearchQueryResponse {
  query_id: string;
  metric: ResearchMetricSpec;
  observation: string;
  group_by: string | null;
  points: ResearchQueryPoint[];
  evidence: {
    id: string;
    registry_query: string;
    city_mapping_version: string | null;
    executed_at: string;
  };
  quality: {
    denominator: number;
    denominator_label: string;
    returned_value: number;
    residual_or_not_returned: number | null;
    completeness: string;
    population: string;
    quality_filter_applied: boolean;
    requested_quality_layers: string[];
    city_mapping: {
      version: string;
      source_rows_mapped: number;
      source_rows_unmapped: number;
      value_mapped: number;
      value_unmapped: number;
    } | null;
    limitations: string[];
  };
}

export interface ResearchSampleResponse {
  evidence_id: string;
  point_id: string;
  rows: Array<{
    recruitment_record_id: string;
    source_platform: string | null;
    work_city: string | null;
    job_title: string | null;
    publish_date: string | null;
  }>;
  limit: number;
  note: string;
}

// 职业匹配分析页（/occupations）响应类型，复用既有 DistributionItem
export interface PlatformStructureItem {
  platform: string;
  major: string;
  value: number;
}

export interface OccupationsDistributionsResponse {
  major: DistributionItem[];
  medium_top: DistributionItem[];
  minor_top: DistributionItem[];
  detail_top: DistributionItem[];
  match_rate: DistributionItem[];
  score_hist: DistributionItem[];
  platform_structure: PlatformStructureItem[];
}

// 技能需求分析页（/skills）响应类型，复用既有 DistributionItem
export interface MajorBreakdownItem {
  major: string;
  series: string;
  value: number;
}

export interface CityBreakdownItem {
  city: string;
  series: string;
  value: number;
}

export interface SkillsDistributionsResponse {
  hard_top: DistributionItem[];
  hard_category: DistributionItem[];
  hard_by_major: MajorBreakdownItem[];
  hard_by_city: CityBreakdownItem[];
  hard_count_hist: DistributionItem[];
  soft_top: DistributionItem[];
  soft_dimension: DistributionItem[];
  soft_by_major: MajorBreakdownItem[];
  soft_count_hist: DistributionItem[];
  total_samples: number;
}

// 标注分析页（/annotations）响应类型，复用既有 DistributionItem
export interface SourceBreakdownItem {
  source: string;
  series: string; // '任务数' | '标注数'
  value: number;
}

export interface CohortChoiceItem {
  cohort: string; // '验证集' | '主样本集'
  series: string; // choice_code: A/B/C/D/E/NONE
  value: number;
}

export interface AnnotationsDistributionsResponse {
  choice_dist: DistributionItem[];
  annotator_dist: DistributionItem[];
  lead_time_hist: DistributionItem[];
  sample_source_dist: SourceBreakdownItem[];
  validation_choice: CohortChoiceItem[];
  task_coverage: DistributionItem[];
  total_tasks: number;
  total_annotations: number;
}

// 数据字典页（/dictionary）响应类型
export interface MetricEntry {
  key: string;
  name: string;
  definition: string;
  source: string;
  notes?: string;
}

export interface MetricGroup {
  page: string;
  metrics: MetricEntry[];
}

export interface ColumnEntry {
  name: string;
  data_type: string;
  is_nullable: string;
  description?: string;
}

export interface TableEntry {
  schema: string;
  table: string;
  description: string;
  approx_rows: number | null;
  columns: ColumnEntry[];
}

export interface DictionaryResponse {
  metric_groups: MetricGroup[];
  tables: TableEntry[];
}

// SWR 通用 fetcher：非 2xx 抛错，交给页面渲染错误态。
export async function fetcher<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`请求失败: ${res.status}`);
  }
  return (await res.json()) as T;
}

// —— 专业需求分析页（/major）——
export interface MajorMetricsResponse {
  total_matched: number;
  discipline_count: number;
  category_count: number;
  unique_majors: number;
}

export interface PlatformDisciplineItem {
  platform: string;
  discipline: string;
  value: number;
}

export interface EducationDisciplineItem {
  discipline: string;
  education: string;
  value: number;
}

export interface CityDisciplineItem {
  discipline: string;
  label: string;
  value: number;
}

export interface MajorDistributionsResponse {
  discipline: DistributionItem[];
  category_top15: DistributionItem[];
  major_top15: DistributionItem[];
  platform: PlatformDisciplineItem[];
  education: EducationDisciplineItem[];
  city: CityDisciplineItem[];
}

// —— 趋势变化分析页（/trends）——
export interface TrendDataPoint {
  period: string;
  label: string;
  value: number;
}

export interface GrowthItem {
  label: string;
  prev: number;
  curr: number;
  growth_pct: number | null;
}

export interface TrendSummary {
  years_label: string;
  period_count: number;
  growth_up: number;
  growth_down: number;
  growth_median: number;
  comparison: string;
}

export interface TrendAnalysisResponse {
  major_trend: TrendDataPoint[];
  edu_trend: TrendDataPoint[];
  occ_trend: TrendDataPoint[];
  major_growth: GrowthItem[];
  occ_growth: GrowthItem[];
  summary: TrendSummary;
}

// —— 数据明细查询页（/detail）——
export interface DetailRow {
  recruitment_record_id: string;
  source_platform: string | null;
  work_city: string | null;
  job_title: string | null;
  publish_date: string | null;
  education_requirement_raw: string | null;
  experience_requirement_raw: string | null;
  occupation_title: string | null;
  is_matched: boolean | null;
  hard_skill_count: number | null;
  soft_skill_count: number | null;
}

export interface DetailRecordsResponse {
  rows: DetailRow[];
  total: number;
  page: number;
  page_size: number;
  total_is_estimate: boolean;
}

export interface DetailOccupation {
  occupation_code: string | null;
  occupation_title: string | null;
  category_major: string | null;
  category_medium: string | null;
  category_minor: string | null;
  category_detail: string | null;
  top1_score: number | null;
  is_matched: boolean | null;
}

export interface DetailSkills {
  hard_skills: string[];
  soft_skills: string[];
  hard_skill_count: number | null;
  soft_skill_count: number | null;
}

export interface DetailRecord {
  recruitment_record_id: string;
  source_platform: string | null;
  work_city: string | null;
  job_title: string | null;
  publish_date: string | null;
  education_requirement_raw: string | null;
  experience_requirement_raw: string | null;
  job_description_raw: string | null;
  salary_raw: string | null;
  company_name: string | null;
  company_size_raw: string | null;
  company_industry_raw: string | null;
  occupation: DetailOccupation | null;
  skills: DetailSkills | null;
}
