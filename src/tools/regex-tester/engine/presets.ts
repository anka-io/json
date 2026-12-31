import type { RegexFlags } from './regexEngine';

export type RegexPresetCategory = 'all' | 'contact' | 'dev' | 'datetime_num' | 'text';

export interface RegexPresetCategoryMeta {
  id: RegexPresetCategory;
  label: string;
}

export const REGEX_PRESET_CATEGORIES: RegexPresetCategoryMeta[] = [
  { id: 'all', label: '全部' },
  { id: 'contact', label: '联系与身份' },
  { id: 'dev', label: '网络与开发' },
  { id: 'datetime_num', label: '日期与数字' },
  { id: 'text', label: '字符与校验' },
];

export interface RegexPreset {
  id: string;
  category: Exclude<RegexPresetCategory, 'all'>;
  name: string;
  description: string;
  pattern: string;
  flags: RegexFlags;
  sampleText: string;
  sampleReplacement?: string;
}

const F_GM: RegexFlags = { g: true, i: false, m: true, s: false, u: false };
const F_GIM: RegexFlags = { g: true, i: true, m: true, s: false, u: false };
const F_G: RegexFlags = { g: true, i: false, m: false, s: false, u: false };

export const REGEX_PRESETS: RegexPreset[] = [
  // 联系与身份
  {
    id: 'email',
    category: 'contact',
    name: '电子邮箱 (Email)',
    description: '匹配常见邮箱地址并捕获用户名与域名',
    pattern: '(?<user>[a-zA-Z0-9._%+-]+)@(?<domain>[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})',
    flags: F_GM,
    sampleText:
      '联系人：alice.dev@example.com，技术支持 support@openjson.dev\n无效示例：test@.com、@nodomain.org、bob+tag@sub.company.cn',
    sampleReplacement: '$<user> [at] $<domain>',
  },
  {
    id: 'cn-mobile',
    category: 'contact',
    name: '中国大陆手机号',
    description: '匹配 11 位 13–19 开头手机号，支持脱敏替换',
    pattern: '(?<!\\d)(1[3-9]\\d)(\\d{4})(\\d{4})(?!\\d)',
    flags: F_GM,
    sampleText: '客服热线：13800138000，备用：18612345678\n非手机号：12345678901、138001380009',
    sampleReplacement: '$1****$3',
  },
  {
    id: 'cn-landline',
    category: 'contact',
    name: '中国固定电话',
    description: '匹配 3–4 位区号加 7–8 位号码的座机格式',
    pattern: '(?<!\\d)(0\\d{2,3}-?\\d{7,8})(?!\\d)',
    flags: F_GM,
    sampleText: '北京总机：010-82652688，杭州分部：0571-88991234，直拨 02158886666',
  },
  {
    id: 'cn-idcard',
    category: 'contact',
    name: '中国居民身份证号（18位）',
    description: '匹配 18 位二代身份证号（含末位 X/x）',
    pattern:
      '(?<!\\d)([1-9]\\d{5})(19|20)(\\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\\d|3[01])(\\d{3}[0-9Xx])(?!\\d)',
    flags: F_GM,
    sampleText: '测试样本：11010519900307123X、310101200211258842\n非法月份：110105199013071234',
    sampleReplacement: '$1********$6',
  },
  {
    id: 'cn-postcode',
    category: 'contact',
    name: '中国邮政编码',
    description: '匹配 6 位数字邮政编码（首位非 0）',
    pattern: '(?<!\\d)[1-9]\\d{5}(?!\\d)',
    flags: F_GM,
    sampleText: '北京市海淀区 100080，上海市浦东新区 200120，错误 012345',
  },
  {
    id: 'qq-number',
    category: 'contact',
    name: 'QQ 号码',
    description: '匹配 5–11 位非 0 开头的数字账号',
    pattern: '(?<!\\d)[1-9]\\d{4,10}(?!\\d)',
    flags: F_GM,
    sampleText: '联系 QQ：10001、9876543210；无效：012345、1234',
  },

  // 网络与开发
  {
    id: 'url',
    category: 'dev',
    name: 'HTTP / HTTPS 网址',
    description: '提取完整 URL 并捕获协议与主机名',
    pattern: '(?<protocol>https?)://(?<host>[\\w.-]+(?::\\d+)?)(?<path>/[^\\s"\'<>]*)?',
    flags: F_GIM,
    sampleText:
      '官网：https://openjson.dev/tools/regex?lang=zh\n本地调试：http://localhost:5173/api/v1/health\n普通文本 ftp://ignored.example.com',
  },
  {
    id: 'ipv4',
    category: 'dev',
    name: 'IPv4 地址',
    description: '严格校验每段 0–255 范围的 IPv4 地址',
    pattern:
      '\\b(?:(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\b',
    flags: F_GM,
    sampleText:
      '允许名单：192.168.1.1, 10.0.0.255, 127.0.0.1\n越界无效：256.100.1.1, 192.168.1.999',
  },
  {
    id: 'mac-address',
    category: 'dev',
    name: 'MAC 物理地址',
    description: '匹配冒号或连字符分隔的 6 组十六进制 MAC 地址',
    pattern: '\\b(?:[0-9a-fA-F]{2}[:-]){5}[0-9a-fA-F]{2}\\b',
    flags: F_GM,
    sampleText: 'eth0: 00:1A:2B:3C:4D:5E\nwlan0: a4-5e-60-c8-9f-01\ninvalid: GG:1A:2B:3C:4D:5E',
  },
  {
    id: 'hex-color',
    category: 'dev',
    name: '十六进制颜色值 (#HEX)',
    description: '匹配 #RGB / #RRGGBB / #RRGGBBAA 颜色字面量',
    pattern: '#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\\b',
    flags: F_GIM,
    sampleText: 'Brand: #00b96b, Surface: #fff, Overlay: #0f172a80, Invalid: #12345',
  },
  {
    id: 'semver',
    category: 'dev',
    name: '语义化版本号 (SemVer)',
    description: '匹配 v1.2.3 或 2.0.0-beta.1+build.42 版本号',
    pattern:
      '\\bv?(?<major>0|[1-9]\\d*)\\.(?<minor>0|[1-9]\\d*)\\.(?<patch>0|[1-9]\\d*)(?:-(?<prerelease>[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?(?:\\+(?<build>[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?\\b',
    flags: F_GM,
    sampleText: 'Release tags: v1.0.0, 2.14.3-rc.1, 3.0.0-beta.2+exp.sha.5114f85, bad: 01.2.3',
  },
  {
    id: 'html-tag',
    category: 'dev',
    name: 'HTML 成对标签',
    description: '匹配 HTML 开始标签、内部文本与闭合标签',
    pattern: '<(?<tag>[a-zA-Z][a-zA-Z0-9-]*)\\b[^>]*>(?<content>[\\s\\S]*?)</\\k<tag>>',
    flags: F_GM,
    sampleText: '<div class="card"><h2>OpenJson</h2><p>本地正则工具</p></div>',
    sampleReplacement: '[$<tag>]: $<content>',
  },
  {
    id: 'uuid',
    category: 'dev',
    name: 'UUID (标准 36 位)',
    description: '匹配 8-4-4-4-12 十六进制 UUID 字符串',
    pattern: '\\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\\b',
    flags: F_GIM,
    sampleText:
      'traceId=550e8400-e29b-41d4-a716-446655440000\nrequestId=0194f1a2-7b3c-7def-8000-123456789abc',
  },
  {
    id: 'env-kv',
    category: 'dev',
    name: '.env 环境变量键值对',
    description: '提取非注释行的 KEY=VALUE 配置项',
    pattern: '^(?<key>[A-Z][A-Z0-9_]*)=(?<value>.*)$',
    flags: F_GM,
    sampleText:
      '# Database settings\nDB_HOST=127.0.0.1\nDB_PORT=5432\nAPI_TOKEN="secret_live_9981"',
    sampleReplacement: '"$<key>": "$<value>"',
  },

  // 日期与数字
  {
    id: 'date-ymd',
    category: 'datetime_num',
    name: '日期 (YYYY-MM-DD)',
    description: '匹配标准 ISO 日期并分别捕获年、月、日',
    pattern: '\\b(?<year>\\d{4})-(?<month>0[1-9]|1[0-2])-(?<day>0[1-9]|[12]\\d|3[01])\\b',
    flags: F_GM,
    sampleText: '发布计划：2026-01-15、2026-12-31；非法日期：2026-13-40',
    sampleReplacement: '$<year>年$<month>月$<day>日',
  },
  {
    id: 'time-hms',
    category: 'datetime_num',
    name: '24 小时制时间 (HH:mm:ss)',
    description: '匹配 00:00:00 至 23:59:59 时间戳',
    pattern: '\\b(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d\\b',
    flags: F_GM,
    sampleText: '定时任务触发：00:05:30、14:30:00、23:59:59；非法：25:61:00',
  },
  {
    id: 'integer',
    category: 'datetime_num',
    name: '整数（含正负号）',
    description: '匹配独立的正负整数',
    pattern: '(?<![\\d.])[-+]?\\b\\d+\\b(?!\\.\\d)',
    flags: F_GM,
    sampleText: '温度变化：-12, 0, +42, 1024；忽略小数 3.14 和 -0.5',
  },
  {
    id: 'decimal-amount',
    category: 'datetime_num',
    name: '金额 / 浮点数（保留 2 位小数）',
    description: '匹配标准小数金额数值',
    pattern: '(?<!\\d)-?\\d+\\.\\d{1,2}(?!\\d)',
    flags: F_GM,
    sampleText: '订单明细：¥199.90，折扣 -20.5，实付 179.40，整数 100 不匹配',
  },
  {
    id: 'thousand-sep',
    category: 'datetime_num',
    name: '数字千分位格式化（正向预查）',
    description: '配合替换模板 "," 将大数字快速格式化为千分位',
    pattern: '\\B(?=(?:\\d{3})+(?!\\d))',
    flags: F_G,
    sampleText: '营收总额：1234567890 元，访问量 9876543 次',
    sampleReplacement: ',',
  },

  // 字符与校验
  {
    id: 'chinese-chars',
    category: 'text',
    name: '中文汉字提取',
    description: '匹配连续的简体/繁体中文汉字片段',
    pattern: '[\\u4e00-\\u9fa5]+',
    flags: F_GM,
    sampleText: 'OpenJson 是一款纯本地、无广告的 Developer 开发者工具平台（2026）。',
  },
  {
    id: 'username',
    category: 'text',
    name: '用户名校验（4–16 位）',
    description: '字母开头，允许字母、数字、下划线与连字符',
    pattern: '^[a-zA-Z][a-zA-Z0-9_-]{3,15}$',
    flags: F_GM,
    sampleText: 'alice_01\ndev-master\n123invalid\nab\nvalidUser_2026',
  },
  {
    id: 'strong-password',
    category: 'text',
    name: '强密码校验（8+ 位多类型）',
    description: '至少 8 位，同时包含大写、小写字母、数字和特殊符号',
    pattern: '^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9\\s]).{8,}$',
    flags: F_GM,
    sampleText: 'Weak123\nOpenJson@2026\nonlylowercase1!\nTr0ub4dor&3',
  },
  {
    id: 'trim-whitespace',
    category: 'text',
    name: '去除每行首尾空白',
    description: '匹配每行开头和结尾的多余空格或制表符（替换为空串）',
    pattern: '^[ \\t]+|[ \\t]+$',
    flags: F_GM,
    sampleText: '   第一行有前后空格   \n\t第二行有制表符\t\n第三行正常',
    sampleReplacement: '',
  },
  {
    id: 'duplicate-words',
    category: 'text',
    name: '重复连续单词检测（反向引用）',
    description: '利用 \\1 反向引用揪出文案中误写的连续重复英文词',
    pattern: '\\b([a-zA-Z]+)\\s+\\1\\b',
    flags: F_GIM,
    sampleText: 'This is is a quick regex test test for finding duplicate words.',
    sampleReplacement: '$1',
  },
];
