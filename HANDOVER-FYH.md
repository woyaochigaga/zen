# ZenStorage Shopify 主题 `fyh` 分支完整交接手册

> **交接日期**：2026-12-22  
> **覆盖分支**：`fyh`（远程仓库：<https://github.com/woyaochigaga/zen/tree/fyh>）  
> **基线 → 代码最新提交**：`71ad661` → `ceaf2f4`（共 **17 个**功能与修复提交，新增 28 个 `zs-` / `collection.*` 专属文件，仅改动 2 个 group 配置 JSON，**0 修改共享主题文件**）  
> **同步状态**：全部主题代码已推送至 `origin/fyh` 与 Shopify 草稿主题 **`fyh-edit`（Theme ID：`170180378841`）**。

---

## 1. 项目与环境概览

### 1.1 Git 与协作分工
- **仓库地址**：`https://github.com/woyaochigaga/zen.git`
- **当前接手分支**：`fyh`（已追踪 `origin/fyh`）
- **`fyh` 已负责并完成的全部范围**：
  - **全局布局**：优化版 `Header` 顶部导航栏 & `Footer` 页脚；
  - **全站全部集合页（共 11 个独立 JSON 模板）**：`Sale`、`Bundle`、`Materials` 下级（`Linen Storage` / `Wooden Storage`）、`Rooms` 6 大空间页（含 `Baby & Nursery` / `Linen Closet` / `Kitchen` / `Bedroom` / `Laundry & Bathroom` / `Living & Workspace`）以及 `Categories` 8 大下级通用模板；
  - **集合页专属商品网格、卡片、色块切换与 Quick Shop 右侧抽屉**。
- **另一位开发者（`cjt` 分支）范围**：公共基础组件、首页、产品详情页、About Us 等非集合页。

### 1.2 Shopify 店铺与主题 ID（严防推错）
- **店铺域名（Store）**：`1f7f43-6e.myshopify.com`（主域名 `https://zenstorage.com`）
- **主题 ID 对照**：
  - **`fyh-edit`（草稿预览）**：`170180378841` ← `fyh` 代码已同步至此
  - `cjt-edit`（同事草稿主题）：`170179920089` ← **严禁直接推送**
  - `原始版本`（线上 Live 主题）：`162428027097` ← **严禁直接推送**
- **后台编辑器入口**：`https://admin.shopify.com/store/1f7f43-6e/themes/170180378841/editor`
- **推送命令规范**（始终指定 `--nodelete --only`，避免误删编辑器配置）：
  ```powershell
  shopify theme push --store 1f7f43-6e.myshopify.com --theme 170180378841 --nodelete --only "path/to/file"
  ```

### 1.3 全站草稿主题预览链接（主域名版，可直接点击）
```text
首页（预览新版 Header + Footer）：
https://zenstorage.com/?preview_theme_id=170180378841

Sale 集合页：
https://zenstorage.com/collections/all?view=sale&preview_theme_id=170180378841

Bundle 集合页：
https://zenstorage.com/collections/all?view=bundle&preview_theme_id=170180378841

Baby & Nursery 集合页：
https://zenstorage.com/collections/all?view=room-baby-nursery&preview_theme_id=170180378841

Linen Closet 集合页：
https://zenstorage.com/collections/all?view=room-linen-closet&preview_theme_id=170180378841

Kitchen 集合页：
https://zenstorage.com/collections/kitchen?view=room-kitchen&preview_theme_id=170180378841

Bedroom 集合页：
https://zenstorage.com/collections/bedroom?view=room-bedroom&preview_theme_id=170180378841

Laundry & Bathroom 集合页：
https://zenstorage.com/collections/laundry-bathroom?view=room-laundry-bathroom&preview_theme_id=170180378841

Living & Workspace 集合页：
https://zenstorage.com/collections/living-workspace?view=room-living-workspace&preview_theme_id=170180378841

Materials — Linen Storage：
https://zenstorage.com/collections/all?view=materials-linen&preview_theme_id=170180378841

Materials — Wooden Storage：
https://zenstorage.com/collections/all?view=materials-wooden&preview_theme_id=170180378841

Categories 通用下级模板：
https://zenstorage.com/collections/all?view=category&preview_theme_id=170180378841
```

---

## 2. 已完成功能架构与全部 30 个变更文件清单

### 2.1 全局布局：Header & Footer（6 个文件）
| 状态 | 文件路径 | 核心功能说明 |
|---|---|---|
| 新增 | `sections/zs-header.liquid` | 3 栏公告条 + **左 Logo + 右胶囊搜索框紧邻账户/购物车图标** + 全宽导航与 Mega-Menu（支持多列 `# Group \| /url` 与平铺语法）+ 移动端左滑抽屉；搜索框/面板圆角可调 |
| 新增 | `sections/zs-footer.liquid` | 5 列带竖线分隔页脚（品牌+社媒 / `Information` / `Customer Service` / `Policies` / `Newsletter` 胶囊订阅表单 + 底部版权与支付图标）；内置邮箱 `mailto:` 归一化防 404；订阅表单圆角可调 |
| 新增 | `assets/zs-header-footer.css` | 全选择器限定 `.zs-hf-` 作用域 |
| 新增 | `assets/zs-header.js` | Mega-Menu 悬停/点击/遮罩、智能滚动显隐（下滚全隐藏、上滚呼出单行+左上角汉堡按钮、回顶还原双行）、**右侧胶囊搜索联想面板**（`localStorage` 最近搜索 + 后台可配热门词 + Shopify Predictive Search API + 键盘上下键导航）、原生 `#site-search-sidebar` 与 `#site-cart-sidebar` 抽屉桥接 |
| 修改 | `sections/header-group.json` | 启用 `zs_header`（保留并禁用原 `header` 以便回退）；按 2026-12-20 批注首月先将 **`Categories` 与 `Materials` 的 `hide_item` 设为 `true`**；当前 `Sale` 与 `Bundle` 为预览期临时 `?view=` 链接 |
| 修改 | `sections/footer-group.json` | 启用 `zs_footer`（保留并禁用原 `footer` 以便回退） |

### 2.2 商品网格、卡片、色块切换与 Quick Shop 抽屉（4 个文件）
| 状态 | 文件路径 | 核心功能说明 |
|---|---|---|
| 新增 | `sections/zs-collection-product-grid.liquid` | 专属 AJAX 筛选网格（Section Rendering API，保留预览 `view` 参数）：**去卡片化极简细线左侧筛选栏**（支持可选 `sidebar_title`）、**默认展开全部筛选组**（`expand_all_filters`）、**`Color` 筛选为勾选框 + 14px 圆形色点 + 颜色名 + 数量**、双头价格滑块与输入框联动、`Show more` 折叠、移动端筛选抽屉、`excluded_filter_labels` 隐藏指定筛选组、4 种圆角自定义滑块 |
| 新增 | `snippets/zs-collection-product-card.liquid` | 统一输出标准 `/products/xxx` 链接（`product.url`，不拼集合路径）；左上角 `Save XX%` / `Sold Out` 角标；右下角**无投影正圆形 `+` 按钮**（卡片 hover 浮现白底圆 + 深色 `+`，移至按钮变 `#C78354` 实底圆 + `#F5F1EA` `+` 并保留 `180°` 旋转动效）；价格下方颜色色块支持悬停预览与点击锁定；多变体商品内嵌轻量 JSON 供 Quick Shop 抽屉零延迟渲染 |
| 新增 | `assets/zs-collection-grid.css` | 全选择器限定 `.zs-cg-` / `.zs-qs-` 作用域；已修复原主题全局 `select` 背景箭头图标在 `Sort by` 内平铺的 Bug（`background-image: none !important`）；所有圆角均绑定 CSS 变量 |
| 新增 | `assets/zs-collection-grid.js` | 负责 AJAX 筛选/排序/分页、价格双滑块同步、色块悬停预览与点击锁定（同步切主图、抑制悬停副图遮挡、更新价格/划线价、左上角折扣角标与 `variantId`）、**单例全局 Quick Shop 右侧抽屉**（多变体弹出抽屉选颜色/规格/库存/数量并继承触发容器圆角变量；单变体直接加购并对接原生 `window.handleAddToCart` 呼出购物车抽屉） |

### 2.3 集合页共用模块 Sections & CSS（9 个文件）
| 状态 | 文件路径 | 核心功能说明 |
|---|---|---|
| 新增 | `assets/zs-collection-pages.css` | 全选择器限定 `.zs-cp-` 作用域，涵盖 Banner、Heading、FAQs、Related Products、SEO Split、Explore Card、Cards Grid、Solutions Columns 响应式样式 |
| 新增 | `sections/zs-collection-promo-banner.liquid` | 左文右图无 CTA 集合横幅（含面包屑 + `BreadcrumbList` JSON-LD、唯一 `H1`、首屏 `fetchpriority="high"`、右侧图片悬停放大 `scale(1.035)`）；支持外边框开关（`show_border`）、**图文交界柔和渐变过渡（`enable_gradient_blend`）**、高度（`banner_min_height`）与圆角（`banner_radius` `0–32px`）自定义 |
| 新增 | `sections/zs-collection-heading.liquid` | 列表区独立 `H2` 小标题（备用/兼容模块） |
| 新增 | `sections/zs-collection-faqs.liquid` | 通用可折叠 FAQ 手风琴；支持 `open_first`（Sale/Bundle 为 `true`，Rooms/Categories 为 `false`）、可选互斥展开、独立 `hide_section` 开关、自动输出 `FAQPage` JSON-LD |
| 新增 | `sections/zs-collection-related-products.liquid` | `You May Also Like` 推荐区（PC 4 列 + 移动端横滑）；**已统一复用 `zs-collection-product-card`**（同步拥有圆形 `+` 按钮、色块切换与 Quick Shop 抽屉）；卡片与角标圆角可调 |
| 新增 | `sections/zs-material-seo-split.liquid` | 图文并排共用区块（55%/45%，支持左右图切换、移动端上图下文、富文本内链、独立 `hide_section` 开关、外框与图片圆角自定义）；支持 `layout_style`: **`split`（分离两栏）** 与 **`integrated`（无缝一体化同底色横幅 + 柔和渐变羽化边 `enable_gradient_blend`）** |
| 新增 | `sections/zs-material-explore-card.liquid` | `Explore More Storage Solutions` 横向互推卡片（整卡可点击、悬停图片微放大、CTA 变品牌色 `#C78354` + 箭头右移、圆角可调、移动端上图下文） |
| 新增 | `sections/zs-collection-cards-grid.liquid` | 同时服务 **`Shop by Room`（6 列 + 两侧装饰细线大写标题 + `heading_weight` 默认 `700` 加粗 + 移动端横滑）** 与 **`Explore Our Storage Solutions`（4 列 8 分类 + 移动端 2 列）**；支持 `current_collection_mode`（`no_link` 保留当前页不自链 / `hide` 自动排除当前页仅显示其余 7 项 / `link` 正常链接） |
| 新增 | `sections/zs-collection-solutions-columns.liquid` | 多栏图文解决方案区块（2/3/4 列，圆角 4:3 图悬停微放大、H3 标题、富文本内链、独立隐藏开关），用于 `Linen Closet` 3 栏场景 |

### 2.4 全站 11 个集合页 JSON 模板对照表（11 个文件）
| 模板文件 | 页面定位 | 核心区块顺序 | 关键预设说明 |
|---|---|---|---|
| `templates/collection.sale.json` | Sale 清仓集合页 | Banner → Grid → FAQs → You May Also Like | 卡片描边 Banner（`show_border: true`、`radius: 14`）、8 条 FAQ（默认展开首项）、开启色块与全部筛选组 |
| `templates/collection.bundle.json` | Bundle 组合集合页 | Banner → Grid → FAQs → You May Also Like | 卡片描边 Banner（`show_border: true`、`radius: 14`）、7 条 FAQ（默认展开首项）、开启色块与全部筛选组 |
| `templates/collection.materials-linen.json` | Materials — Linen Storage | Banner → Grid → SEO 01(左图) → SEO 02(右图) → FAQ → Explore Card | `excluded_filter_labels: "Material, Materials"`、仅互推 `Wooden Storage` |
| `templates/collection.materials-wooden.json` | Materials — Wooden Storage | Banner → Grid → SEO 01(左图) → SEO 02(右图) → FAQ → Explore Card | `excluded_filter_labels: "Material, Materials"`、仅互推 `Linen Storage` |
| `templates/collection.room-baby-nursery.json` | Rooms — Baby & Nursery | Banner → Grid → 03 Solutions(`integrated`) → 04 Shop by Room → FAQ | **对齐 SEO 3 张参考图**：Banner 无边框直角+渐变（`#F7F1E7`）、03 一体化同底色直角+柔和渐变（`#F8F3EC`）、04 标题加粗 `700`；7 条默认折叠 FAQ（Q4 选用备选问题，Q7 含 `10 business days` 与政策链接） |
| `templates/collection.room-linen-closet.json` | Rooms — Linen Closet | Banner → Grid → 3 栏 Solutions → Shop by Room → FAQ | Banner 无边框直角+渐变、3 栏图文完整落库、04 标题加粗 `700`、8 条默认折叠 FAQ（含 `15.0 × 4.5 × 12.6 in`、`66L / 19.7 × 15.7 × 13.0 in`） |
| `templates/collection.room-kitchen.json` | Rooms — Kitchen | Banner → Grid → Solutions(`integrated`) → Shop by Room → FAQ | 无边框直角+渐变 Banner、一体化 03、04 标题加粗 `700` |
| `templates/collection.room-bedroom.json` | Rooms — Bedroom | Banner → Grid → Solutions(`integrated`) → Shop by Room → FAQ | 同上 |
| `templates/collection.room-laundry-bathroom.json` | Rooms — Laundry & Bathroom | Banner → Grid → Solutions(`integrated`) → Shop by Room → FAQ | 同上 |
| `templates/collection.room-living-workspace.json` | Rooms — Living & Workspace | Banner → Grid → Solutions(`integrated`) → Shop by Room → FAQ | 同上 |
| `templates/collection.category.json` | Categories 8 大下级通用模板 | Banner(自动读取集合) → Grid → SEO Content → FAQ → Explore 8 Categories | `excluded_filter_labels: "Product Type"`、预置 8 个标准分类卡片并设 `current_collection_mode: "hide"`（自动排除当前分类仅展示其余 7 项） |

---

## 3. 品牌规范与共享文件红线

### 3.1 品牌视觉规范（来自 `ZENSTORAGE-搭建物料.pdf`）
- **配色**：主色 `#C78354`（Warm Sand）、深辅助 `#6E554C`（Cocoa Taupe）、浅辅助 `#F5F1EA`（Warm Linen）、中性黑 `#333333`（Graphite Black）。
- **字体**：标题 `Poppins`、正文 `Rubik`（主标题 500、区块/卡片标题 400、正文 275、导航小标签 300、折后价 500 `#C78354`、原价 300 `#6E554C`）。
- **按钮**：主胶囊按钮默认实底 `#C78354` + `#F5F1EA` 字，Hover 透明底 + `1px solid #C78354` 描边与文字。

### 3.2 严格 0 修改的共享文件（红线）
以下共享文件在 `fyh` 分支中 **均保持 0 修改**，后续开发或合并请继续严格遵守：
- `assets/theme.css`
- `layout/theme.liquid`
- `config/settings_schema.json`
- `config/settings_data.json`
- `templates/collection.json`
- `sections/main-collection-banner.liquid`
- `sections/main-collection-product-grid.liquid`
- `sections/header.liquid`
- `sections/footer.liquid`
- `snippets/product-item.liquid`、`snippets/collection-item.liquid`、`snippets/section-heading.liquid`

> **合并提示**：`fyh` 与 `cjt` / `main` 合并时，除 `sections/header-group.json` 与 `sections/footer-group.json` 外其余 28 个均为全新独立文件，基本零代码冲突。

---

## 4. 客户待确认/待配合依赖 & 上线前必做项

1. **蓝底门禁规则（最高优先级）**：  
   在线总表：<https://www.kdocs.cn/l/cc1z5QfzZi5U> → 工作表 `首月任务进度` → **`客户待配合事项`（G 列）**。仅**蓝底（`#B4C7E7`）**文档已确认可开发并需定期重新拉取同步；非蓝底（如 8 个产品页、SEO 审计表、关键词表）暂不开发/暂不覆盖。
2. **后台商品建档与筛选配置**（已另备简化版客户建议文档 `Documents/ZenStorage_商品建档建议_20261220_v1.md` 及 1:1 离线预览页 `.ai/tmp/zs-catalog-preview.html`）：
   - 建议客户将同款不同色/尺寸/装数合并至同一 Product 的 Variants 下（旧链接设 301）；
   - 统一填写 `Product Type`（9 类）和新建元字段 `custom.material`（5 项），`Color` 统一美式 `Gray`；
   - 在 Shopify **Search & Discovery App → Filters** 勾选开启 `Product Type`、`Price`、`Color`、`Material`、`Availability`。
3. **上线前集合绑定与链接还原**：
   - 在 Shopify 后台建好正式集合（`storage-clearance`、`storage-sets`、`nursery-storage`、`linen-closet`、`linen-storage`、`wooden-storage` 及 8 个 Categories 子集合），并绑定上述对应的 `collection.*.json` 模板；
   - 将 `sections/header-group.json` 中 `Sale`（当前 `/collections/all?view=sale`）与 `Bundle`（当前 `/collections/all?view=bundle`）还原为 `/collections/storage-clearance` 和 `/collections/storage-sets`；
   - **第二个月**开放 `Categories` 和 `Materials` 时，只需在主题编辑器把 `zs_header` 对应导航项的 `hide_item` 从 `true` 切回 `false`。
4. **待客户提供/确认素材**：
   - 各集合页正式 Banner 图、场景图（如 `Baby & Nursery` 03 板块底色可根据图片底色在编辑器 `section_bg` 直接调节）、6 张 `Shop by Room` 图、8 张 `Categories` 图、2 张 `Materials` 图；
   - `Sale` 实际折扣力度、活动时间、推荐品与 FAQ 最终口径；
   - `Bundle` 最终套装规则与推荐品；
   - `Materials` 文档中 `Size` 被改为 `Materials` 是否为误改；
   - `Kitchen` / `Bedroom` / `Laundry & Bathroom` / `Living & Workspace` 及 8 个 `Categories` 子集合正式 SEO 文案与 FAQ。

---

## 5. Shopify 开发避坑 SOP

1. **Liquid `image_tag:` 参数禁写管道符 `|`**：否则后续 `class:` 参数会被吞掉导致图片尺寸失控；必须先 `{%- assign ... -%}` 再传变量。
2. **Schema 校验红线**：
   - 非 `t:` 翻译键的 `label` 不得超过 **70 个字符**；
   - `text` 设置项 **严禁写 `"default": ""`**（空字符串会直接导致推送失败）；
   - `image_picker` / `url` / `collection` / `product_list` / `link_list` **严禁写 `"default"`**；
   - `richtext` 的 `"default"` 必须包裹 `<p>...</p>`。
3. **全局 `select` 背景箭头平铺避坑**：原主题 `assets/theme.css` 给全局 `select` 注入了 `background-image`，自定义下拉必须显式写 `background-image: none !important; background-repeat: no-repeat !important;`。
4. **Shopify 编辑器自动回写**：每次开工前先执行 `git pull origin fyh`；推送草稿主题始终用 `--nodelete --only` 精准推改动文件。
5. **CLI 环境注意**：本机全局 Node 目录无写权限，**勿执行 `npm install -g @shopify/cli`**；使用项目外层目录 `E:\A_Work\Outsourcing\ZENSTORAGE\.shopify-cli\node_modules\.bin\shopify.cmd`（末尾自动升级 `EPERM` 报错不影响上传结果）。

---

## 6. `fyh` 分支完整提交记录（自基线 `71ad661` 起）

```text
ceaf2f4 style(rooms): refine banner gradient blend, borderless 03 solutions block, bold Shop by Room title and customizable radii
18c157e feat(collections): add Baby & Nursery, Linen Closet, remaining Rooms and Category collection templates
a185b25 feat(collections): add shared room/category cards grid and solutions columns sections
3544307 feat(materials): add linen and wooden material collection templates and shared sections
ae9e398 fix(collection-grid): remove empty default from sidebar_title schema setting
cb68268 fix(collection): flatten filter sidebar, fix sort select bg arrows, add banner hover zoom and customizable corner radii
e568b5f feat(collection-grid): expand sidebar filters by default and show color swatch labels
131ee1f feat(collection-grid): update circular quick-add, add quick-shop drawer, enable swatches and unify related cards
cadc3b1 feat(header): move logo left, place search next to cart with suggestions, hide month-2 nav items
c8d26dc feat(collection-grid): add custom collection product grid for sale and bundle
2e6daa5 chore(header): temporarily link Sale and Bundle nav items to preview templates
e311d04 fix(header): refine logo sizing and add smart scroll hide-and-reveal behavior
2de412a fix(header): shorten sub_links schema label to satisfy Shopify 70-char limit
bdfca95 feat(header): redesign global header and mega menu referencing storageworks
b6b2fa0 feat(layout): implement optimized header navigation and footer
ddc0497 feat(bundle): add bundle collection template reusing sale modules
cd6cfe3 feat(sale): add sale collection template and shared collection modules
```
