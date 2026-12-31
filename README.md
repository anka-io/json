# OpenJson

开源、无广告、纯本地隐私优先的在线开发者工具平台，支持一键部署至 **Cloudflare Workers (Static Assets)** 或 **Cloudflare Pages**。

## 已上线工具（15/15 全家桶）

| 分类 | 工具 | 核心特性 |
| :--- | :--- | :--- |
| **JSON 工具** | **JSON 格式化与树形编辑** (`/`) | 64 位大数精度保真、交互式树形点击编辑、实时筛选、`JSONPath` 复制、一键修复 |
| | **JSON 对比 (Diff)** (`/tools/json-diff`) | 语义级 AST 对比、忽略键序、并排/语义清单双视图、64 位大数精准比对 |
| | **JSON 转 TS / Go / Java** (`/tools/json-to-types`) | 自动推断可选字段与 `int64`/`Long`、支持 Go tag / Java 17 `record` / Lombok / Jackson |
| | **JSONPath 表达式查询** (`/tools/jsonpath`) | 支持 `$..`、切片、负索引、条件过滤 `[?(...)]`、正则匹配与路径明细 |
| **格式化** | **YAML ⇄ JSON 互转** (`/tools/yaml-json`) | YAML 1.2 双向实时转换、深度键名排序、2/4 空格缩进 |
| | **SQL 格式化美化** (`/tools/sql-formatter`) | 支持 MySQL / PostgreSQL / SQLite / T-SQL、关键字大小写与单行压缩 |
| **常用工具** | **时间戳转换** (`/tools/timestamp`) | 实时跳动 Unix 时钟、自动识别秒/毫秒/微秒/纳秒、多时区对照与批量多行转换 |
| | **UUID / ULID 生成器** (`/tools/uuid`) | 批量生成 UUID v4/v7、ULID、NanoID，内置 UUID v7 / ULID 时间反解 |
| **编码加密** | **JWT 在线解析** (`/tools/jwt`) | 三段彩色拆解、UTF-8 中文无乱码、自动转换 `exp`/`iat`、Web Crypto HMAC 本地验签 |
| | **Base64 编解码** (`/tools/base64`) | UTF-8 中文无乱码、URL-Safe、去填充 `=`、MIME 76 列换行与本地文件编码 |
| | **随机密码生成器** (`/tools/password`) | Web Crypto 无偏随机生成、比特熵强度估算、排除易混淆字符、批量生成与纯内存临时记录 |
| | **Hash / HMAC 哈希计算** (`/tools/hash`) | 零外部依赖计算 MD5 / SHA-1 / SHA-256 / SHA-384 / SHA-512 / CRC32，支持 HMAC 签名、文件拖拽校验与哈希自动比对 |
| **文本工具** | **文本差异对比** (`/tools/text-diff`) | 并排 / 合并双视图、忽略空白与大小写、增删行统计 |
| **网络工具** | **URL 参数解析与构造** (`/tools/url-parser`) | 协议/主机/路径/锚点拆解、Query 可视化增删改实时回写、URL 编解码 |
| **图片工具** | **图片 ⇄ Base64 转换** (`/tools/image-base64`) | 拖拽/剪贴板 `Ctrl+V` 粘贴截图、导出 Data URL / `<img>` / CSS、反向预览下载 |

## 架构亮点

- **路由级按需懒加载**：全部 15 个工具均为独立代码分割 chunk，访问首页零多余负载。
- **自适应全设备体验**：15.6 寸笔记本保持紧凑双栏；24 寸及以上大屏自动展开 `224px` 快捷侧边工具栏、黄金视宽居中并平滑放大代码字号至 `14px`；移动端自动切换分段 Tab。
- **统一设计系统**：遵循 Microsoft Fluent 2 + IBM Carbon 融合规范（见 [DESIGN.md](./DESIGN.md)），支持浅色 / 深色双主题。

## 本地开发与部署

```bash
npm install
npm run dev      # 本地开发
npm test         # 运行全部单元测试
npm run build    # TypeScript 校验 + Vite 生产构建
npm run deploy   # 一键部署到 Cloudflare Workers (Static Assets)
```
