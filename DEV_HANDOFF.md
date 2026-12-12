# 《单词小屋》（Word House）2D 像素开发分支交接指南（`pixel-2d-dev`）

> ⚠️ **分支保护提醒**：
> - 当前 `pixel-2d-dev` 为 **未上线的 2D 正视像素风迭代分支**；
> - 给 10 岁孩子日常使用的线上稳定版 `v26` 位于 **`main` 分支**（对应 GitHub Pages `https://dmkx1709-ui.github.io/word-house/`）。
> - **开发验证未完全通过前，切勿直接合并或覆盖 `main` 分支！**

---

## 1. 本地运行与调试
无需构建工具，直接启静态 HTTP 服务即可预览（支持 PWA 与 Service Worker）：
```bash
python3 -m http.server 8769 --bind 127.0.0.1
# 浏览器打开 http://127.0.0.1:8769/
```

---

## 2. 项目目录与核心模块职责
```text
├── index.html          # 单页多视图结构：砖木顶栏、2D 木屋舞台、底部木架商店、宠物/花园/地图/学习/单词本/设置及抽屉弹窗
├── css/style.css       # 全局开罗砖木+羊皮纸像素风样式、1344/684 大舞台适配、正视热区坐标、物种动画 keyframes
├── sw.js               # 离线缓存（当前 wordhouse-kairo-v9）；HTML/CSS/JS 采用 Network-First，静态图片采用 Cache-First
├── js/
│   ├── data.js         # 词库与 46 件家具清单（含 placement/scaleGroup/gridSize/sprite/desc）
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
  - `wall` 墙面挂饰边界：`fx ∈ [0.08, 0.92]`，`fy ∈ [0.14, 0.54]`；
  - `floor` / `surface` 地面家具边界：`fx ∈ [0.08, 0.92]`，`fy ∈ [0.64, 0.94]`（地毯 `isRug` 略收窄），按 `fy` 排序 `zIndex`。
- 家具全部支持**无网格丝滑自由拖动与点击摆放**；固定学习书桌 `DESK_POS = { fx: 0.21, fy: 0.78 }` 位于左窗下。
- `#doorSign` 在房间名为默认名（`MY ROOM` / `我的小屋` / `单词小屋`）时默认隐藏，直接展示底图原生木牌；仅在设置里自定义改名时覆盖显示。

### 3.2 宠物自然行动引擎（`js/kairo-room.js` & `js/app.js`）
- **多姿态像素 PNG**：
  - 猫：`cat_walk.png`（纯走路无毛线球）、`cat_sit.png`、`cat_yarn.png`（仅 `play`）、`cat_sleep.png`
  - 狗：`dog_walk.png`、`dog_sit.png`、`dog_sleep.png`
  - 兔：`rabbit_hop.png`、`rabbit_sit.png`、`rabbit_sleep.png`
- **方向控制**：`PET_BASE_FACING` 记录每张 PNG 的天然朝向（`1` 右 / `-1` 左），通过外层 `.pet-sprite-flip.flip-x` 处理镜像，避免与内层 `.kairo-pet-sprite` 的步态/跳跃/呼吸 keyframes `transform` 冲突。
- **物理步速与习性**：按实际像素距离和物种速度（猫 `60` / 狗 `86` / 兔 `72` px/s）动态计算 `transition` 时长，到点由 `arriveTimer` 立即切停步态；优先前往房间内已摆家具或门窗晒太阳/看鱼/看画/守门/嗅绿植，并自动绕开左下固定书桌（`cx < 0.29 && cy < 0.82`）；头顶气泡在到达或互动时短暂显示后淡出。

### 3.3 已有像素素材盘点
- **已重绘为 2D 正面平视**：`study_desk.png`、`bed.png`、`bookshelf.png`、`piano.png`、`wardrobe.png`、`easel.png`、`rug.png`、`wall_picture.png`、`sofa.png`、`fish_tank.png`、`coffee_table.png`、`tent.png`。
- **其余地面小件与花园**：`plant.png`、`pouf_cushion.png`、`cat_scratcher.png`、`gramophone.png`；花园 4 张（`garden_seedling.png`、`garden_flower.png`、`garden_strawberry.png`、`garden_carrot.png`）。
- **尚未补绘像素图**：`js/data.js` 中其余 **30 件家具** 目前仍使用木纹牌 Emoji 兜底（`.kairo-fallback-badge`）。

---

## 4. 必须遵守的开发与发版红线
1. **存档向后兼容（红线）**：`localStorage` key 为 `wordhouse.save.v1`。任何修改都必须经 `normalizeState()` 保留孩子已有的金币（`bricks`）、`owned` 家具、学习进度 `progress`、错题记录、画作 `easelPainting` 与宠物状态。
2. **禁止丢失旧家具**：从 `v < 5` 旧版升级时，逻辑会清空旧摆放坐标 `placed` 并把全部已购家具完好保留在仓库，切勿误删 `owned`。
3. **离线缓存更新**：每次修改 HTML/CSS/JS/PNG 后，务必递增 `sw.js` 的 `CACHE` 名称并核对 `FILES` 清单完整。
4. **未来合入 `main` 上线时**：必须同步更新 3 处版本号（`sw.js` 的 `CACHE`、`index.html` 顶栏 `.version-tag`、`index.html` 设置页底部版本文字），并注意线上之前最高用过 `wordhouse-v28`（正式发版请从 `wordhouse-v29` 及以上递增）。

---

## 5. 已知待完善事项与长期路线图
1. **补齐剩余 30 件家具的 2D 正视像素图**（如星星/月亮挂饰、云朵灯、小台灯、小椅子、小风扇、玩偶熊、滑板、望远镜等，目前仅是兜底图标），并可顺手为 `cat_scratcher.png` 重绘 2D 正视底座。
2. **扩建房间差异化视觉**：目前「卧室 / 客厅 / 书房 / 阁楼」共用同一套 `room-2d-empty.jpg` 底图，后续可按房间切换墙纸或专属房间背景。
3. **桌面摆件吸附体验**：目前 `surface` 层家具采用自由坐标落点，可增加拖动靠近书桌/圆桌顶面时的轻度桌面插槽吸附提示（保持自由度前提下防悬空）。
4. **宠物系统长期路线图**（见 `world.js` 预留）：
   - 支持已领养后更换宠物种类；
   - 宠物成长体系（幼年 → 成长 → 成年）；
   - 多宠物同屏（将 `world.pet` 平滑迁移为 `world.pets` 列表并兼容旧存档）；
   - 同种成年宠物繁殖可爱宠物宝宝。
