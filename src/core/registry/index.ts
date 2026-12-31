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
    description: 'YAML、SQL 等结构化配置与查询美化',
    iconName: 'Paintbrush',
  },
  {
    id: 'common',
    label: '常用工具',
    description: '时间戳转换、UUID v4/v7、ULID 与 NanoID 生成',
    iconName: 'Wrench',
  },
  {
    id: 'crypto',
    label: '编码加密',
    description: 'Base64 编解码、JWT 验签、Hash/HMAC 校验、AES 加解密与随机密码生成',
    iconName: 'Lock',
  },
  {
    id: 'text',
    label: '文本工具',
    description: '文本差异对比与正则表达式在线测试、替换及代码生成',
    iconName: 'FileText',
  },
  {
    id: 'network',
    label: '网络工具',
    description: 'URL 参数可视化解析、构造与编解码',
    iconName: 'Globe',
  },
  {
    id: 'image',
    label: '图片工具',
    description: '图片 Base64 双向转换、二维码本地生成美化与图片反向识别',
    iconName: 'Image',
  },
];

const JsonFormatterPage = lazy(() => import('@/tools/json-formatter'));
const JsonDiffPage = lazy(() => import('@/tools/json-diff'));
const JsonToTypesPage = lazy(() => import('@/tools/json-to-types'));
const JsonPathPage = lazy(() => import('@/tools/jsonpath'));
const YamlJsonPage = lazy(() => import('@/tools/yaml-json'));
const SqlFormatterPage = lazy(() => import('@/tools/sql-formatter'));
const TimestampPage = lazy(() => import('@/tools/timestamp'));
const UuidGeneratorPage = lazy(() => import('@/tools/uuid-generator'));
const ImageBase64Page = lazy(() => import('@/tools/image-base64'));
const UrlParserPage = lazy(() => import('@/tools/url-parser'));
const TextDiffPage = lazy(() => import('@/tools/text-diff'));
const RegexTesterPage = lazy(() => import('@/tools/regex-tester'));
const Base64CodecPage = lazy(() => import('@/tools/base64-codec'));
const JwtDecoderPage = lazy(() => import('@/tools/jwt-decoder'));
const PasswordGeneratorPage = lazy(() => import('@/tools/password-generator'));
const HashCalculatorPage = lazy(() => import('@/tools/hash-calculator'));
const AesCryptoPage = lazy(() => import('@/tools/aes-crypto'));
const QrCodePage = lazy(() => import('@/tools/qrcode'));

export const TOOLS_REGISTRY: ToolDefinition[] = [
  // JSON 工具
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
    component: JsonToTypesPage,
  },
  {
    id: 'jsonpath',
    name: 'JSONPath 表达式查询',
    shortName: 'JSONPath 查询',
    description: '实时表达式求值、条件过滤 [?(...)]、精确路径明细与 64 位大数保真',
    category: 'json',
    path: '/tools/jsonpath',
    keywords: ['jsonpath', 'query', 'filter', 'path', '查询', '筛选'],
    status: 'ready',
    component: JsonPathPage,
  },

  // 格式化
  {
    id: 'yaml-json',
    name: 'YAML ⇄ JSON 互转',
    shortName: 'YAML ⇄ JSON',
    description: 'YAML 1.2 与 JSON 双向无损实时转换、键名排序与缩进定制',
    category: 'format',
    path: '/tools/yaml-json',
    keywords: ['yaml', 'yml', 'json', 'convert', '互转'],
    status: 'ready',
    component: YamlJsonPage,
  },
  {
    id: 'sql-formatter',
    name: 'SQL 格式化美化',
    shortName: 'SQL 格式化',
    description: '支持 MySQL / PostgreSQL / SQLite / T-SQL 缩进美化、关键字大小写与单行压缩',
    category: 'format',
    path: '/tools/sql-formatter',
    keywords: ['sql', 'format', 'mysql', 'postgres', 'sqlite'],
    status: 'ready',
    component: SqlFormatterPage,
  },

  // 常用工具
  {
    id: 'timestamp',
    name: '时间戳转换',
    shortName: '时间戳转换',
    description: '实时 Unix 时钟、秒/毫秒/微秒自动识别、多时区对照与批量多行转换',
    category: 'common',
    path: '/tools/timestamp',
    keywords: ['timestamp', 'date', 'unix', 'epoch', '时间', '时间戳'],
    status: 'ready',
    component: TimestampPage,
  },
  {
    id: 'uuid-generator',
    name: 'UUID / ULID 生成器',
    shortName: 'UUID / ULID',
    description: '批量生成 UUID v4/v7、ULID 与 NanoID，内置 UUID v7 / ULID 时间反解',
    category: 'common',
    path: '/tools/uuid',
    keywords: ['uuid', 'ulid', 'guid', 'nanoid', 'id', '生成器'],
    status: 'ready',
    component: UuidGeneratorPage,
  },

  // 编码加密
  {
    id: 'jwt-decoder',
    name: 'JWT 在线解析',
    shortName: 'JWT 解析',
    description: '纯本地解码 Header / Payload、自动解读过期时间并支持 Web Crypto HMAC 验签',
    category: 'crypto',
    path: '/tools/jwt',
    keywords: ['jwt', 'token', 'auth', 'decode', 'hs256', '鉴权'],
    status: 'ready',
    component: JwtDecoderPage,
  },
  {
    id: 'base64-codec',
    name: 'Base64 编解码',
    shortName: 'Base64 编解码',
    description: 'UTF-8 中文无乱码、URL-Safe 与无填充支持、本地文件一键转 Base64',
    category: 'crypto',
    path: '/tools/base64',
    keywords: ['base64', 'encode', 'decode', 'url-safe', '编码', '解码'],
    status: 'ready',
    component: Base64CodecPage,
  },
  {
    id: 'password-generator',
    name: '随机密码生成器',
    shortName: '密码生成器',
    description: 'Web Crypto 本地生成高强度密码、比特熵估算、排除易混淆字符与内存级临时记录',
    category: 'crypto',
    path: '/tools/password',
    keywords: ['password', 'pwd', 'random', 'security', 'keygen', '密码', '随机密码', '强密码'],
    status: 'ready',
    component: PasswordGeneratorPage,
  },
  {
    id: 'hash-calculator',
    name: 'Hash / HMAC 哈希计算',
    shortName: 'Hash 哈希计算',
    description: '纯本地实时计算 MD5 / SHA-1 / SHA-256 / SHA-384 / SHA-512 / CRC32，支持 HMAC 签名、文件拖拽校验与哈希比对',
    category: 'crypto',
    path: '/tools/hash',
    keywords: ['hash', 'md5', 'sha1', 'sha256', 'sha384', 'sha512', 'hmac', 'crc32', 'checksum', 'digest', '哈希', '摘要', '校验'],
    status: 'ready',
    component: HashCalculatorPage,
  },
  {
    id: 'aes-crypto',
    name: 'AES 对称加解密',
    shortName: 'AES 加解密',
    description: 'Web Crypto 原生支持 AES-GCM (AEAD/AAD) / CBC / CTR（不含 ECB），提供原始密钥联调与 PBKDF2 自包含口令模式',
    category: 'crypto',
    path: '/tools/aes',
    keywords: ['aes', 'aes-gcm', 'aes-cbc', 'aes-ctr', 'encrypt', 'decrypt', 'cipher', 'pbkdf2', 'crypto', '加密', '解密', '对称加密'],
    status: 'ready',
    badge: '新上线',
    component: AesCryptoPage,
  },

  // 文本工具
  {
    id: 'text-diff',
    name: '文本差异对比',
    shortName: '文本对比',
    description: '支持并排/合并双视图、忽略空白与大小写、增删行数精准统计',
    category: 'text',
    path: '/tools/text-diff',
    keywords: ['text', 'diff', 'compare', '文本对比'],
    status: 'ready',
    component: TextDiffPage,
  },
  {
    id: 'regex-tester',
    name: '正则表达式测试',
    shortName: '正则测试',
    description: '实时双色原地高亮、捕获组明细定位、查找替换预览、24+ 常用正则库与 6 语言代码生成',
    category: 'text',
    path: '/tools/regex',
    keywords: ['regex', 'regexp', 'regular expression', 'match', 'replace', 'pattern', '正则', '正则表达式', '匹配', '替换', '提取'],
    status: 'ready',
    badge: '新上线',
    component: RegexTesterPage,
  },

  // 网络工具
  {
    id: 'url-parser',
    name: 'URL 参数解析与构造',
    shortName: 'URL 解析构造',
    description: '拆解协议/主机/路径/锚点与可编辑 Query 表格，实时双向同步与编解码',
    category: 'network',
    path: '/tools/url-parser',
    keywords: ['url', 'query', 'uri', 'encode', 'decode', '解析'],
    status: 'ready',
    component: UrlParserPage,
  },

  // 图片工具
  {
    id: 'image-base64',
    name: '图片 ⇄ Base64 转换',
    shortName: '图片 ⇄ Base64',
    description: '支持拖拽与剪贴板 Ctrl+V 粘贴截图，生成 Data URL / HTML / CSS 并支持反向预览下载',
    category: 'image',
    path: '/tools/image-base64',
    keywords: ['image', 'base64', 'png', 'svg', 'dataurl', '图片'],
    status: 'ready',
    component: ImageBase64Page,
  },
  {
    id: 'qrcode',
    name: '二维码生成与解析',
    shortName: '二维码工具',
    description: '纯本地实时生成与识别二维码，支持 WiFi/名片/邮箱模板、配色与中心 Logo、一键打印海报、SVG/PNG/JPEG 导出及终端字符预览',
    category: 'image',
    path: '/tools/qrcode',
    keywords: ['qr', 'qrcode', 'barcode', 'wifi', 'vcard', 'svg', 'scan', 'decode', '二维码', '扫码', '生成', '识别'],
    status: 'ready',
    component: QrCodePage,
  },
];

export function getToolsByCategory(categoryId: ToolCategoryId): ToolDefinition[] {
  return TOOLS_REGISTRY.filter((tool) => tool.category === categoryId);
}

export function getToolById(id: string): ToolDefinition | undefined {
  return TOOLS_REGISTRY.find((tool) => tool.id === id);
}

export function getToolByPath(pathname: string): ToolDefinition | undefined {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return TOOLS_REGISTRY.find((tool) => tool.path === normalized);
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
