# OpenJson

开源、无广告、本地隐私优先的在线 JSON 格式化与开发者工具平台，支持一键部署至 **Cloudflare Workers (Static Assets)** 或 **Cloudflare Pages**。

## 特性

- **仿 Json.cn 高密度工作台布局**：双层导航 + 可拖拽左右分栏，零广告，专注数据本身。
- **64 位大数精度保真**：自研 JSON AST 解析器，不会像原生 `JSON.parse` 那样丢失雪花 ID 等超长整数精度。
- **交互式树形编辑器**：支持折叠/展开、节点数量统计、点击键值原地编辑并双向同步、复制节点值与 `JSONPath`、删除节点。
- **完整工具栏能力**：压缩、格式化、转义/去除转义、`保留转义` 开关、键名升/降序排序、中文 ⇄ Unicode 互转、拖拽导入 `.json`、一键下载与复制、本地历史记录与明暗主题切换。
- **智能容错修复**：精确高亮语法错误行列，内置 `jsonrepair` 一键修复尾逗号、单引号、缺引号键名等非标准 JSON。
- **插件化可扩展架构**：基于 `src/core/registry/` 工具注册表 + 路由级懒加载，后续新增任意工具可自动接入二级分类菜单、应用广场与 `Ctrl+K` 全局搜索。
- **统一设计规范**：基于 Microsoft Fluent 2 + IBM Carbon 融合规范（见 [DESIGN.md](./DESIGN.md)）。

## 本地开发

```bash
npm install
npm run dev
```

运行单元测试与生产构建：

```bash
npm test
npm run build
```

## 部署到 Cloudflare

### 方式一：Cloudflare Workers (Static Assets，推荐)
已内置 `wrangler.jsonc`，执行以下命令即可部署：

```bash
npm run deploy
```

### 方式二：Cloudflare Pages
在 Cloudflare Dashboard 连接本仓库：
- **Build command**: `npm run build`
- **Build output directory**: `dist`

## 新增自定义工具

1. 在 `src/tools/<your-tool>/` 创建工具组件；
2. 在 `src/core/registry/index.ts` 中注册元信息与 `lazy(() => import(...))` 组件；
3. 路由、分类菜单、应用广场与 `Ctrl+K` 全局搜索将自动生效。
