# 《单词小屋》（Word House）2D 像素开发分支交接指南（`pixel-2d-dev`）

> ⚠️ **分支保护提醒**：
> - 当前 `pixel-2d-dev` 为 **未上线的 2D 正视像素风迭代分支**；
> - 给 10 岁孩子日常使用的线上稳定版 `v26` 位于 **`main` 分支**（对应 GitHub Pages `https://dmkx1709-ui.github.io/word-house/`）。
> - **开发验证未完全通过前，切勿直接合并或覆盖 `main` 分支！**

---

## 试玩 v3（2026-12-13）

- 本地普通入口为 http://127.0.0.1:8770/ ，满金币入口加 `?coins=full`。满金币存档使用独立键 `wordhouse.play.full.v1`，仅本机域名启用。
- 四间房共用门窗互动坐标。客厅、书房、阁楼另有独立建筑图层和固定家具，见 `assets/rooms/`、`css/rooms.css`、`js/kairo-room.js` 的 fixtures 和 findLanding。旧存档的摆放不批量重排。
- 原 46 件加 `js/home-items.js` 的 36 件和 `js/cozy-items.js` 的 32 件，共 114 件。商店支持七类、位置、购买状态及中英文组合搜索。先加载 data.js，再加载两份增量清单，最后加载 app.js。缓存为 `wordhouse-kairo-v16`。
- 小圆桌、电视柜、床头柜、五斗柜、抽屉柜各支持一件摆件，搬动或收回底座时连同上面的物品一起处理。电视可吸附到电视矮柜。跨房搬运需要使用全屋 placed，避免只查目标房间漏掉原有摆件。
- 回归运行 `node --test tests/room.test.cjs`。用独立存档实测三个扩建操作，再把带电视的矮柜由阁楼搬到客厅壁炉前，检查自动避让及刷新后位置。

## 试玩 v2 历史记录（2026-12-12）

- 当前预览端口为 8770，旧端口 8769 保持原状。浏览器按域名和端口区分存档，localhost 与 127.0.0.1 不共用数据。
- 运行 `node --test tests/room.test.cjs` 可检查 46 件家具素材、离线清单、摆放边界和小圆桌吸附。游戏本身仍为静态网页。
- 人工回归时先买画框，点窗户中心，确认画框避开窗户。选择软垫，摆放后立刻点它，猫应走过去趴下。移走软垫后猫应站回地板。点击绿植观察靠近和闻嗅，点猫观察拨球。学习中答错听力，确认补答仍为听力，结算核对首次正确率与错词。
- 新样式分别位于 `css/room-edit.css`、`css/furniture.css`、`css/pet-motion.css` 和 `css/learn-fixes.css`。离线缓存为 `wordhouse-kairo-v12`。升级前已打开的页面可能需刷新才能载入新图片。
- 存档键及版本保持不变。旧摆放不批量重排，重新摆放时使用新边界。小圆桌可以吸附一件桌面物品，摆件记录可选字段 `support`，收回圆桌时一并回仓。任务中家具淡出并让出点击区域。

## 1. 本地运行与调试
无需构建工具，直接启静态 HTTP 服务即可预览（支持 PWA 与 Service Worker）：
```bash
python3 -m http.server 8770 --bind 127.0.0.1
# 浏览器打开 http://127.0.0.1:8770/
```

---

## 2. 项目目录与核心模块职责
```text
├── index.html          # 单页多视图结构：砖木顶栏、2D 木屋舞台、底部木架商店、宠物/花园/地图/学习/单词本/设置及抽屉弹窗
├── css/style.css       # 全局开罗砖木+羊皮纸像素风样式、1344/684 大舞台适配、正视热区坐标、物种动画 keyframes
├── sw.js               # 离线缓存（当前 wordhouse-kairo-v12）；HTML/CSS/JS 采用 Network-First，静态图片采用 Cache-First
├── js/
│   ├── data.js         # 词库与初始 46 件家具清单（含 placement/scaleGroup/gridSize/sprite/desc）
│   ├── nce-data.js     # 《新概念英语》第一册分课词表与章节配置
│   ├── world.js        # 宠物基础资料/照顾任务/亲密度冷却、花园种植、章节地图进度逻辑与 normalizeWorld()
│   ├── painting.js     # 小画架离屏画板规范化与持久化
│   ├── kairo-room.js   # 【核心】2D 正视自由摆放引擎、SPRITE_RATIOS 比例尺、画架同步、猫/狗/兔自然动物状态机
│   └── app.js          # 状态机主控、normalizeState() 旧存档兼容、学习引擎、全站渲染与交互绑定
└── assets/
    ├── room-2d-empty.jpg       # 1344×684 2D 正面平视空房间像素底图（含左窗与 MY ROOM 右门）
    └── sprites/                # 透明 PNG 像素精灵（见第 3 节）
```

---

## 3. 现阶段视觉与交互实现细节（供接手 AI 参考）

### 3.1 2D 正视大房间与热区（`css/style.css` & `js/kairo-room.js`）
- 舞台 `.room` 锁定 `aspect-ratio: 1344 / 684`，内部分布均使用百分比归一化坐标 `(fx, fy)`：
  - `findLanding()` 按精灵尺寸、墙面及地板范围、门窗、开关、时钟、固定书桌和其他家具计算最近可用落点。地毯允许铺在家具下方。
- 家具全部支持**无网格丝滑自由拖动与点击摆放**；固定学习书桌 `DESK_POS = { fx: 0.21, fy: 0.78 }` 位于左窗下。
- `#doorSign` 在房间名为默认名（`MY ROOM` / `我的小屋` / `单词小屋`）时默认隐藏，直接展示底图原生木牌；仅在设置里自定义改名时覆盖显示。

### 3.2 宠物自然行动引擎（`js/kairo-room.js` & `js/app.js`）
- **多姿态像素 PNG**：
  - 猫：`cat_walk.png`（纯走路无毛线球）、`cat_sit.png`、`cat_yarn.png`（仅 `play`）、`cat_sleep.png`
  - 狗：`dog_walk.png`、`dog_sit.png`、`dog_sleep.png`
  - 兔：`rabbit_hop.png`、`rabbit_sit.png`、`rabbit_sleep.png`
- **方向控制**：`PET_BASE_FACING` 记录每张 PNG 的天然朝向（`1` 右 / `-1` 左），通过外层 `.pet-sprite-flip.flip-x` 处理镜像，避免与内层 `.kairo-pet-sprite` 的步态/跳跃/呼吸 keyframes `transform` 冲突。
- 猫狗使用 Canvas 分层绘制步态，步幅由移动距离计算，兔子按跳跃周期前进。点击家具调用 `visit`，移动或收回目标时调用 `releaseFurniture`。猫咪拨球使用独立绘制的毛线球，旧静态图仍供宠物页使用。

### 3.3 家具素材

全部 46 件家具都有独立 PNG。新增素材使用 `spriteRatio` 和可选 `spriteScale` 控制比例。地毯为 3:1 的透视梯形，软垫、圆桌、爬架已调整。风扇和杯子有额外图层。

## 4. 必须遵守的开发与发版红线
1. **存档向后兼容（红线）**：`localStorage` key 为 `wordhouse.save.v1`。任何修改都必须经 `normalizeState()` 保留孩子已有的金币（`bricks`）、`owned` 家具、学习进度 `progress`、错题记录、画作 `easelPainting` 与宠物状态。
2. **禁止丢失旧家具**：从 `v < 5` 旧版升级时，逻辑会清空旧摆放坐标 `placed` 并把全部已购家具完好保留在仓库，切勿误删 `owned`。
3. **离线缓存更新**：每次修改 HTML/CSS/JS/PNG 后，务必递增 `sw.js` 的 `CACHE` 名称并核对 `FILES` 清单完整。
4. **未来合入 `main` 上线时**：必须同步更新 3 处版本号（`sw.js` 的 `CACHE`、`index.html` 顶栏 `.version-tag`、`index.html` 设置页底部版本文字），并注意线上之前最高用过 `wordhouse-v28`（正式发版请从 `wordhouse-v29` 及以上递增）。

---

## 5. 已知待完善事项与长期路线图
1. 用 iPad 实机检查横竖屏切换、触控拖放、语音与离线升级，继续验证家具密集时的宠物行走路线。
2. 继续检查旧存档原有摆放与新背景的重叠情况。
3. 后续可扩展同一桌面上多个摆件共存。
4. **宠物系统长期路线图**（见 `world.js` 预留）：
   - 支持已领养后更换宠物种类；
   - 宠物成长体系（幼年 → 成长 → 成年）；
   - 多宠物同屏（将 `world.pet` 平滑迁移为 `world.pets` 列表并兼容旧存档）；
   - 同种成年宠物繁殖可爱宠物宝宝。
