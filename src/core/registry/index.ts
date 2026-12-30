import { lazy } from 'react';
import type { ToolCategory, ToolCategoryId, ToolDefinition } from './types';

export const TOOL_CATEGORIES: ToolCategory[] = [
  {
    id: 'json',
    label: 'JSON工具',
    description: 'JSON 格式化、校验、树形编辑、对比与代码生成',
    iconName: 'Braces',
  },
  {
    id: 'format',
    label: '格式化',
    description: 'XML、SQL、HTML、CSS、YAML 等代码美化',
    iconName: 'Paintbrush',
  },
  {
    id: 'common',
    label: '常用工具',
    description: '时间戳、UUID、Cron 表达式与正则测试',
    iconName: 'Wrench',
  },
  {
    id: 'image',
    label: '图片工具',
    description: '图片 Base64 互转、压缩与 SVG 优化',
    iconName: 'Image',
  },
  {
    id: 'network',
    label: '网络工具',
    description: 'URL 解析、HTTP 状态码与 IP 查询',
    iconName: 'Globe',
  },
  {
    id: 'text',
    label: '文本工具',
    description: '文本 Diff 对比、去重、排序与字数统计',
    iconName: 'FileText',
  },
  {
    id: 'crypto',
    label: '编码加密',
    description: 'Base64、URL 编解码、JWT 解析、MD5/SHA 哈希',
    iconName: 'Lock',
  },
];

const JsonFormatterPage = lazy(() => import('@/tools/json-formatter'));
const JsonDiffPage = lazy(() => import('@/tools/json-diff'));
const JsonToTypesPage = lazy(() => import('@/tools/json-to-types'));

export const TOOLS_REGISTRY: ToolDefinition[] = [
  // JSON 工具（首期核心实现）
  {
    id: 'json-formatter',
    name: 'JSON 在线解析与格式化',
    shortName: 'JSON 格式化',
    description: '实时校验、大数保真、树形点击编辑、压缩转义与一键修复',
    category: 'json',
    path: '/',
    keywords: ['json', 'format', 'formatter', 'tree', 'parse', 'minify', 'escape', '格式化', '校验', '解析'],
    status: 'ready',
    badge: '核心',
    isDefaultHome: true,
    component: JsonFormatterPage,
  },
  {
    id: 'json-diff',
    name: 'JSON 对比 (Diff)',
    shortName: 'JSON 对比',
    description: '语义级结构对比、64位大数精确比对、并排高亮与差异清单',
    category: 'json',
    path: '/tools/json-diff',
    keywords: ['json', 'diff', 'compare', '对比', '差异'],
    status: 'ready',
    badge: '新上线',
    component: JsonDiffPage,
  },
  {
    id: 'json-to-types',
    name: 'JSON 转 TypeScript / Go / Java',
    shortName: 'JSON 转 TS / Go / Java',
    description: '自动推断可选字段与 64 位整型，一键生成 TS Interface、Go Struct 与 Java Record/Class',
    category: 'json',
    path: '/tools/json-to-types',
    keywords: ['json', 'typescript', 'go', 'java', 'interface', 'struct', 'record', '实体', '类型'],
    status: 'ready',
    badge: '新上线',
    component: JsonToTypesPage,
  },
  {
    id: 'jsonpath',
    name: 'JSONPath 表达式查询',
    shortName: 'JSONPath 查询',
    description: '使用 JSONPath 语法快速筛选与提取嵌套数据',
    category: 'json',
    path: '/tools/jsonpath',
    keywords: ['jsonpath', 'query', 'filter', '查询'],
    status: 'coming_soon',
  },

  // 格式化分类（预留扩展）
  {
    id: 'yaml-json',
    name: 'YAML ⇄ JSON 互转',
    description: 'YAML 与 JSON 双向无损转换与格式化',
    category: 'format',
    path: '/tools/yaml-json',
    keywords: ['yaml', 'yml', 'json', 'convert'],
    status: 'coming_soon',
  },
  {
    id: 'sql-formatter',
    name: 'SQL 格式化美化',
    description: '支持 MySQL / PostgreSQL / SQLite 语句缩进美化',
    category: 'format',
    path: '/tools/sql-formatter',
    keywords: ['sql', 'format', 'mysql', 'postgres'],
    status: 'coming_soon',
  },

  // 常用工具
  {
    id: 'timestamp',
    name: '时间戳转换',
    description: 'Unix 秒/毫秒时间戳与本地/UTC 日期互转',
    category: 'common',
    path: '/tools/timestamp',
    keywords: ['timestamp', 'date', 'unix', '时间'],
    status: 'coming_soon',
  },
  {
    id: 'uuid-generator',
    name: 'UUID / ULID 生成器',
    description: '批量生成 UUID v4/v7 与 NanoID',
    category: 'common',
    path: '/tools/uuid',
    keywords: ['uuid', 'guid', 'nanoid', 'id'],
    status: 'coming_soon',
  },

  // 图片工具
  {
    id: 'image-base64',
    name: '图片 ⇄ Base64 转换',
    description: '本地完成图片与 Data URL Base64 互转',
    category: 'image',
    path: '/tools/image-base64',
    keywords: ['image', 'base64', 'png', 'svg'],
    status: 'coming_soon',
  },

  // 网络工具
  {
    id: 'url-parser',
    name: 'URL 参数解析与构造',
    description: '拆解 Query Params、协议、路径并支持快速编辑',
    category: 'network',
    path: '/tools/url-parser',
    keywords: ['url', 'query', 'uri', '解析'],
    status: 'coming_soon',
  },

  // 文本工具
  {
    id: 'text-diff',
    name: '文本差异对比',
    description: '按行/按词高亮显示两段文本差异',
    category: 'text',
    path: '/tools/text-diff',
    keywords: ['text', 'diff', 'compare', '文本对比'],
    status: 'coming_soon',
  },

  // 编码加密
  {
    id: 'base64-codec',
    name: 'Base64 编解码',
    description: '支持 UTF-8 中文文本与 URL-Safe Base64 编解码',
    category: 'crypto',
    path: '/tools/base64',
    keywords: ['base64', 'encode', 'decode', '编码'],
    status: 'coming_soon',
  },
  {
    id: 'jwt-decoder',
    name: 'JWT 在线解析',
    description: '本地解码 JWT Header 与 Payload，检查过期时间',
    category: 'crypto',
    path: '/tools/jwt',
    keywords: ['jwt', 'token', 'auth', 'decode'],
    status: 'coming_soon',
  },
];

export function getToolsByCategory(categoryId: ToolCategoryId): ToolDefinition[] {
  return TOOLS_REGISTRY.filter((tool) => tool.category === categoryId);
}

export function getToolById(id: string): ToolDefinition | undefined {
  return TOOLS_REGISTRY.find((tool) => tool.id === id);
}

export function getToolByPath(pathname: string): ToolDefinition | undefined {
  return TOOLS_REGISTRY.find((tool) => tool.path === pathname);
}

export function searchTools(query: string): ToolDefinition[] {
  const q = query.trim().toLowerCase();
  if (!q) return TOOLS_REGISTRY;
  return TOOLS_REGISTRY.filter(
    (t) =>
      t.name.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.keywords.some((k) => k.toLowerCase().includes(q)),
  );
}
