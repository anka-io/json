# DESIGN.md — 开源 JSON 开发者工具平台设计规范

> 本文档为本项目前端 UI/UX 的**唯一事实来源（Single Source of Truth）**。
> 任何新建页面、工具模块或组件样式修改，均须严格遵守本规范与统一 Design Tokens，禁止混用其他设计体系的冲突规则。

---

## 1. 设计体系筛选与融合原则

基于本项目的业务定位（**面向开发者的开源高频工具平台，首期复刻并优化 Json.cn 左右分栏 JSON 工作台，后续横向扩展 30+ 独立开发工具**），我们对六套主流官方设计体系进行评估与筛选：

| 设计体系 | 评估结论 | 采纳/排除说明 |
| :--- | :--- | :--- |
| **Microsoft Fluent 2** | **主体系（Primary）** | 采用其 **4px 基准间距体系**（含 2px/6px 紧凑微调）、桌面生产力工作台与命令栏（Command Bar）对齐规则、克制的圆角与清晰焦点态。 |
| **IBM Carbon Design System** | **辅体系（Secondary）** | 采用其 **高密度数据/开发者工具人体工学**、2px–64px 间距阶梯、等宽代码与树形视图排版纪律、以及低饱和度中性灰层次。 |
| **Atlassian Design System** | **局部借鉴（Tokens 治理）** | 仅借鉴其**语义化 Design Token 命名方法**（Surface / Border / Text / Brand），确保未来扩展到数十个工具页面时风格零漂移。 |
| **Apple HIG** | 排除（避免冲突） | 偏向消费级大留白与毛玻璃装饰，不适合高信息密度代码工作台。 |
| **Material Design 3** | 排除（避免冲突） | 偏向大圆角、高海拔阴影与涟漪动效，易在工具栏造成视觉噪音。 |
| **Ant Design** | 排除（避免冲突） | 偏向传统企业管理后台 24 栏表单风格，与轻量级开发者工作台气质不同。 |

### 防视觉冲突铁律
1. **禁止硬编码零散像素**：所有间距、字号、圆角、色值必须引用本文定义的 Design Tokens（CSS Variables）。
2. **克制阴影，以边界定层级**：常规面板间使用 `1px` 低对比度分割线（`--color-border-subtle`）与微弱背景色差区分，阴影（Elevation）仅用于下拉菜单、弹窗（Command Palette）、Tooltip 与 Toast。
3. **单一主色策略**：沿用 Json.cn 辨识度极高的**翡翠绿（Emerald `#00b96b`）**作为唯一品牌强调色，其他彩色仅用于语义状态（错误/警告/成功）与 JSON 语法高亮。

---

## 2. 统一 Design Tokens

实现层统一定义于 `src/styles/tokens.css`，支持浅色（默认）与深色（`[data-theme="dark"]`）双主题无缝切换。

### 2.1 色彩系统（Semantic Color Tokens）

#### 浅色主题（Light — 默认）
```css
:root {
  color-scheme: light;

  /* Brand */
  --color-brand: #00b96b;
  --color-brand-hover: #00a35e;
  --color-brand-active: #008c51;
  --color-brand-subtle: #ecfdf5;
  --color-brand-border: #a7f3d0;

  /* Surfaces (Carbon / Fluent 分层逻辑) */
  --color-bg-canvas: #f3f5f8;       /* 柔和画布底色 */
  --color-bg-surface: #ffffff;      /* 主编辑区 / 树形视图卡片 / 顶栏 */
  --color-bg-subtle: #f8fafc;       /* 次级工具栏 / 卡片底栏背景 */
  --color-bg-control: #eef2f6;      /* Segmented 控件槽位 */
  --color-bg-hover: #f1f5f9;        /* 按钮 / 菜单项悬停 */
  --color-bg-active: #e2e8f0;       /* 按下态 / 选中态 */
  --color-bg-elevated: #ffffff;     /* 下拉菜单 / 弹窗浮层 */

  /* Borders */
  --color-border-subtle: #e5e9f0;   /* 常规分割线 */
  --color-border-default: #d5dce6;  /* 输入框 / 按钮边框 */
  --color-border-strong: #94a3b8;   /* 强调边框 / 拖拽手柄 */

  /* Typography */
  --color-text-primary: #0f172a;    /* 正文 / 主标题 */
  --color-text-secondary: #475569;  /* 次级导航 / 图标默认色 */
  --color-text-muted: #64748b;      /* 辅助说明 / 节点计数 / Placeholder */
  --color-text-disabled: #94a3b8;
  --color-text-inverse: #ffffff;

  /* Semantic Status */
  --color-success: #059669;
  --color-success-bg: #ecfdf5;
  --color-warning: #d97706;
  --color-warning-bg: #fffbeb;
  --color-error: #dc2626;
  --color-error-bg: #fef2f2;
  --color-error-border: #fecaca;
  --color-info: #2563eb;
  --color-info-bg: #eff6ff;

  /* JSON Syntax Highlighting (WCAG AA 对比度) */
  --json-key: #1e293b;              /* 对象键名：深石板色 */
  --json-string: #059669;           /* 字符串：翡翠绿 */
  --json-number: #2563eb;           /* 数字：深蓝 */
  --json-boolean: #d97706;          /* 布尔：琥珀 */
  --json-null: #94a3b8;             /* Null：中性灰 */
  --json-punctuation: #94a3b8;      /* 括号/冒号/逗号 */
  --json-line-hover: #f8fafc;       /* 树节点行悬停 */
  --json-match-bg: #fef08a;
  --json-match-text: #0f172a;

  /* Diff Tokens */
  --diff-add-bg: #ecfdf5;
  --diff-add-gutter: #d1fae5;
  --diff-add-text: #047857;
  --diff-del-bg: #fef2f2;
  --diff-del-gutter: #fee2e2;
  --diff-del-text: #b91c1c;
  --diff-mod-bg: #fffbeb;
  --diff-mod-gutter: #fef3c7;
  --diff-mod-text: #b45309;
  --diff-empty-bg: #f8fafc;
}
```

#### 深色主题（Dark）
```css
[data-theme="dark"] {
  color-scheme: dark;

  --color-brand: #10b981;
  --color-brand-hover: #34d399;
  --color-brand-active: #059669;
  --color-brand-subtle: rgba(16, 185, 129, 0.14);
  --color-brand-border: rgba(16, 185, 129, 0.35);

  --color-bg-canvas: #0b0e14;
  --color-bg-surface: #131720;
  --color-bg-subtle: #181d28;
  --color-bg-control: #1e2433;
  --color-bg-hover: #212838;
  --color-bg-active: #2a3245;
  --color-bg-elevated: #191f2b;

  --color-border-subtle: #232a38;
  --color-border-default: #2c3547;
  --color-border-strong: #475569;

  --color-text-primary: #f1f5f9;
  --color-text-secondary: #94a3b8;
  --color-text-muted: #64748b;
  --color-text-disabled: #475569;
  --color-text-inverse: #06281c;

  --color-success: #34d399;
  --color-success-bg: rgba(16, 185, 129, 0.14);
  --color-warning: #fbbf24;
  --color-warning-bg: rgba(245, 158, 11, 0.14);
  --color-error: #f87171;
  --color-error-bg: rgba(239, 68, 68, 0.14);
  --color-error-border: rgba(239, 68, 68, 0.35);
  --color-info: #60a5fa;
  --color-info-bg: rgba(59, 130, 246, 0.14);

  --json-key: #7dd3fc;
  --json-string: #6ee7b7;
  --json-number: #c4b5fd;
  --json-boolean: #fbbf24;
  --json-null: #64748b;
  --json-punctuation: #64748b;
  --json-line-hover: rgba(255, 255, 255, 0.035);
  --json-match-bg: rgba(250, 204, 21, 0.28);
  --json-match-text: #fef08a;
}
```

### 2.2 间距规范（Fluent 2 4px 基准 + Carbon 2px 微调）

| Token | 数值 | 用途说明 |
| :--- | :--- | :--- |
| `--space-0` | `0px` | 归零 |
| `--space-0-5` | `2px` | 紧凑代码/树节点内部微调、Inline Badge 间距 |
| `--space-1` | `4px` | 图标与文字间距、工具栏相邻按钮间距 |
| `--space-1-5` | `6px` | 紧凑型按钮垂直内边距、SplitPane 手柄命中宽度 |
| `--space-2` | `8px` | 工具栏分组间距、卡片内部小间距 |
| `--space-3` | `12px` | 工具栏左右内边距、面板标准内边距、表单项间距 |
| `--space-4` | `16px` | 顶栏水平内边距、独立区域间距、栅格 Gutter（移动端） |
| `--space-5` | `20px` | 弹窗内边距 |
| `--space-6` | `24px` | 页面区块间距、栅格 Gutter（桌面端） |
| `--space-8` | `32px` | 大区块留白、空状态上下边距 |
| `--space-12` | `48px` | 空状态主视觉留白 |

### 2.3 排版规范（Typography Tokens）

```css
:root {
  --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  --font-mono: "JetBrains Mono", "Fira Code", "Cascadia Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;

  --text-xs: 12px;     /* line-height: 16px — 辅助提示、行号、节点统计、快捷键标签 */
  --text-sm: 13px;     /* line-height: 20px — 工具栏标签、下拉菜单项、代码编辑器默认字号 */
  --text-base: 14px;   /* line-height: 22px — 一级导航、标准正文、按钮文字 */
  --text-lg: 16px;     /* line-height: 24px — 弹窗标题、子页面小节标题 */
  --text-xl: 20px;     /* line-height: 28px — 品牌 Logo 文字、应用广场主标题 */
}
```
- **等宽数字对齐**：行号、字节统计、JSON 树节点索引与数组长度统一开启 `font-variant-numeric: tabular-nums`。

### 2.4 圆角、阴影与层级（Radius, Elevation, Z-Index）

```css
:root {
  /* Radius (Fluent 2 克制圆角) */
  --radius-sm: 5px;    /* 工具栏图标按钮、Inline 编辑器、Tag */
  --radius-md: 7px;    /* 标准按钮、输入框、下拉菜单项 */
  --radius-lg: 10px;   /* 工作台卡片、下拉面板、错误提示框 */
  --radius-xl: 12px;   /* 模态框、Command Palette */
  --radius-full: 9999px;

  /* Elevation (仅用于浮层) */
  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.06);
  --shadow-md: 0 4px 12px rgba(15, 23, 42, 0.08), 0 1px 2px rgba(15, 23, 42, 0.04);
  --shadow-lg: 0 12px 32px rgba(15, 23, 42, 0.14), 0 2px 6px rgba(15, 23, 42, 0.06);

  /* Z-Index */
  --z-base: 0;
  --z-sticky: 10;
  --z-header: 20;
  --z-dropdown: 30;
  --z-drawer: 40;
  --z-modal: 50;
  --z-toast: 60;
  --z-tooltip: 70;

  /* Motion */
  --duration-fast: 120ms;
  --duration-normal: 180ms;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
}
```

---

## 3. 栅格系统与工作台布局几何

本项目包含两类页面结构：

### 3.1 工具工作台页（如 JSON 格式化首页、Diff、编解码）
采用 **全视口锁定壳体（`height: 100dvh; overflow: hidden`）+ 柔和画布包裹圆角双栏卡片**，消除传统全屏贴边白板的粗糙感与不对称问题：

| 区域 | 固定尺寸 | 布局规则 |
| :--- | :--- | :--- |
| **单层主顶栏（Global Header）** | 高度 `52px`，左右内边距 `16px` | 左侧品牌图标 + `OpenJson` 字标 + 工具分类 Mega-Menu 切换胶囊 + 应用广场入口；右侧居中搜索触发条（`Ctrl K`）+ 历史/收藏/主题/GitHub 图标组。 |
| **工作台画布容器（Workbench Canvas）** | 高度 `calc(100dvh - 52px)`，四周内边距 `12px` | 背景 `--color-bg-canvas`（Light `#f3f5f8` / Dark `#0b0e14`），左右两张独立圆角卡片（`10px` 圆角、`1px` 柔边框、微弱 `--shadow-card`）。中间 `12px` 拖拽呼吸缝，悬停浮现竖向拖拽胶囊柄。 |
| **对称面板顶栏（Pane Header）** | 高度 `44px`，左右内边距 `14px` | 左右面板严格等高对齐：左侧为标题+实时状态胶囊+快捷动作；右侧为 Segmented 视图切换+实时字段搜索+主操作按钮（复制/下载/全屏）。 |
| **对称次级操作条（Pane Sub-bar）** | 高度 `36px`，左右内边距 `14px` | 背景 `--color-bg-subtle`，承载带文字标签的清晰加工/视图操作，避免堆砌晦涩纯图标。 |
| **面板内置底栏（Pane Footer）** | 高度 `32px`，左右内边距 `14px` | 收纳于卡片内部底边，不贴死浏览器边缘；左侧显示行列与字节数，右侧实时显示悬停/选中节点的 `JSONPath` 与节点总数。 |

### 3.2 目录/展示型页面（如「应用广场」、设置、文档）
采用 **Fluent 2 12 栏弹性栅格**：
- 容器最大宽度 `1280px`，居中显示；
- 桌面端左右外边距 `24px`，列间距（Gutter）`16px`；
- 工具卡片网格：桌面端 4 列（`xl`）/ 3 列（`lg`），平板 2 列（`md`），移动端 1 列（`sm`）。

---

## 4. 组件尺寸、对齐与视觉层级

### 4.1 统一控件尺寸阶梯
| 尺寸 | 高度 | 适用组件 |
| :--- | :--- | :--- |
| `xs` | `24px` | 树节点内联操作按钮、状态 Badge、快捷键 `kbd` |
| `sm` | `28px` | **工具栏图标按钮（`28×28px`）**、工具栏文字按钮、复选框行 |
| `md` | `32px` | 常规主/次按钮、下拉选择框、标准文本输入框 |
| `lg` | `36px` | 全局搜索框（Command Palette）、移动端触摸按钮 |

### 4.2 对齐与图标规范
- **图标规格**：统一使用 `lucide-react`，工具栏与导航图标固定 `16px × 16px`，线宽 `strokeWidth={1.75}`；内联微操作图标固定 `14px × 14px`。
- **工具栏分组**：按功能逻辑分组（编辑处理组：压缩/转义/格式化/排序；文件组：清空/下载/复制；视图组：展开/折叠/保留转义），组内间距 `4px`，组间使用 `1px × 16px` 竖向分割线（`--color-border-subtle`）加左右 `4px` 间距。
- **焦点与无障碍**：所有可交互元素必须支持键盘 Tab 聚焦，使用统一焦点环 `outline: 2px solid var(--color-brand); outline-offset: 1px;`；纯图标按钮必须提供 `aria-label` 与 Tooltip。

### 4.3 留白与视觉层级策略
1. **第一层级（焦点内容）**：左侧代码区与右侧 JSON 树形区使用最高对比度底色（`--color-bg-surface`）与主文本色，确保开发者视线第一时间聚焦在数据本身。
2. **第二层级（操作控制）**：一级导航与面板工具栏使用次级文本色与克制的悬停底色，不抢夺数据区的视觉权重；仅将核心操作（如「一键修复 JSON」、激活状态 Tab）赋予品牌翡翠绿。
3. **第三层级（辅助信息）**：行号、节点数量（`{5}` / `[12]`）、顶部提示语（`可点击键值进行编辑`）使用 `--color-text-muted` 与 `12px` 字号。
4. **呼吸感控制**：JSON 树形视图每层缩进 `20px`，配合 `1px` 极淡纵向引导线；行高 `24px`，保证既高密度又不易误点。

---

## 5. 响应式断点与移动端适配

采用 4 档统一断点（与 Tailwind CSS 默认断点及 Carbon/Fluent 区间对齐）：

| 断点 | 视口宽度 | 布局适配策略 |
| :--- | :--- | :--- |
| **`sm`（移动端）** | `< 640px` | 隐藏二级栏冗余标语，工具分类改为横向可滑动（隐藏滚动条）或收纳进菜单抽屉；主工作区**取消左右并排**，切换为顶部 Segmented Tab（`原始 JSON` / `格式化视图`）；工具栏支持横向滚动；按钮点击热区不小于 `36px`。 |
| **`md`（平板/窄窗）** | `640px – 1023px` | 主工作区默认切换为上下分栏或 Tab 切换（保留快捷切换按钮）；一级导航次级链接收纳进更多菜单。 |
| **`lg`（标准笔记本/桌面）** | `1024px – 1439px` | 单层 `52px` 顶栏 + 左右双卡片 `SplitPane`（45% / 55%）；侧边工具栏默认收起（可手动展开），代码字号 `13px`，画布边距 `12px`。 |
| **`xl`（15.6" 笔记本宽窗）** | `1440px – 1679px` | 全宽工作台延展，保持高密度紧凑比例，侧边栏默认收起，支持手动展开。 |
| **`2xl+`（24" / 27" 大屏与超宽屏）** | `>= 1680px` | 自动展开左侧 `224px` 可折叠工具导航栏（一键秒切全平台工具）；顶栏与工作区居中约束在黄金最大视宽内（`1840px` 含侧栏 / `1600px` 无侧栏，支持顶栏一键切宽屏铺满）；代码字号平滑升至 `14px`、画布边距 `16px`、顶栏 `56px`，消除大屏空旷撕扯感。 |

---

## 6. 视觉验收标准（Visual QA Checklist）

每次完成或修改前端页面后，必须实际启动应用并在真实浏览器中截图检查以下 6 项，发现任何缺陷立即修复并复验：

1. **布局完整性**：全视口 `100dvh` 无意外双滚动条，SplitPane 拖拽顺滑，无元素被裁切或重叠。
2. **对齐精度**：导航栏、二级分类栏、面板工具栏所有图标与文字严格垂直居中对齐，边距符合 4px 栅格。
3. **留白与密度**：既无大块无意义空白，也无文字/按钮贴边拥挤现象。
4. **视觉层级与对比度**：浅色与深色模式下，JSON 语法色、错误提示、按钮状态均清晰可读。
5. **边界态表现**：空内容状态、超长单行字符串、深层嵌套 JSON、非法语法报错面板均排版整洁不撑破容器。
6. **移动端适配（`390×844`）**：无横向页面溢出，Tab 切换与工具栏操作清晰易点。
