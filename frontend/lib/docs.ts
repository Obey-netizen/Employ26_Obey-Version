// 各页面业务设计文档。
// 定位：业务视角为主——为什么展示这张图、回答什么问题、原始数据来自哪个表/字段，
// 以及派生数据的生产链路。不涉及物化视图等中间实现。

export interface ChartDoc {
  name: string;      // 图表名
  shows: string;     // 展示什么内容
  source: string;    // 原始数据来源（表.字段）
  insight: string;   // 业务解读：这张图回答什么问题
}

export interface DocSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  table?: { headers: string[]; rows: string[][] };
  charts?: ChartDoc[];
}

export interface DocEntry {
  slug: string;
  title: string;
  icon: string;
  summary: string;
  pageHref: string;
  sections: DocSection[];
}

export const DOCS: DocEntry[] = [
  {
    slug: "overview",
    title: "总览仪表盘",
    icon: "overview",
    summary: "入口页：8 个核心 KPI + 5 组全局分布，回答「这批数据整体长什么样」。",
    pageHref: "/",
    sections: [
      {
        heading: "页面定位",
        paragraphs: [
          "总览页是仪表盘的门户，用最少的图回答三个问题：数据规模有多大（KPI）、招聘在时间和平台上如何分布（趋势/平台/城市）、供需两端的关键构成是什么（职业/技能）。",
        ],
      },
      {
        heading: "原始数据表",
        table: {
          headers: ["原始表", "Schema", "内容", "覆盖"],
          rows: [
            ["recruitment_jobs_normalized", "public", "三大平台归一化后的招聘岗位记录", "1052 万条，招聘分析的所有原始字段"],
            ["occupation_detail_matches", "public", "每条岗位的职业识别结果", "1:1 关联岗位"],
            ["skill_extraction_v3_results", "public", "每条岗位的硬/软技能抽取结果", "1:1 关联岗位"],
            ["v_label_studio_task_annotations_v2", "annotations", "Label Studio 人工标注记录", "1.9 万条标注"],
          ],
        },
      },
      {
        heading: "核心 KPI 口径",
        table: {
          headers: ["KPI", "原始数据口径", "业务含义"],
          rows: [
            ["招聘记录总数", "recruitment_jobs_normalized 总行数", "整体招聘市场规模"],
            ["平台数量", "source_platform 去重", "数据覆盖哪些招聘渠道"],
            ["覆盖城市数量", "work_city 去重", "地域覆盖面"],
            ["岗位数量", "job_title 去重", "岗位种类的丰富度"],
            ["已解析描述数量", "有 job_description_raw 的记录数", "有多少岗位可做文本分析"],
            ["技能抽取样本数", "skill_extraction_v3_results 行数", "技能分析的样本基础"],
            ["已完成职业匹配数量", "occupation_detail_matches 中 is_matched=true", "能识别出职业分类的岗位数"],
            ["标注任务数量", "标注视图 task_id 去重", "人工标注工作规模"],
          ],
        },
      },
      {
        heading: "分布图逐图说明",
        charts: [
          { name: "招聘趋势（按月）", shows: "每月新增招聘岗位量", source: "recruitment_jobs_normalized.publish_date", insight: "判断招聘淡旺季、整体市场冷热变化" },
          { name: "各平台招聘分布", shows: "三大平台各自贡献的岗位量", source: "recruitment_jobs_normalized.source_platform", insight: "哪些渠道招聘最活跃" },
          { name: "城市招聘 Top 15", shows: "招聘量最大的城市排名", source: "recruitment_jobs_normalized.work_city", insight: "就业机会的地域集中度，头部城市占多大比例" },
          { name: "职业大类分布", shows: "按国家标准职业大类统计岗位量", source: "occupation_detail_matches.occupation_code 首码映射 8 大类", insight: "哪些职业类别是招聘主力（如专业技术人员 vs 生产制造人员）" },
          { name: "硬技能需求 Top 15", shows: "被提及最多的硬技能", source: "skill_extraction_v3_results.hard_skills", insight: "市场最稀缺/最热门的具体技能（如数据分析、Python）" },
          { name: "软技能维度分布", shows: "大五人格维度出现频次", source: "skill_extraction_v3_results.soft_skills", insight: "企业对沟通/协作/责任心等软素质的总体偏好" },
        ],
      },
    ],
  },
  {
    slug: "jobs",
    title: "招聘数据分析",
    icon: "jobs",
    summary: "带筛选的岗位多维度分析，回答「特定条件下的岗位构成」。",
    pageHref: "/jobs",
    sections: [
      {
        heading: "页面定位",
        paragraphs: [
          "总览回答整体，本页回答细分：选一个城市/平台/行业/学历/经验/时间段，看这批岗位的平台构成、趋势、城市、行业、学历、经验、公司规模。筛选后所有图联动更新。",
        ],
      },
      {
        heading: "原始数据表",
        table: {
          headers: ["表", "关键字段", "说明"],
          rows: [
            ["recruitment_jobs_normalized", "source_platform / work_city / job_title / publish_date / education_requirement_raw / experience_requirement_raw / company_size_raw / company_industry_raw", "三大平台（51job/Liepin/Zhilian）归一化后的全量岗位记录"],
          ],
        },
      },
      {
        heading: "筛选与自由文本归一化",
        paragraphs: [
          "学历、经验、公司规模三列是招聘网站的原始自由文本，写法极不统一：同一「大专」可能是「大专」「统招大专」「大专及以上」。这些字段无法直接分组统计，需先归一化成标准桶。",
          "归一化逻辑：按关键词优先级匹配。学历分 不限/高中中专/大专/本科/硕士/博士/其他；经验分 不限/应届/1年/2年/3年/1-3年/3-5年/5-10年/10年以上/其他；公司规模分 不限/少于50/50-99/100-499/500-999/1000-9999/1万以上/其他。",
        ],
      },
      {
        heading: "图表逐图说明",
        charts: [
          { name: "各平台招聘分布", shows: "筛选条件下的平台构成", source: "recruitment_jobs_normalized.source_platform", insight: "某一行业/城市由哪个平台主导" },
          { name: "招聘趋势（按月）", shows: "筛选条件下的月度招聘量变化", source: "recruitment_jobs_normalized.publish_date", insight: "细分市场的季节性波动" },
          { name: "城市招聘 Top 15", shows: "筛选条件下的城市排名", source: "recruitment_jobs_normalized.work_city", insight: "该行业/学历在地域上集中在哪" },
          { name: "学历要求分布", shows: "归一化后的学历桶占比", source: "education_requirement_raw（归一化）", insight: "岗位对学历门槛的整体要求" },
          { name: "经验要求分布", shows: "归一化后的经验桶占比", source: "experience_requirement_raw（归一化）", insight: "市场偏重新手还是资深" },
          { name: "行业 Top 15", shows: "筛选条件下的行业构成", source: "company_industry_raw", insight: "岗位集中在哪些公司行业" },
          { name: "公司规模分布", shows: "归一化后的公司规模桶", source: "company_size_raw（归一化）", insight: "招聘主要来自大厂还是中小公司" },
        ],
      },
    ],
  },
  {
    slug: "occupations",
    title: "职业匹配分析",
    icon: "occupations",
    summary: "职业识别结果分析：岗位被识别成什么职业、置信度如何、平台结构差异。",
    pageHref: "/occupations",
    sections: [
      {
        heading: "页面定位",
        paragraphs: [
          "每条岗位都有一个「职业识别」结果——它实际对应《中华人民共和国职业分类大典》里的哪个职业。本页回答：市场岗位集中在哪些职业大类/中类/小类/细类、识别置信度分布、不同平台的结构差异。",
        ],
      },
      {
        heading: "数据生产链路",
        paragraphs: [
          "occupation_detail_matches 由大模型对岗位描述（job_description_raw + job_title）做职业分类生成：模型输出 occupation_code（职业编码）、occupation_title（职业名）、top1_score（置信度，0~1）、is_matched（是否成功匹配）。",
          "职业中文层级名（大类/中类/小类）不直接存于结果表，需查 occ_dict_unified 标准字典：用 occupation_code 的数字前缀（大类 1 位、中类 3 位、小类 5 位）匹配字典中的职业代码行。",
        ],
      },
      {
        heading: "原始数据表",
        table: {
          headers: ["表", "关键字段", "说明"],
          rows: [
            ["occupation_detail_matches", "recruitment_record_id / occupation_code / occupation_title / top1_score / is_matched", "每条岗位的职业识别结果（1:1）"],
            ["occ_dict_unified", "code / title / class_backbone", "国家职业分类标准字典，提供中文层级名"],
            ["recruitment_jobs_normalized", "recruitment_record_id", "用于与全部岗位数对比"],
          ],
        },
      },
      {
        heading: "置信度三档",
        paragraphs: [
          "top1_score 分档：≥0.7 高置信度（识别可靠）、≥0.5 中置信度、<0.5 低置信度。分母为全部岗位数（含未匹配），用于衡量整体识别覆盖率。",
        ],
      },
      {
        heading: "图表逐图说明",
        charts: [
          { name: "职业大类/中类/小类/细类分布", shows: "各层级职业分类的岗位量排名", source: "occupation_detail_matches.occupation_code + occ_dict_unified", insight: "从大类到细类逐层下钻，看清市场岗位的职业构成" },
          { name: "职业匹配成功率", shows: "高/中/低置信度岗位占比", source: "occupation_detail_matches.top1_score", insight: "职业识别在多大程度上可信" },
          { name: "Top1 匹配分数分布", shows: "置信度分数的 20 桶直方", source: "occupation_detail_matches.top1_score", insight: "识别质量是否集中在高分段" },
          { name: "平台 × 职业大类结构", shows: "三大平台的职业大类构成对比", source: "occupation_detail_matches.occupation_code + source_platform", insight: "不同招聘平台的专业化侧重（如某平台更偏技术岗）" },
        ],
      },
    ],
  },
  {
    slug: "skills",
    title: "技能需求分析",
    icon: "skills",
    summary: "岗位描述中提取的硬/软技能分析：什么技能最被需要、集中在哪些职业和城市。",
    pageHref: "/skills",
    sections: [
      {
        heading: "页面定位",
        paragraphs: [
          "从岗位描述中提取硬技能（编程、制图等具体能力）和软技能（沟通、责任心等通用素质），回答：市场最需要哪些硬技能？软素质偏好如何？技能需求在职业和城市间的差异？",
        ],
      },
      {
        heading: "数据生产链路",
        paragraphs: [
          "skill_extraction_v3_results 由技能抽取管道（V3 版本）对岗位描述批量生成：硬技能输出为标签列表（如「数据分析」「Python」），软技能按大五人格维度归类（如「尽责性-责任心」）。早期版本只用 round2 校验集 1.8 万条，现升级为全量 ~1009 万条。",
        ],
      },
      {
        heading: "原始数据表",
        table: {
          headers: ["表", "关键字段", "说明"],
          rows: [
            ["skill_extraction_v3_results", "recruitment_record_id / hard_skills / soft_skills / hard_skill_count / soft_skill_count", "全量技能抽取结果，技能存为标签数组"],
            ["recruitment_jobs_normalized", "work_city", "关联城市维度"],
            ["occupation_detail_matches", "occupation_code", "关联职业大类"],
          ],
        },
      },
      {
        heading: "图表逐图说明",
        charts: [
          { name: "硬技能 Top 15", shows: "被提及最多的硬技能", source: "skill_extraction_v3_results.hard_skills", insight: "最热门的职业技能门槛" },
          { name: "硬技能类别分布", shows: "硬技能归类后的类别占比", source: "hard_skills 的类别映射", insight: "技能需求的技术/非技术结构" },
          { name: "各职业大类下硬技能对比", shows: "不同职业的硬技能构成", source: "hard_skills + occupation_code", insight: "技术岗和非技术岗的技能差异" },
          { name: "各城市硬技能需求对比", shows: "不同城市的硬技能需求", source: "hard_skills + work_city", insight: "哪些城市更偏技术人才" },
          { name: "单岗位硬技能数量分布", shows: "一个岗位平均要求几个硬技能", source: "hard_skill_count", insight: "岗位技能的复合程度" },
          { name: "软技能 Top 15 + 大五维度", shows: "软技能高频词与维度分布", source: "skill_extraction_v3_results.soft_skills", insight: "企业最看重的软素质" },
          { name: "各职业大类下软技能维度对比", shows: "不同职业的软素质要求差异", source: "soft_skills + occupation_code", insight: "销售/技术/管理等岗位的软素质侧重" },
          { name: "单岗位软技能数量分布", shows: "每岗平均要求几个软技能", source: "soft_skill_count", insight: "软素质要求的普遍程度" },
        ],
      },
    ],
  },
  {
    slug: "major",
    title: "专业需求分析",
    icon: "major",
    summary: "以高校本科专业为维度：哪些专业的毕业生最被招聘市场需要。",
    pageHref: "/major",
    sections: [
      {
        heading: "页面定位",
        paragraphs: [
          "回答一个考生/高校最关心的问题：什么专业的就业需求量大？本页把岗位匹配到高校专业（按教育部本科专业目录），从学科门类→专业类别→具体专业三层分析需求规模、地域分布、学历要求和平台来源。",
        ],
      },
      {
        heading: "数据生产链路",
        paragraphs: [
          "岗位→专业匹配分两步：第一步正则匹配，从岗位标题与描述文本中按本科专业关键词和规则命中专业（job_major_regex_match_full_v1，平均每岗命中 2.66 个专业）；第二步 BGE 向量兜底，对正则未命中的岗位用语义相似度补充（job_major_bge_fallback_full_v1）。当前页面主要使用正则结果。",
        ],
      },
      {
        heading: "原始数据表",
        table: {
          headers: ["表", "Schema", "关键字段", "说明"],
          rows: [
            ["job_major_regex_match_full_v1", "test", "recruitment_record_id / matched_major_codes / matched_major_names", "正则匹配结果，专业存为数组"],
            ["job_major_bge_fallback_full_v1", "test", "recruitment_record_id / major_code / major_name / similarity", "BGE 兜底结果"],
            ["major_dict_undergraduate", "test", "major_code / major_name / major_category / discipline", "教育部本科专业字典，875 个专业，含学科门类和专业类别"],
            ["recruitment_jobs_normalized", "public", "work_city / education_requirement_raw / source_platform", "岗位维度信息"],
          ],
        },
      },
      {
        heading: "三层专业结构",
        paragraphs: [
          "major_dict_undergraduate 定义了三级结构：学科门类（13 个，如工学/管理学）→ 专业类别（93 个，如计算机类/工商管理类）→ 具体专业（875 个，如计算机科学与技术）。页面按此三层分别聚合需求。",
        ],
      },
      {
        heading: "图表逐图说明",
        charts: [
          { name: "学科门类需求分布", shows: "13 个学科门类对应岗位量", source: "job_major_regex_match_full_v1 + major_dict_undergraduate.discipline", insight: "工科和管理类就业市场最大" },
          { name: "专业类别 Top 15", shows: "需求量最大的专业类别", source: "matched_major_codes + major_category", insight: "哪些专业方向最热门" },
          { name: "本科专业 Top 15", shows: "需求量最大的具体专业", source: "matched_major_codes + major_name", insight: "计算机/会计/英语等具体专业的市场需求" },
          { name: "平台 × 学科门类", shows: "三大平台的专业需求构成", source: "source_platform + discipline", insight: "不同平台的行业侧重" },
          { name: "学科 × 学历要求", shows: "各学科岗位的学历要求构成", source: "matched_major + education_requirement_raw", insight: "工科/医科的学历门槛差异" },
          { name: "学科 × 城市需求 Top 10", shows: "选定学科在不同城市的岗位量", source: "matched_major + work_city", insight: "专业就业的地域分布" },
        ],
      },
    ],
  },
  {
    slug: "trends",
    title: "趋势变化分析",
    icon: "trends",
    summary: "跨时间维度的需求变化：专业/学历/职业细类怎么随年月演化。",
    pageHref: "/trends",
    sections: [
      {
        heading: "页面定位",
        paragraphs: [
          "前面的页面是截面快照，本页回答动态问题：哪些专业的岗位需求在增长或萎缩？学历结构是否在抬高？职业细类怎么演化？支持按年/季/月切换粒度，也可自定义起止时间段。",
        ],
      },
      {
        heading: "时间维度与数据来源",
        table: {
          headers: ["趋势对象", "原始数据来源", "聚合方式"],
          rows: [
            ["本科专业", "job_major_regex_match_full_v1 × major_dict_undergraduate × recruitment_jobs_normalized", "按专业名 + 时间截断聚合岗位量"],
            ["学历要求", "recruitment_jobs_normalized.education_requirement_raw", "学历归一化后按时间聚合"],
            ["职业细类", "occupation_detail_matches × recruitment_jobs_normalized", "按细类 + 时间聚合岗位量"],
          ],
        },
      },
      {
        heading: "增长率比较",
        paragraphs: [
          "同比去年：比较最近两个完整年度的专业需求，计算 (今年-去年)/去年 的增长率，过滤需求过小的专业（去年 <1000 条）排除噪声。半年环比：比较某年 H1 与 H2 两个半年的需求变化。",
        ],
      },
      {
        heading: "图表逐图说明",
        charts: [
          { name: "本科专业年度趋势 Top 10", shows: "热门专业岗位量随时间变化的多线对比", source: "job_major_regex_match_full_v1 + publish_date", insight: "哪些专业需求在持续走强" },
          { name: "学历需求趋势（占比堆叠）", shows: "各学历岗位占比随时间的演变", source: "recruitment_jobs_normalized.education_requirement_raw", insight: "学历结构是否在整体抬高（本科/硕士占比上升）" },
          { name: "职业细类年度趋势 Top 8", shows: "高频职业细类的岗位量变化", source: "occupation_detail_matches.细类 + publish_date", insight: "新兴/衰退职业的演化信号" },
          { name: "专业增长率 Top/Bottom 15", shows: "增长最快和最慢的专业排行", source: "job_major_regex_match_full_v1 + publish_date", insight: "供需变化最剧烈的专业，可点击联动高亮趋势曲线" },
          { name: "职业细类增长率 Top/Bottom 15", shows: "职业细类的增减排行", source: "occupation_detail_matches.细类 + publish_date", insight: "哪些细类岗位在快速扩张或收缩" },
        ],
      },
    ],
  },
  {
    slug: "annotations",
    title: "标注分析",
    icon: "annotations",
    summary: "标注工作流分析：候选选择分布、标注员工作量、耗时与覆盖质量。",
    pageHref: "/annotations",
    sections: [
      {
        heading: "页面定位",
        paragraphs: [
          "本项目有两条标注线：一是 DeepSeek 大模型对全量岗位做候选标注，二是 Label Studio 上人工标注员对样本做校验。本页分析这两条线的产出：全量候选的选项分布、人工标注的效率（工作量/耗时）与质量（覆盖/验证一致性）。",
        ],
      },
      {
        heading: "数据生产链路",
        paragraphs: [
          "labeling_result_combined：DeepSeek 对全量 ~1052 万条岗位生成的候选选择结果（每题给出 A/B/C/D 候选之一）。",
          "v_label_studio_task_annotations_v2：Label Studio 第二轮人工标注，25 名标注员对约 1.9 万条样本标注，含标注员 ID、耗时（lead_time_sec）、选择（choice_code）、是否验证集（is_validation）等字段。",
        ],
      },
      {
        heading: "图表逐图说明",
        charts: [
          { name: "候选选择分布", shows: "全量 DeepSeek 标注的 A/B/C/D 选择占比", source: "labeling_result_combined", insight: "模型对候选的偏好是否存在明显偏差" },
          { name: "各标注员标注数量", shows: "每位标注员完成的样本量", source: "标注视图.annotator_id", insight: "标注工作量分配是否均衡" },
          { name: "标注耗时分布", shows: "单条标注耗时（秒）的桶分布", source: "标注视图.lead_time_sec", insight: "标注效率，耗时过长可能说明任务难度不均" },
          { name: "样本来源分布", shows: "各来源的任务数与标注数", source: "标注视图.sample_source", insight: "标注样本的构成比例" },
          { name: "验证集 vs 主样本集", shows: "验证集与主样本集的选择构成对比", source: "标注视图.is_validation + choice_code", insight: "人工校验与主标注的一致性" },
          { name: "任务标注覆盖", shows: "无/单/多标注的任务数", source: "标注视图.task_id 聚合", insight: "每任务被标注了几次，覆盖质量" },
        ],
      },
    ],
  },
  {
    slug: "detail",
    title: "数据明细查询",
    icon: "detail",
    summary: "逐条浏览原始岗位记录，含筛选、搜索、排序、抽屉详情。",
    pageHref: "/detail",
    sections: [
      {
        heading: "页面定位",
        paragraphs: [
          "前面页面都是聚合统计，本页回到数据本身：逐条查看岗位记录，验证聚合结果的真实性、抽查单条数据质量、按条件导出 CSV。是分析师抽查和校验的入口。",
        ],
      },
      {
        heading: "表关联关系",
        table: {
          headers: ["表", "关联方式", "关联键", "提供字段"],
          rows: [
            ["recruitment_jobs_normalized", "主表", "recruitment_record_id", "岗位标题/描述/薪资/公司/城市/学历/经验"],
            ["occupation_detail_matches", "LEFT JOIN", "recruitment_record_id", "职业编码/名称/层级/置信度"],
            ["skill_extraction_v3_results", "LEFT JOIN", "recruitment_record_id", "硬技能/软技能列表"],
          ],
        },
      },
      {
        heading: "字段说明（主表核心列）",
        table: {
          headers: ["字段", "含义"],
          rows: [
            ["job_title", "岗位名称"],
            ["job_description_raw", "岗位描述原文（技能/职业分析的基础文本）"],
            ["salary_raw", "薪资原始文本（如 10-15K）"],
            ["work_city", "工作城市"],
            ["publish_date", "发布日期（text 类型，如 2025-06-30）"],
            ["education_requirement_raw / experience_requirement_raw", "学历/经验要求的原始自由文本"],
            ["company_name / company_size_raw / company_industry_raw", "公司名/规模/行业原始文本"],
          ],
        },
      },
      {
        heading: "功能说明",
        paragraphs: [
          "支持 7 维筛选（平台/城市/学历/经验/行业/日期区间）+ 岗位名关键词搜索 + 多列排序 + 分页。点任意行打开抽屉，展示完整详情（含职业识别与技能抽取）。筛选和搜索组合可导出 CSV（封顶 5 万行）。",
        ],
      },
    ],
  },
  {
    slug: "dictionary",
    title: "数据字典",
    icon: "dictionary",
    summary: "指标口径定义与数据库表结构说明，数据资产目录。",
    pageHref: "/dictionary",
    sections: [
      {
        heading: "页面定位",
        paragraphs: [
          "作为数据资产目录：一是汇总各页面 KPI 的计算口径（避免口径理解分歧），二是列出项目数据库核心表的字段结构（字段名/类型/可空/说明），供分析者和开发者在引用字段前查阅。",
        ],
      },
      {
        heading: "数据来源",
        bullets: [
          "指标口径：从各页面查询模块的 SQL 注释中提取，按页面分组展示",
          "表结构：实时读取 PostgreSQL information_schema.columns，与数据库实际结构保持一致",
        ],
      },
      {
        heading: "设计考虑",
        bullets: [
          "指标按页面分组折叠展示——每个页面的口径自成一块，便于对照实际图表",
          "表结构按 Schema 两级折叠——public / annotations / test 三个 Schema 分开，字段列标明可空性",
        ],
      },
    ],
  },
];
