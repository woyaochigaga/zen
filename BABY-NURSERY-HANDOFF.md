# Baby & Nursery 开发交接

本页按《ZenStorage_Baby_Nursery_集合页优化方案》实现，使用本地 Poppins 字体和品牌配色。仅同步到 `cjt-edit` 草稿主题 `170179920089`，未发布线上主题、未提交 Git。

## 本次代码范围

### 商品列表第二轮视觉调整

本轮仅修改 `assets/baby-nursery.css`、`sections/baby-nursery-product-grid.liquid`、`snippets/baby-nursery-product-card.liquid`、`snippets/baby-nursery-card-options.liquid`、`snippets/baby-nursery-filters.liquid`，另更新本交接文件。

列表和 Banner 内容最大宽度统一为 1320px；商品图使用原生 image_tag 和固定 4:3 裁切框；标题最多两行；提高促销标记层级；规格摘要去掉括号内详细尺寸。筛选按类型、颜色、其他属性、价格、库存排序，价格预设保留单选语义，外观改为方形，自定义价格默认折叠。未配置的颜色、类型与评论仍不伪造。

本轮浏览器连接不可用，尚未完成真实截图视觉验收，不能以模板检查通过替代视觉验收。共享 `product-item.liquid` 和 `quick-buy.liquid` 未修改或同步。

| 文件 | 职责 |
| --- | --- |
| `templates/collection.baby-nursery.json` | 页面顺序、文案、各模块配置 |
| `sections/baby-nursery-styles.liquid` | 页面专用字体、CSS、JS 加载 |
| `sections/baby-nursery-banner.liquid` | 左文右图 Banner，可配置图片和 Alt |
| `sections/baby-nursery-product-grid.liquid` | 商品数量、排序、四列商品与手机筛选抽屉 |
| `sections/baby-nursery-solutions.liquid` | 左文右图介绍，手机上下排列，独立图片 Alt |
| `sections/baby-nursery-rooms.liquid` | 六个空间入口，手机横向滑动 |
| `snippets/baby-nursery-product-card.liquid` | 主图、名称、最低价、真实促销和购物袋入口 |
| `snippets/baby-nursery-card-options.liquid` | 后台颜色色块、规格文字，忽略 Default Title |
| `snippets/baby-nursery-rating.liquid` | 真实评分数值、星级、评论数量 |
| `snippets/baby-nursery-filters.liquid` | 原生筛选数据、折叠组、价格段及自定义价格 |
| `snippets/baby-nursery-quick-shop.liquid` | 复用主题 quick-buy 的抽屉内容 |
| `assets/baby-nursery.css` | 只作用于 Baby 页，压缩模块间距、卡片和移动端样式 |
| `assets/baby-nursery-quick-shop.js` | 筛选后初始化、变体展示、数量校验、焦点恢复 |
| `assets/zen-baby-poppins-regular.otf` | 本地常规字体 |
| `assets/zen-baby-poppins-extralight.ttf` | 本地细字体 |
| `assets/zen-baby-poppins-light.ttf` | 本地轻字体 |
| `assets/zen-baby-poppins-medium.ttf` | 本地中等字重 |

共享 `layout/theme.liquid`、`sections/main-collection-product-grid.liquid`、`assets/theme.css` 和原有购物车/变体脚本未修改。工作区 `snippets/product-item.liquid`、`snippets/quick-buy.liquid` 原有差异仅为末尾换行，本轮未上传，不应纳入本页合并清单。

## 已实现与验证

- Banner HTML 标题与描述、左文右图；Banner 到商品列表约 20px，后续模块间距 32–48px。
- 桌面四列、平板三列、手机两列；商品图 4:3；图片右下角白色购物袋按钮。
- 最低价只出现一次 From，促销标记与对比价使用同一变体。真实评分、评论数量、颜色和规格按商品数据展示。
- 原生筛选维度按后台配置输出。价格段转换为 Shopify 原生 min/max 参数，不伪造分段数量；支持清除筛选，保留 `view=baby-nursery`。
- Quick Shop 复用主题规格和加购逻辑；同步图片、价格、库存、详情链接，图片缺失时回退主图，缺货按钮禁用，数量在加购按钮上方。
- 修复共享组件在单默认规格缺货时查找不存在选项的问题，兼容处理只在 Baby snippet 内。
- 筛选替换 DOM 后能重新打开抽屉；关闭时恢复触发器焦点，Tab 在抽屉内循环。
- Solutions 配置独立场景图和 Alt；Shop by Room 的六个名称已配置，链接只使用后台选中的实际集合，当前集合不生成自链接。
- FAQ 默认折叠、答案保留在 HTML；按方案补齐退款时限及政策链接。政策业务口径仍需负责人确认后再上线。

验证使用 Shopify 实际渲染 HTML 与 jsdom 运行主题脚本：卡片内容、数量序列化、非法数量、缺货、变体图片/价格/库存、关闭焦点、筛选参数与筛选后抽屉均通过。加购网络提交被测试替身拦截，未创建真实订单或修改购物车。

脚本语法、JSON、`git diff --check` 通过；Baby 专用文件 Theme Check 无问题。仓库仍有 899 项原有 Theme Check 错误，不代表全仓通过。浏览器连接超时，桌面/手机截图、真实浏览器视觉及购物车网络交互尚未验收。

HTTP 核对：筛选/排序 URL 的 Canonical 指向当前集合基础地址；普通第二页分页 Canonical 保留 `page=2`。Return Policy 和 Refund Policy 链接返回 200。

## 仍需后台配置

1. Banner 场景图、Solutions 场景图、六张空间场景图。代码没有伪造素材；编辑器显示缺图提示，前台不显示提示文字。
2. 六个空间对应的实际产品系列，以及 Baby 产品系列模板分配。不要把 Kitchen 或 All Products 的预览数据当作 Baby 商品数据。
3. Search & Discovery 中配置 Product Type、Color、Price、Availability。原生后台未开启的维度不会凭空出现在页面上。
4. 商品归属、Color/Pack Size 变体、真实库存、评论数据；同一商品的多个颜色应在 Shopify 后台合并成原生变体。
5. 产品系列 SEO 标题、描述和最终 `/collections/nursery-storage` 地址由后台设置；调整 URL 时处理旧地址重定向。本次未修改线上 SEO 配置或全站 robots。
6. 核实 FAQ 中 30 天退货、7 天问题反馈、10 个工作日退款及约 30 分钟组装的业务真实性。

## 预览与协作

草稿布局预览（当前使用 All Products 验证真实商品，不代表最终 Baby 商品清单）：

https://zenstorage.com/collections/all?view=baby-nursery&preview_theme_id=170179920089

编辑器：

https://admin.shopify.com/store/1f7f43-6e/themes/170179920089/editor?previewPath=%2Fcollections%2Fall%3Fview%3Dbaby-nursery

合并时只选本清单文件。不要推送 `config/settings_data.json`、共享 snippets 或整个主题；不要使用 `--live`。同事在编辑器修改本 JSON 后，应先拉取到临时目录对比、保留图片和集合配置再上传。

本轮新增了专用 Solutions 和空间导航 section；原先两个模块没有配置图片或集合，因此迁移没有丢失这些配置。上传前已拉取草稿 JSON 核对。

```sh
shopify theme push --store 1f7f43-6e.myshopify.com --theme 170179920089 --nodelete \
  --only 'assets/baby-nursery*' --only 'assets/zen-baby-poppins*' \
  --only 'sections/baby-nursery*' --only 'snippets/baby-nursery*' \
  --only templates/collection.baby-nursery.json
```
