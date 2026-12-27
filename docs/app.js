(function () {
  "use strict";

  const INLINED = window.INLINED_ASSETS || null;
  const assetUrl = (rel) => (INLINED && INLINED[rel] ? INLINED[rel] : rel);

  // =========================================================================
  // 0. SHARED HiDPI CANVAS & GEOMETRY UTILITIES
  // =========================================================================
  function setupHiDPICanvas(cv, logicalW, logicalH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(logicalW * dpr);
    const ph = Math.round(logicalH * dpr);
    if (cv.width !== pw || cv.height !== ph) {
      cv.width = pw;
      cv.height = ph;
    }
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, W: logicalW, H: logicalH, dpr };
  }

  function rrect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function observeVisibility(el, onChange) {
    if (typeof IntersectionObserver === "undefined") {
      onChange(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => onChange(entries.some((e) => e.isIntersecting)),
      { rootMargin: "140px" }
    );
    io.observe(el);
  }

  function pickAdaptiveScale(rho) {
    const ladder = [0.10, 0.15, 0.20, 0.25, 0.35, 0.50];
    for (const g of ladder) {
      if (1 - Math.exp(-rho * g * g) >= 0.90) return g;
    }
    return 0.50;
  }

  // =========================================================================
  // 1. BILINGUAL STRINGS (EN / 中文 — CALM ACADEMIC TONE)
  // =========================================================================
  const I18N = {
    en: {
      brandTitle: "3D Mechanism Studio",
      nav0: "360° Pipeline",
      nav1: "① Zero-Overwrite",
      nav2: "② Occluded 3D",
      nav3: "③ Density Slider",
      nav4: "Real Comparisons",
      btnWeights: "Weights",
      s0Title: "Input → Pipeline → Open-Vocabulary 3D Semantic Map",
      s0Sub: "Explore real urban scenes across 24 pre-rendered viewpoints (12 azimuths × 2 elevations) · Or load your own local 3D point cloud offline",
      scQd: "Qingdao Area 4",
      scLh: "Longhua Area 23",
      scWh: "Wuhu Area 38",
      mRgb: "Input RGB",
      mOurs: "DA-OVMap (Ours)",
      mGt: "Ground Truth",
      btnSpin: "Auto-Spin",
      btnResetCam: "Reset",
      btnLocal3d: "📂 Open Local 3D",
      btnBackViews: "← Back to 360° Views",
      dragHint: "Drag left/right: Orbit 360° · Keys ←/→/↑/↓ · Pre-rendered 2D paper figures",
      dragHintLocal: "Left-drag: Orbit 360° · Scroll: Zoom · Right-drag: Pan · Strictly offline in browser",
      btnPlayPipe: "▶ Play Algorithm 1",
      btnStopPipe: "⏸ Pause Playback",
      st0: "Input: Unlabeled 3D Cloud",
      st1: "① Adaptive Scan & ZHO",
      st3: "② 3D Student (Pre-Fix)",
      st4: "③ Distance-Completed Map",
      st2: "④ Change Map vs. 3D (Δ)",
      queryLbl: "Semantic Class Spotlight:",
      qAll: "All Classes",
      spotlightNote: "Visual class-color filter on rendered predictions (not live browser text inference)",
      ev0Title: "Paper Evidence · Algorithm 1 & Table S5(b): Measured Free-Text 3D Retrieval AUROC (Eq. 15)",

      s1Title: "Preserve Correspondences: Zero-Overwrite Hole Filling",
      s1Sub: "Compare how point expansion overwrites original 3D correspondences while zero-overwrite filling populates empty pixels only",
      m1LeftTitle: "Animated 3D ↔ 2D Projection & Back-Projection",
      btnPause: "⏸ Pause",
      btnPlay: "▶ Play",
      btnReplay: "↻ Replay",
      rmRaw: "Raw (Holes)",
      rmExp: "Point Expansion",
      rmZho: "Zero-Overwrite (Ours)",
      rp1: "1. Project",
      rp2: "2. Fill",
      rp3: "3. Lift",
      m1RightTitle: "Real Helsinki Building (Fig. 1) · Drag Split & Move ROI",
      btnResetRoi: "↺ Fig.1 Roof",
      ev1Title: "View Equations (3)–(5) & Paper Evidence · Table 3 (Validation Hole-Filling Ablation)",

      s2Title: "Complete Unobserved Regions: Dual-Teacher 3D & Distance-Adaptive Fusion",
      s2Sub: "Inspect the Fig. 5 Qingdao uncovered facade ROI (70.47% → 90.40% local accuracy), 4-state change filter, dual-teacher ablation, and distance decay",
      osCurtain: "① 3D-Only ⇄ Completed",
      osDelta: "② Change Map (Δ)",
      osRgb: "③ Input RGB",
      osGt: "Ground Truth",
      dfAll: "All States",
      dfW2c: "Wrong→Correct (3,716)",
      dfC2w: "Correct→Wrong (245)",
      dfC2c: "Correct→Correct (12,028)",
      dfW2w: "Wrong→Wrong (1,427)",
      btnPlayOcc: "▶ Animate Sweep",
      m2RightTitle: "LiDAR Occlusion Cross-Section · Distance-Decay Simulator (Eq. 14)",
      btnNearWall: "Near Rim (d=1.8m)",
      btnMidGap: "Mid Shadow (d=12m)",
      btnDeepGap: "Deep Canyon (d=31.6m)",
      teacherTitle: "Why Can the 3D Student Predict Unseen Surfaces? · Dual-Teacher Distillation (Table 5)",
      teacherTag: "5 Unlabeled Source Blocks · 3D-Only Transfer",
      tcRegCls: "Region Class Scores",
      tcDenseCls: "Dense Class Scores",
      tcRegVis: "Region Visual Features",
      tcDual: "Dual-Teacher (Ours)",
      ev2Title: "View Equations (6)–(14) & Paper Evidence · Tables 5 & 6 (Occlusion Stress Tests & Applicability Boundary)",

      s3Title: "Adapt to Point Density: Scale Selection & Controlled Projection Experiment",
      s3Sub: "Author-original procedural 3D urban block (84,000 pts) subsampled across 6–598 pts/m² — isolate scale selection or inspect full DA-OVMap",
      mitSyntheticTag: "MIT Procedural 3D · Zero External Data",
      btnSweep: "▶ Auto-Sweep 50×+ Density",
      btnStopSweep: "⏸ Stop Sweep",
      dpSparse: "Sparse (6)",
      ctrlLbl: "Comparison Control:",
      ctrlFull: "Full DA-OVMap (Adaptive + ZHO vs. Raw Fixed)",
      ctrlIsoRaw: "Isolate Scale Only (All ZHO Off)",
      ctrlIsoZho: "Isolate Scale Only (All ZHO On)",
      d3dTitle: "Simulated 3D Input",
      dFixFine: "Fixed 0.10 m (Fine)",
      dFixCoarse: "Fixed 0.50 m (Coarse)",
      dOurs: "DA-OVMap Adaptive",
      t7Title: "Measured End-to-End Runtime · Paper Table 7 (RTX 4090 D, 3-run mean: 204-view 0.10 m → 68-view Adaptive)",
      t7Sub: "Measured Benchmark (Separate from Live Simulation Above)",
      ev3Title: "View Equations (1)–(2) & Paper Evidence · Tables 4, 7 & S4 (Scale Regret & Runtime)",

      s4Title: "Real-World Comparisons: Where DA-OVMap Improves Predictions",
      s4Sub: "Drag the comparison curtain & inspect annotated regions to connect qualitative improvements with underlying mechanisms (Fig. 3 & Table 2)",
      lblCompare: "Compare Left vs Right:",
      sceneMiouHdr: "Scene Overall Common-5 mIoU",
      cBld: "Building",
      cVeg: "Vegetation",
      cGnd: "Ground",
      cWat: "Water",
      cVeh: "Vehicle",
      ev4Title: "Quantitative Evidence · Full Paper Reference Index (Tables 2–7, S1–S5, Eqs. 1–15 & Code Modules)",
      complianceNote:
        "<span><strong>Data License Compliance:</strong> Pre-rendered 2D qualitative figures are provided strictly as paper illustrations (zero UrbanBIS, SensatUrban, HRHD-HK, or SUM-Parts 3D point clouds redistributed). Stage 3 uses author-original MIT procedural 3D geometry.</span><span>Obtain raw datasets from their official repositories (UrbanBIS · SensatUrban · HRHD-HK · SUM-Parts).</span>",
      footText: "DA-OVMap · Density-adaptive projection for open-vocabulary 3D mapping (Neurocomputing Interactive Studio)",
    },
    zh: {
      brandTitle: "3D 机制交互演练台",
      nav0: "360° 全流程",
      nav1: "① 零覆写动画",
      nav2: "② 遮挡点补齐",
      nav3: "③ 密度动态滑条",
      nav4: "真实场景对比",
      btnWeights: "预训练权重",
      s0Title: "输入 3D 点云 → 算法流程推演 → 开放词汇语义建图输出",
      s0Sub: "左右拖拽 360° 环视真实城市场景的 24 个预渲染视角（12 方位角 × 2 仰角）· 或纯本地离线加载您自己的 3D 点云文件",
      scQd: "青岛 Area 4（高层）",
      scLh: "龙华 Area 23（低层）",
      scWh: "芜湖 Area 38（树冠）",
      mRgb: "输入原始点云",
      mOurs: "DA-OVMap (本文)",
      mGt: "真实标注 GT",
      btnSpin: "自动环视",
      btnResetCam: "复位",
      btnLocal3d: "📂 打开本地 3D",
      btnBackViews: "← 返回 360° 环视",
      dragHint: "左右拖拽：360° 旋转 · 方向键 ←/→/↑/↓ · 纯 2D 论文定性插图",
      dragHintLocal: "左键拖拽：360° 旋转 · 滚轮：缩放 · 右键拖拽：平移 · 纯浏览器本地解析绝不上传",
      btnPlayPipe: "▶ 播放算法 1 流程",
      btnStopPipe: "⏸ 暂停播放",
      st0: "输入：无标注 3D 点云",
      st1: "① 自适应扫描与零覆写",
      st3: "② 纯 3D 学生预测（补齐前）",
      st4: "③ 距离补齐语义地图",
      st2: "④ 相对纯 3D 的变化图 (Δ)",
      queryLbl: "语义类别聚焦：",
      qAll: "全部类别",
      spotlightNote: "基于渲染图语义配色的视觉高亮筛选（非浏览器端实时文本编码推理）",
      ev0Title: "论文实测证据 · Algorithm 1 与 Table S5(b)：自由文本三维检索实测 AUROC（Eq. 15）",

      s1Title: "机制一 · 保留三维对应关系：零覆写空洞填补",
      s1Sub: "对比传统点扩张为何会覆写原有三维对应点，而零覆写填补仅填充空像素、保护已有对应",
      m1LeftTitle: "动态光路演示：3D 投影 → 空洞填补 → 语义反投影",
      btnPause: "⏸ 暂停",
      btnPlay: "▶ 播放",
      btnReplay: "↻ 重播",
      rmRaw: "原始投影（孔洞）",
      rmExp: "传统点扩张",
      rmZho: "零覆写填补（本文）",
      rp1: "1. 投影",
      rp2: "2. 填补",
      rp3: "3. 反投",
      m1RightTitle: "真实赫尔辛基建筑（Fig. 1）· 拖动分屏与移动放大镜",
      btnResetRoi: "↺ 复位论文区域",
      ev1Title: "展开公式 (3)–(5) 与论文实测 · Table 3（验证集空洞填补消融实验）",

      s2Title: "机制二 · 补齐无二维观测区域：双教师 3D 蒸馏与距离衰减融合",
      s2Sub: "检视 Fig. 5 青岛无 2D 观测立面局部框选区（局部准确率 70.47% → 90.40%）、4 状态变化过滤、双教师消融与距离衰减曲线",
      osCurtain: "① 纯 3D ⇄ 补齐对比",
      osDelta: "② 变化分布图 (Δ)",
      osRgb: "③ 输入 RGB",
      osGt: "真实标注 GT",
      dfAll: "全部状态",
      dfW2c: "错→对 (3,716)",
      dfC2w: "对→错 (245)",
      dfC2c: "对→对 (12,028)",
      dfW2w: "错→错 (1,427)",
      btnPlayOcc: "▶ 动态演示扫过",
      m2RightTitle: "LiDAR 遮挡峡谷剖面 · 距离衰减交互模拟器（Eq. 14）",
      btnNearWall: "紧邻边缘 (d=1.8m)",
      btnMidGap: "遮挡中段 (d=12m)",
      btnDeepGap: "深峡谷内部 (d=31.6m)",
      teacherTitle: "无 2D 观测时 3D 学生为何能独立预测？· 双教师蒸馏消融（Table 5）",
      teacherTag: "5 个无标注源域街区 · 纯 3D 跨城迁移",
      tcRegCls: "区域类别分数",
      tcDenseCls: "稠密类别分数",
      tcRegVis: "区域视觉特征",
      tcDual: "双教师联合（本文）",
      ev2Title: "展开公式 (6)–(14) 与论文实测 · Tables 5 & 6（遮挡压力测试与适用边界条件）",

      s3Title: "机制三 · 点密度自适应：尺度选择与控制变量投影实验",
      s3Sub: "作者原创 84,000 点程序化 3D 街区跨 6–598 pts/m² 动态抽稀 — 支持独立隔离尺度选择或查看完整 DA-OVMap",
      mitSyntheticTag: "MIT 原创程序化 3D · 零第三方数据",
      btnSweep: "▶ 自动演示 50×+ 密度渐变",
      btnStopSweep: "⏸ 停止渐变",
      dpSparse: "稀疏 (6)",
      ctrlLbl: "对比控制变量：",
      ctrlFull: "完整 DA-OVMap（自适应+零覆写 vs 固定原始）",
      ctrlIsoRaw: "仅隔离尺度选择（三者均关零覆写）",
      ctrlIsoZho: "仅隔离尺度选择（三者均开零覆写）",
      d3dTitle: "模拟 3D 输入点云",
      dFixFine: "固定细网格 0.10 m",
      dFixCoarse: "固定粗网格 0.50 m",
      dOurs: "DA-OVMap 自适应",
      t7Title: "真实模型端到端耗时 · 论文 Table 7（RTX 4090 D 三次均值：204 视角 0.10 m → 68 视角自适应）",
      t7Sub: "论文实测基准（与上方实时模拟严格区分）",
      ev3Title: "展开公式 (1)–(2) 与论文实测 · Tables 4, 7 & S4（跨密度尺度后悔度与运行效率）",

      s4Title: "真实城市场景对比：DA-OVMap 的预测改善位置与机制归因",
      s4Sub: "左右拖动卷帘并点击标注区域，将真实场景定性变化与对应核心机制关联（Fig. 3 与 Table 2）",
      lblCompare: "卷帘左右对比：",
      sceneMiouHdr: "整街区 Common-5 总体 mIoU",
      cBld: "建筑",
      cVeg: "植被",
      cGnd: "地面",
      cWat: "水体",
      cVeh: "车辆",
      ev4Title: "定量实证总索引 · 论文全表与公式映射（Tables 2–7、S1–S5、Eqs. 1–15 与代码模块）",
      complianceNote:
        "<span><strong>数据许可合规声明：</strong>所有 2D 多视角与定性对比图仅作为随论文附带的学术实验插图，不分发任何 UrbanBIS、SensatUrban、HRHD-HK 或 SUM-Parts 原始/抽稀三维点云数据；机制三 3D 场景采用作者原创 MIT 许可程序化几何。</span><span>原始基准数据集请从各官方仓库获取（UrbanBIS · SensatUrban · HRHD-HK · SUM-Parts）。</span>",
      footText: "DA-OVMap · 面向开放词汇三维语义建图的密度自适应投影框架（Neurocomputing 3D 机制交互演练台）",
    },
  };

  let lang = "en";
  const t = (k) => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;

  function applyI18n() {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.getAttribute("data-i18n");
      if (I18N[lang][k] !== undefined) el.innerHTML = I18N[lang][k];
    });
    document.getElementById("btnEn").classList.toggle("active", lang === "en");
    document.getElementById("btnZh").classList.toggle("active", lang === "zh");
  }

  // =========================================================================
  // 2. STAGE 0: 360° REAL-SCENE TURNTABLE + ALGORITHM 1 FLOW + LOCAL 3D
  // =========================================================================
  const HERO_SCORES = {
    qingdao_area4: { ours: "67.5%", seg: "26.1%", mos: "23.5%", views: 64 },
    longhua_area23: { ours: "57.8%", seg: "31.3%", mos: "18.8%", views: 61 },
    wuhu_area38: { ours: "52.4%", seg: "29.0%", mos: "19.5%", views: 68 },
  };

  const MODE_TO_SUFFIX = {
    0: "rgb",
    1: "rgb",
    2: "delta",
    3: "A",
    4: "W",
    5: "gt",
    6: "M",
    7: "S",
  };

  const PAPER_CHROMA = [
    [237, 149, 86],  // 0 Building
    [41, 166, 121],  // 1 Vegetation
    [155, 176, 196], // 2 Ground
    [54, 137, 219],  // 3 Water
    [158, 87, 184],  // 4 Vehicle
  ];

  const HERO_CAPTIONS = {
    0: {
      en: "<strong>Input:</strong> Raw unlabeled 3D urban point cloud (XYZ + RGB only — no aligned aerial photos or target-city labels).",
      zh: "<strong>输入：</strong>原始无标注三维城市点云（仅含 XYZ 坐标与 RGB 颜色，无需配准航片或目标城市标注）。",
    },
    1: {
      en: "<strong>Step ① Adaptive Projection &amp; Zero-Overwrite Filling:</strong> Estimates scene density ρ̂, selects pixel scale g*, and renders up to 68 orthographic views (active views shown on beam).",
      zh: "<strong>步骤 ① 密度自适应投影与零覆写填补：</strong>估算场景密度 ρ̂ 并锁定尺度 g*，渲染最多 68 个正交视角（光束显示当前街区有效视角数）。",
    },
    3: {
      en: "<strong>Step ② Pure 3D Student (Pre-Completion):</strong> Offline dual-teacher distilled PTv3 predicts every 3D voxel independently; observe residual errors in shadowed recesses prior to distance-adaptive fusion.",
      zh: "<strong>步骤 ② 纯 3D 学生预测（补齐前）：</strong>离线双教师蒸馏的 PTv3 独立推理全部三维体素，可见阴影遮挡区在距离融合前的局部误判。",
    },
    4: {
      en: "<strong>Step ③ Distance-Completed 3D Map (DA-OVMap):</strong> Calibrated 2D–3D fusion on visible voxels plus distance-decaying completion on unobserved regions — orbit 360° or toggle elevations.",
      zh: "<strong>步骤 ③ 距离补齐三维语义地图（DA-OVMap）：</strong>可见体素执行温度校准 2D–3D 融合，无 2D 观测体素按距离衰减补齐 — 可 360° 拖拽或切换仰角。",
    },
    2: {
      en: "<strong>Step ④ Prediction Change Map vs. 3D-Only (Δ):</strong> Compares completed DA-OVMap against the 3D-only branch: green/teal highlights corrected voxels, while crimson marks newly introduced errors.",
      zh: "<strong>步骤 ④ 相对纯 3D 预测的变化图 (Δ)：</strong>对比补齐前后结果：青绿色标记被纠正的误判体素，深红色标记引入的新增误差体素。",
    },
    5: {
      en: "<strong>Ground Truth Reference:</strong> Benchmark manual semantic labels aligned to the exact same 360° viewpoint.",
      zh: "<strong>真实标注参考（Ground Truth）：</strong>该真实街区的人工真值语义标签，与当前 360° 视角严格对齐。",
    },
    6: {
      en: "<strong>Mosaic3D (3D Baseline):</strong> Cross-city domain shift misclassifies paved roads and courtyards as Building (orange).",
      zh: "<strong>Mosaic3D（3D 基线）：</strong>受跨城域偏移影响，将大片道路与广场误标为建筑（橙色）。",
    },
    7: {
      en: "<strong>SegEarth-OV (2D Baseline):</strong> Fixed fine-grid projection fragments shaded facades, causing misclassifications into Water (blue) or Ground.",
      zh: "<strong>SegEarth-OV（2D 基线）：</strong>固定细网格投影在阴影立面碎裂，导致高层墙体大面积误判为水体（蓝色）或地面。",
    },
  };

  const heroState = {
    scene: "qingdao_area4",
    az: 0,
    elev: 35,
    mode: 4,
    queryClass: -1,
    autoRotate: true,
    playing: false,
    timer: 0,
    localMode: false,
    localInfo: null,
    visible: true,
  };
  let localViewer = null;

  function updateHeroUI() {
    const m = heroState.mode;
    const chipEl = document.getElementById("heroScoreChip");
    const capEl = document.getElementById("heroCaption");
    const hintEl = document.getElementById("heroDragHint");
    const angEl = document.getElementById("heroAngleReadout");

    if (heroState.localMode && heroState.localInfo) {
      const info = heroState.localInfo;
      chipEl.innerHTML =
        `<span class="tag-miou">${lang === "zh" ? "本地3D" : "LOCAL 3D"}</span>` +
        `<span class="sc-item hi-teal">${info.name}</span>` +
        `<span class="sc-item">${(info.n / 1000).toFixed(1)}k pts</span>` +
        `<span class="sc-item hi-blue">ρ̂≈${info.rho.toFixed(0)} → g*=${info.g.toFixed(2)}m</span>`;
      capEl.innerHTML =
        lang === "zh"
          ? `<strong>浏览器端本地 3D 预览（零上传）：</strong>已加载 <code>${info.name}</code>（${info.n.toLocaleString()} 点，估算平面密度 ρ̂ ≈ ${info.rho.toFixed(1)} pts/m² → 自适应尺度 <strong>g* = ${info.g.toFixed(2)} m</strong>）。`
          : `<strong>Offline Local 3D Inspector (Zero Upload):</strong> Loaded <code>${info.name}</code> (${info.n.toLocaleString()} pts, est. ρ̂ ≈ ${info.rho.toFixed(1)} pts/m² → adaptive <strong>g* = ${info.g.toFixed(2)} m</strong>).`;
      hintEl.textContent = t("dragHintLocal");
      angEl.textContent = "WebGL 3D";
    } else {
      const sc = HERO_SCORES[heroState.scene];
      const clsOurs = m === 4 || m <= 3 || m === 5 ? "sc-item hi-teal" : "sc-item";
      const clsSeg = m === 7 ? "sc-item hi-blue" : "sc-item";
      const clsMos = m === 6 ? "sc-item hi-rust" : "sc-item";
      chipEl.innerHTML =
        `<span class="tag-miou">mIoU</span>` +
        `<span class="${clsOurs}">DA-OVMap ${sc.ours}</span>` +
        `<span class="${clsSeg}">SegEarth ${sc.seg}</span>` +
        `<span class="${clsMos}">Mosaic3D ${sc.mos}</span>`;
      capEl.innerHTML = HERO_CAPTIONS[m][lang];
      hintEl.textContent = t("dragHint");
      angEl.textContent = `Az ${(heroState.az * 30) % 360}° · El ${heroState.elev}° · ${sc.views}/68 views`;
    }

    document.getElementById("btnHeroElev").textContent = heroState.elev === 35 ? "35° ↕ 62°" : "62° ↕ 35°";
    document.getElementById("btnHeroRotate").classList.toggle("active", heroState.autoRotate);

    document.querySelectorAll("#heroCompareGroup .chip-btn").forEach((b) => {
      b.classList.toggle("active", parseInt(b.dataset.hmode, 10) === m);
    });
    document.querySelectorAll("#pipelineSteps .pipe-node").forEach((b) => {
      b.classList.toggle("active", parseInt(b.dataset.step, 10) === m);
    });
    document.querySelectorAll("#heroSceneGroup .chip-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.hscene === heroState.scene);
    });
  }

  function initHeroTurntable() {
    const viewport = document.getElementById("heroViewport");
    const cv = document.getElementById("heroTurntableCanvas");
    const localCv = document.getElementById("heroLocal3dCanvas");
    const fileInput = document.getElementById("localCloudInput");
    const btnOpenLocal = document.getElementById("btnOpenLocal3d");
    const btnExitLocal = document.getElementById("btnExitLocal3d");
    const playBtn = document.getElementById("btnPlayPipeline");

    const imgCache = new Map();
    const offCv = document.createElement("canvas");
    const offCtx = offCv.getContext("2d", { willReadFrequently: true });
    let lastFilterKey = "";
    let filteredCanvas = document.createElement("canvas");

    function getViewRel(scene, az, elev, mode) {
      const suf = MODE_TO_SUFFIX[mode] || "W";
      return `views/${scene}-${az}-${elev}-${suf}.webp`;
    }

    function requestViewImg(rel) {
      let entry = imgCache.get(rel);
      if (entry) return entry;
      const im = new Image();
      entry = { img: im, loaded: false, failed: false };
      imgCache.set(rel, entry);
      im.onload = () => {
        entry.loaded = true;
        drawTurntableFrame(performance.now());
      };
      im.onerror = () => { entry.failed = true; };
      im.src = assetUrl(rel);
      return entry;
    }

    function preloadRing(scene, elev, mode) {
      for (let a = 0; a < 12; a++) requestViewImg(getViewRel(scene, a, elev, mode));
    }

    function getSpotlightCanvas(img, rel, qCls) {
      const key = `${rel}|q=${qCls}`;
      if (key === lastFilterKey) return filteredCanvas;
      const fw = Math.min(540, img.naturalWidth || 540);
      const fh = Math.round(fw * ((img.naturalHeight || 300) / (img.naturalWidth || 540)));
      if (offCv.width !== fw || offCv.height !== fh) {
        offCv.width = fw;
        offCv.height = fh;
      }
      offCtx.clearRect(0, 0, fw, fh);
      offCtx.drawImage(img, 0, 0, fw, fh);
      try {
        const idata = offCtx.getImageData(0, 0, fw, fh);
        const d = idata.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], g = d[i + 1], b = d[i + 2];
          if (r > 236 && g > 236 && b > 236) continue;
          let bestIdx = -1, bestDist = 1e9;
          for (let c = 0; c < PAPER_CHROMA.length; c++) {
            const pc = PAPER_CHROMA[c];
            const dr = r - pc[0], dg = g - pc[1], db = b - pc[2];
            const dist = dr * dr + dg * dg + db * db;
            if (dist < bestDist) { bestDist = dist; bestIdx = c; }
          }
          if (bestIdx === qCls && bestDist < 8800) {
            d[i] = Math.min(255, Math.round(r * 1.04));
            d[i + 1] = Math.min(255, Math.round(g * 1.04));
            d[i + 2] = Math.min(255, Math.round(b * 1.04));
          } else {
            const lum = r * 0.3 + g * 0.59 + b * 0.11;
            const m = Math.round(lum * 0.42 + 218 * 0.58);
            d[i] = m; d[i + 1] = Math.min(255, m + 3); d[i + 2] = Math.min(255, m + 7);
          }
        }
        offCtx.putImageData(idata, 0, 0);
        filteredCanvas = offCv;
        lastFilterKey = key;
        return filteredCanvas;
      } catch (_err) {
        return img;
      }
    }

    let lastLoadedImg = null;
    function drawTurntableFrame(ts) {
      if (heroState.localMode) return;
      const rect = cv.getBoundingClientRect();
      const logW = Math.max(240, Math.round(rect.width || 1200));
      const logH = Math.max(220, Math.round(rect.height || 500));
      const { ctx, W, H } = setupHiDPICanvas(cv, logW, logH);

      const bg = ctx.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.65);
      bg.addColorStop(0, "#ffffff");
      bg.addColorStop(0.75, "#f3f6fa");
      bg.addColorStop(1, "#e5ebf2");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const rel = getViewRel(heroState.scene, heroState.az, heroState.elev, heroState.mode);
      const entry = requestViewImg(rel);
      const im = entry.loaded ? entry.img : lastLoadedImg;
      if (entry.loaded) lastLoadedImg = entry.img;

      const vp = cv.parentElement;
      const hudTl = vp && vp.querySelector(".hud-tl");
      const hudBl = vp && vp.querySelector(".hud-bl");
      const isDocked = hudTl ? getComputedStyle(hudTl).position !== "absolute" : false;

      if (im && im.naturalWidth > 0) {
        const canSpotlight =
          heroState.queryClass >= 0 &&
          entry.loaded &&
          (heroState.mode === 3 || heroState.mode === 4 || heroState.mode === 5 || heroState.mode === 6 || heroState.mode === 7);
        const drawSrc = canSpotlight ? getSpotlightCanvas(im, rel, heroState.queryClass) : im;

        let padT = 26, padB = 12, padX = 10;
        if (!isDocked) {
          const tlH = hudTl ? hudTl.offsetHeight : 0;
          const blH = hudBl ? hudBl.offsetHeight : 0;
          padT = tlH > 54 ? Math.min(108, tlH + 16) : 36;
          padB = Math.max(40, Math.min(116, blH ? blH + 14 : 40));
          padX = 18;
        }
        const availW = Math.max(180, W - padX * 2);
        const availH = Math.max(150, H - padT - padB);
        const scale = Math.min(availW / im.naturalWidth, availH / im.naturalHeight);
        const dw = Math.round(im.naturalWidth * scale);
        const dh = Math.round(im.naturalHeight * scale);
        const dx = Math.round((W - dw) * 0.5);
        const dy = Math.round(padT + (availH - dh) * 0.5);

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(drawSrc, dx, dy, dw, dh);

        if (heroState.mode === 1) {
          const sec = (ts || performance.now()) / 1000;
          const prog = (sec * 0.42) % 1;
          const sx = dx + dw * prog;
          const nViews = HERO_SCORES[heroState.scene].views;

          ctx.save();
          ctx.beginPath();
          ctx.rect(dx, dy, dw, dh);
          ctx.clip();

          const bandW = Math.max(90, dw * 0.14);
          const scanGrad = ctx.createLinearGradient(sx - bandW, 0, sx + bandW * 0.45, 0);
          scanGrad.addColorStop(0, "rgba(13, 148, 136, 0.0)");
          scanGrad.addColorStop(0.68, "rgba(45, 212, 191, 0.24)");
          scanGrad.addColorStop(0.84, "rgba(56, 189, 248, 0.42)");
          scanGrad.addColorStop(1, "rgba(13, 148, 136, 0.0)");
          ctx.fillStyle = scanGrad;
          ctx.fillRect(sx - bandW, dy, bandW * 1.45, dh);

          ctx.strokeStyle = "rgba(13, 148, 136, 0.28)";
          ctx.lineWidth = 1;
          const cell = 22;
          const xStart = Math.max(dx, Math.floor((sx - bandW) / cell) * cell);
          const xEnd = Math.min(dx + dw, sx + bandW * 0.35);
          for (let gx = xStart; gx <= xEnd; gx += cell) {
            ctx.beginPath(); ctx.moveTo(gx, dy); ctx.lineTo(gx, dy + dh); ctx.stroke();
          }
          for (let gy = dy; gy <= dy + dh; gy += cell) {
            ctx.beginPath(); ctx.moveTo(xStart, gy); ctx.lineTo(xEnd, gy); ctx.stroke();
          }

          ctx.strokeStyle = "#0d9488";
          ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(sx, dy); ctx.lineTo(sx, dy + dh); ctx.stroke();

          // Positioned vertically at 44% so it NEVER overlaps top-left or top-right HUD pills
          const lbl =
            lang === "zh"
              ? `${nViews}/68 有效视角 · g* = 0.35 m 零覆写扫描`
              : `${nViews}/68 Active Views · g* = 0.35 m ZHO Scan`;
          ctx.font = "700 11.5px ui-monospace, 'Segoe UI', 'PingFang SC', sans-serif";
          const lw = ctx.measureText(lbl).width + 16;
          const lx = Math.max(dx + 8, Math.min(dx + dw - lw - 8, sx - lw / 2));
          const ly = Math.round(dy + dh * 0.44);
          rrect(ctx, lx, ly, lw, 24, 6);
          ctx.fillStyle = "rgba(8, 22, 34, 0.90)";
          ctx.fill();
          ctx.strokeStyle = "#2dd4bf";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = "#5eead4";
          ctx.fillText(lbl, lx + 8, ly + 16);
          ctx.restore();
        }
      } else {
        ctx.fillStyle = "#475569";
        ctx.font = "700 13px 'Segoe UI', 'PingFang SC', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(lang === "zh" ? "正在加载 360° 渲染视角..." : "Loading 360° turntable render...", W / 2, H / 2);
        ctx.textAlign = "left";
      }

      const dotR = 3.2, gap = 11, totalW = 11 * gap;
      const cx0 = W * 0.5 - totalW * 0.5;
      for (let i = 0; i < 12; i++) {
        ctx.beginPath();
        ctx.arc(cx0 + i * gap, 18, i === heroState.az ? 4.4 : dotR, 0, Math.PI * 2);
        ctx.fillStyle = i === heroState.az ? "#0d9488" : "rgba(15, 23, 42, 0.22)";
        ctx.fill();
      }
    }

    function setHeroMode(mode) {
      heroState.mode = mode;
      if (heroState.localMode && localViewer) {
        localViewer.mode = mode === 0 ? 0 : 4;
      } else {
        preloadRing(heroState.scene, heroState.elev, mode);
        drawTurntableFrame(performance.now());
      }
      updateHeroUI();
    }

    function stepAz(delta) {
      heroState.az = (heroState.az + delta + 12) % 12;
      drawTurntableFrame(performance.now());
      updateHeroUI();
    }

    function stopHeroPlay() {
      heroState.playing = false;
      clearTimeout(heroState.timer);
      playBtn.classList.remove("playing");
      playBtn.textContent = t("btnPlayPipe");
    }

    function exitLocalMode() {
      heroState.localMode = false;
      heroState.localInfo = null;
      viewport.classList.remove("local-mode");
      cv.classList.remove("hidden");
      localCv.classList.add("hidden");
      btnExitLocal.classList.add("hidden");
      btnOpenLocal.classList.remove("hidden");
      preloadRing(heroState.scene, heroState.elev, heroState.mode);
      updateHeroUI();
      drawTurntableFrame(performance.now());
    }

    async function loadUserLocalCloud(file) {
      if (!file) return;
      stopHeroPlay();
      try {
        const cloud = await window.DA3D.parseLocalCloudFile(file, 120000);
        const area = Math.max(1.0, cloud.span[0] * cloud.span[1]);
        const rho = Math.max(1.0, cloud.n / area);
        const g = pickAdaptiveScale(rho);

        heroState.localMode = true;
        heroState.localInfo = { name: file.name.slice(0, 24), n: cloud.n, rho, g };
        viewport.classList.add("local-mode");
        cv.classList.add("hidden");
        localCv.classList.remove("hidden");
        btnExitLocal.classList.remove("hidden");
        btnOpenLocal.classList.add("hidden");

        if (!localViewer) {
          localViewer = new window.DA3D.PointCloudViewer3D(localCv, {
            yaw: 0.65, pitch: 0.48, dist: 2.05, target: [0, -0.05, 0],
            pointSize: 3.0, mode: 0, autoRotate: heroState.autoRotate, showGrid: true,
          });
        }
        localViewer.mode = 0;
        localViewer.queryClass = -1;
        localViewer.autoRotate = heroState.autoRotate;
        localViewer.setCloud(cloud);
        localViewer.resetCamera(0.65, 0.48, 2.05, [0, -0.05, 0]);
        heroState.mode = 0;
        updateHeroUI();
      } catch (err) {
        alert(lang === "zh" ? `本地 3D 文件解析失败：${err.message}` : `Could not parse local 3D file: ${err.message}`);
      }
    }

    let dragging = false, startX = 0, startAz = 0;
    cv.addEventListener("pointerdown", (e) => {
      dragging = true; startX = e.clientX; startAz = heroState.az;
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const steps = Math.round((e.clientX - startX) / 28);
      const nextAz = (((startAz - steps) % 12) + 12) % 12;
      if (nextAz !== heroState.az) {
        heroState.az = nextAz;
        drawTurntableFrame(performance.now());
        updateHeroUI();
      }
    });
    cv.addEventListener("pointerup", () => { dragging = false; });

    viewport.addEventListener("dragover", (e) => { e.preventDefault(); });
    viewport.addEventListener("drop", (e) => {
      e.preventDefault();
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) loadUserLocalCloud(f);
    });

    window.addEventListener("keydown", (e) => {
      if (!heroState.visible || heroState.localMode) return;
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT" || e.target.tagName === "TEXTAREA")) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); stepAz(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); stepAz(1); }
      else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        heroState.elev = heroState.elev === 35 ? 62 : 35;
        preloadRing(heroState.scene, heroState.elev, heroState.mode);
        drawTurntableFrame(performance.now());
        updateHeroUI();
      }
    });

    document.getElementById("heroSceneGroup").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-hscene]");
      if (!b) return;
      if (heroState.localMode) exitLocalMode();
      heroState.scene = b.dataset.hscene;
      lastLoadedImg = null;
      preloadRing(heroState.scene, heroState.elev, heroState.mode);
      drawTurntableFrame(performance.now());
      updateHeroUI();
    });

    document.getElementById("heroCompareGroup").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-hmode]");
      if (!b) return;
      stopHeroPlay();
      setHeroMode(parseInt(b.dataset.hmode, 10));
    });

    document.getElementById("pipelineSteps").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-step]");
      if (!b) return;
      stopHeroPlay();
      if (heroState.localMode) exitLocalMode();
      setHeroMode(parseInt(b.dataset.step, 10));
    });

    document.getElementById("heroQueryBar").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-q]");
      if (!b) return;
      document.querySelectorAll("#heroQueryBar .q-pill").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      heroState.queryClass = parseInt(b.dataset.q, 10);
      if (heroState.localMode && localViewer) {
        localViewer.queryClass = heroState.queryClass;
        localViewer.renderOnce();
      } else {
        if (heroState.queryClass >= 0 && heroState.mode < 3) setHeroMode(4);
        else drawTurntableFrame(performance.now());
      }
    });

    document.getElementById("btnHeroPrev").addEventListener("click", () => { if (!heroState.localMode) stepAz(-1); });
    document.getElementById("btnHeroNext").addEventListener("click", () => { if (!heroState.localMode) stepAz(1); });
    document.getElementById("btnHeroElev").addEventListener("click", () => {
      if (heroState.localMode) return;
      heroState.elev = heroState.elev === 35 ? 62 : 35;
      preloadRing(heroState.scene, heroState.elev, heroState.mode);
      drawTurntableFrame(performance.now());
      updateHeroUI();
    });
    document.getElementById("btnHeroRotate").addEventListener("click", () => {
      heroState.autoRotate = !heroState.autoRotate;
      if (localViewer) localViewer.autoRotate = heroState.autoRotate;
      updateHeroUI();
    });
    document.getElementById("btnHeroReset").addEventListener("click", () => {
      if (heroState.localMode && localViewer) {
        localViewer.resetCamera(0.65, 0.48, 2.05, [0, -0.05, 0]);
      } else {
        heroState.az = 0; heroState.elev = 35; heroState.queryClass = -1;
        document.querySelectorAll("#heroQueryBar .q-pill").forEach((x, i) => x.classList.toggle("active", i === 0));
        preloadRing(heroState.scene, heroState.elev, heroState.mode);
        drawTurntableFrame(performance.now());
        updateHeroUI();
      }
    });

    btnOpenLocal.addEventListener("click", () => fileInput.click());
    btnExitLocal.addEventListener("click", exitLocalMode);
    fileInput.addEventListener("change", (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) loadUserLocalCloud(f);
      e.target.value = "";
    });

    // Algorithm 1 strictly ordered playback: Input (0) -> Scan (1) -> 3D Pre-Fix (3) -> Completed (4) -> Change Map (2)
    playBtn.addEventListener("click", () => {
      if (heroState.playing) { stopHeroPlay(); return; }
      if (heroState.localMode) exitLocalMode();
      heroState.playing = true;
      heroState.queryClass = -1;
      document.querySelectorAll("#heroQueryBar .q-pill").forEach((x, i) => x.classList.toggle("active", i === 0));
      playBtn.classList.add("playing");
      playBtn.textContent = t("btnStopPipe");
      const seq = [0, 1, 3, 4, 2];
      let idx = 0;
      const runNext = () => {
        if (!heroState.playing) return;
        const step = seq[idx];
        setHeroMode(step);
        idx++;
        if (idx < seq.length) {
          heroState.timer = setTimeout(runNext, step === 1 || step === 4 ? 2400 : 2000);
        } else {
          heroState.timer = setTimeout(() => stopHeroPlay(), 1800);
        }
      };
      runNext();
    });

    let rafId = 0;
    let lastSpinTs = performance.now();
    function loop(now) {
      rafId = 0;
      if (!heroState.visible) return;
      if (!heroState.localMode) {
        let dirty = heroState.mode === 1;
        if (heroState.autoRotate && !dragging && now - lastSpinTs >= 920) {
          lastSpinTs = now;
          heroState.az = (heroState.az + 1) % 12;
          const sc = HERO_SCORES[heroState.scene];
          document.getElementById("heroAngleReadout").textContent = `Az ${(heroState.az * 30) % 360}° · El ${heroState.elev}° · ${sc.views}/68 views`;
          dirty = true;
        }
        if (dirty) drawTurntableFrame(now);
      }
      rafId = requestAnimationFrame(loop);
    }

    observeVisibility(viewport, (vis) => {
      heroState.visible = vis;
      if (vis && !rafId) {
        lastSpinTs = performance.now();
        drawTurntableFrame(lastSpinTs);
        rafId = requestAnimationFrame(loop);
      }
    });

    window.addEventListener("resize", () => drawTurntableFrame(performance.now()));
    if (typeof ResizeObserver !== "undefined") {
      const heroRo = new ResizeObserver(() => drawTurntableFrame(performance.now()));
      heroRo.observe(cv);
    }
    window.redrawHeroTurntable = () => drawTurntableFrame(performance.now());

    preloadRing(heroState.scene, heroState.elev, heroState.mode);
    updateHeroUI();
    drawTurntableFrame(performance.now());
    rafId = requestAnimationFrame(loop);
  }

  function initScrollSpy() {
    const links = Array.from(document.querySelectorAll("#topNav a[href^='#']"));
    const sections = links.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
    if (!sections.length) return;
    const onScroll = () => {
      const y = window.scrollY + 140;
      let activeIdx = 0;
      for (let i = 0; i < sections.length; i++) {
        if (sections[i].offsetTop <= y) activeIdx = i;
      }
      links.forEach((a, i) => a.classList.toggle("active", i === activeIdx));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  // =========================================================================
  // 3. STAGE 1A: ANIMATED 3D <-> 2D OPTICAL RAY-TRACE CINEMA
  // =========================================================================
  const rayState = { mode: "zho", elapsed: 0, lastTs: performance.now(), paused: false, visible: true };

  function initRayCinema() {
    const cv = document.getElementById("rayCinemaCanvas");
    const LOG_W = 620, LOG_H = 404;
    const NCOLS = 10;
    const pts3d = [
      { col: 1, z: 12, y3d: 88, kind: "roof", colHex: "#eb8644" },
      { col: 2, z: 5,  y3d: 156, kind: "wall", colHex: "#38bdf8" },
      { col: 4, z: 12, y3d: 88, kind: "roof", colHex: "#eb8644" },
      { col: 5, z: 5,  y3d: 156, kind: "wall", colHex: "#38bdf8" },
      { col: 7, z: 5,  y3d: 156, kind: "wall", colHex: "#38bdf8" },
      { col: 9, z: 5,  y3d: 156, kind: "wall", colHex: "#38bdf8" },
    ];

    const pauseBtn = document.getElementById("btnPauseRay");
    function updatePauseBtn() {
      pauseBtn.textContent = rayState.paused ? t("btnPlay") : t("btnPause");
    }

    function updateRayCaption() {
      const cap = document.getElementById("rayCaption");
      if (rayState.mode === "raw") {
        cap.innerHTML =
          lang === "zh"
            ? "<strong>原始投影：</strong>所有像素—三维对应保持完好，但空洞像素破坏二维结构连续性，导致二维开放词汇预测退化（<strong>?</strong>）。"
            : "<strong>Raw Projection:</strong> Original pixel-to-point rays stay intact, yet empty pixel gaps disrupt 2D visual context for the VLM (<strong>?</strong>).";
      } else if (rayState.mode === "exp") {
        cap.innerHTML =
          lang === "zh"
            ? "<strong>传统点扩张：</strong>前景屋檐像素向外扩张填洞时，直接<strong>覆写</strong>相邻背景墙点的有效像素（红色断裂 ×），造成这些三维点失去二维对应。"
            : "<strong>Point Expansion:</strong> Expanding foreground roof pixels outward <strong>overwrites</strong> neighboring wall pixels (snapped red × rays), discarding those 3D correspondences.";
      } else {
        cap.innerHTML =
          lang === "zh"
            ? "<strong>DA-OVMap 零覆写填补（Eq. 4）：</strong>填补颜色<strong>仅写入空像素</strong>，6/6 原始三维对应射线保持完整，同时恢复二维图像连续性。"
            : "<strong>DA-OVMap Zero-Overwrite (Eq. 4):</strong> Neighbor colors write <strong>strictly into empty pixels</strong>—preserving all 6/6 original rays while restoring 2D continuity.";
      }
      updatePauseBtn();
    }

    document.getElementById("rayModeGroup").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-rm]");
      if (!b) return;
      rayState.mode = b.dataset.rm; rayState.elapsed = 0; rayState.paused = false;
      document.querySelectorAll("#rayModeGroup .chip-btn").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      updateRayCaption(); drawOnce();
    });

    document.getElementById("rayPhaseGroup").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-rphase]");
      if (!b) return;
      const p = parseInt(b.dataset.rphase, 10);
      rayState.elapsed = p === 0 ? 1.45 : p === 1 ? 3.25 : 6.1;
      rayState.paused = true;
      updatePauseBtn(); drawOnce();
    });

    pauseBtn.addEventListener("click", () => {
      rayState.paused = !rayState.paused; rayState.lastTs = performance.now();
      updatePauseBtn(); drawOnce();
    });

    document.getElementById("btnReplayRay").addEventListener("click", () => {
      rayState.elapsed = 0; rayState.paused = false; rayState.lastTs = performance.now();
      updatePauseBtn(); drawOnce();
    });

    window.updateRayCaption = updateRayCaption;
    updateRayCaption();

    let rafId = 0;
    function drawOnce() {
      const { ctx, W, H } = setupHiDPICanvas(cv, LOG_W, LOG_H);
      const elapsed = rayState.elapsed;
      const pDown = Math.min(1, elapsed / 1.5);
      const pFill = Math.max(0, Math.min(1, (elapsed - 1.7) / 1.5));
      const pLift = Math.max(0, Math.min(1, (elapsed - 3.6) / 1.8));
      const curPhase = elapsed < 1.7 ? 0 : elapsed < 3.6 ? 1 : 2;

      document.querySelectorAll("#rayPhaseGroup .chip-btn").forEach((b) => {
        b.classList.toggle("active", parseInt(b.dataset.rphase, 10) === curPhase);
      });

      ctx.fillStyle = "#0a111b";
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "rgba(148,175,198,0.12)";
      ctx.fillRect(16, 10, W - 32, 3);
      ctx.fillStyle = rayState.mode === "exp" ? "#f87171" : "#2dd4bf";
      ctx.fillRect(16, 10, (W - 32) * (elapsed / 7.2), 3);

      const padX = 46;
      const colW = (W - padX * 2) / NCOLS;
      const colX = (c) => padX + (c + 0.5) * colW;
      const gridY = 264;
      const cellH = 44;

      rrect(ctx, 16, 22, W - 32, 168, 10);
      ctx.fillStyle = "rgba(255,255,255,0.025)"; ctx.fill();
      ctx.strokeStyle = "rgba(148,184,212,0.10)"; ctx.lineWidth = 1; ctx.stroke();

      rrect(ctx, 16, 228, W - 32, 122, 10);
      ctx.fillStyle = "rgba(45,212,191,0.038)"; ctx.fill();
      ctx.strokeStyle = "rgba(45,212,191,0.16)"; ctx.stroke();

      const phaseTxt =
        curPhase === 0
          ? (lang === "zh" ? "步骤 1：3D → 2D 深度投影" : "Phase 1: 3D → 2D Depth Projection")
          : curPhase === 1
          ? (lang === "zh" ? "步骤 2：2D 空洞填补" : "Phase 2: 2D Hole Filling")
          : (lang === "zh" ? "步骤 3：2D 语义 → 3D 反投影" : "Phase 3: 2D → 3D Semantic Lift");
      ctx.fillStyle = "#2dd4bf";
      ctx.font = "700 12px 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif";
      ctx.fillText(phaseTxt, 28, 42);
      ctx.fillStyle = "#8ea6bb";
      ctx.font = "600 11.2px 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif";
      ctx.fillText(lang === "zh" ? "3D 空间（前景屋檐 Z=12 / 背景墙面 Z=5）" : "3D Space (Foreground Roof Z=12 / Back Wall Z=5)", 28, 60);
      ctx.fillText(lang === "zh" ? "2D 渲染像素网格（送入 2D 开放词汇模型）" : "2D Rendered Pixel Grid (Fed to 2D VLM)", 28, 249);

      rrect(ctx, colX(0.45), 78, colX(4.8) - colX(0.45), 20, 6);
      ctx.fillStyle = "rgba(235,134,68,0.14)"; ctx.fill();
      ctx.strokeStyle = "rgba(235,134,68,0.42)"; ctx.lineWidth = 1.4; ctx.stroke();

      rrect(ctx, colX(1.45), 146, colX(9.45) - colX(1.45), 20, 6);
      ctx.fillStyle = "rgba(56,189,248,0.11)"; ctx.fill();
      ctx.strokeStyle = "rgba(56,189,248,0.34)"; ctx.stroke();

      const origOwner = new Array(NCOLS).fill(null);
      pts3d.forEach((p) => (origOwner[p.col] = p));

      const filledState = new Array(NCOLS).fill("empty");
      const overwrittenCols = new Set();
      for (let c = 0; c < NCOLS; c++) { if (origOwner[c]) filledState[c] = origOwner[c].kind; }
      if (rayState.mode !== "raw" && pFill > 0.05) {
        for (let c = 0; c < NCOLS; c++) {
          let best = origOwner[c];
          for (const dc of [-1, 1]) {
            const nb = origOwner[c + dc];
            if (!nb) continue;
            if (rayState.mode === "zho") { if (!origOwner[c] && (!best || nb.z > best.z)) best = nb; }
            else if (rayState.mode === "exp") { if (!best || nb.z > best.z) best = nb; }
          }
          if (best && !origOwner[c]) filledState[c] = "gap_" + best.kind;
          if (best && origOwner[c] && best !== origOwner[c]) {
            filledState[c] = "overwritten";
            overwrittenCols.add(c);
          }
        }
      }

      pts3d.forEach((p) => {
        const x = colX(p.col);
        const y0 = p.y3d + 12, y1 = gridY - 4;
        const isBroken = overwrittenCols.has(p.col) && pFill > 0.35;

        ctx.save();
        ctx.beginPath();
        if (isBroken) {
          ctx.setLineDash([5, 4]); ctx.strokeStyle = "rgba(248,113,113,0.82)"; ctx.lineWidth = 2.1;
        } else {
          ctx.strokeStyle = rayState.mode === "zho" ? "rgba(45,212,191,0.58)" : "rgba(148,175,198,0.48)"; ctx.lineWidth = 1.9;
        }
        ctx.moveTo(x, y0); ctx.lineTo(x, y0 + (y1 - y0) * pDown); ctx.stroke();
        ctx.restore();

        if (isBroken) {
          const my = (y0 + y1) * 0.52;
          ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.arc(x, my, 10, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(x - 4, my - 4); ctx.lineTo(x + 4, my + 4); ctx.moveTo(x + 4, my - 4); ctx.lineTo(x - 4, my + 4); ctx.stroke();
        }

        if (pLift > 0 && !isBroken) {
          const py = y1 - (y1 - y0) * pLift;
          const ok2d = rayState.mode !== "raw";
          ctx.fillStyle = ok2d ? "rgba(45,212,191,0.28)" : "rgba(148,163,184,0.22)";
          ctx.beginPath(); ctx.arc(x, py, 10, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = ok2d ? "#2dd4bf" : "#94a3b8";
          ctx.beginPath(); ctx.arc(x, py, 5, 0, Math.PI * 2); ctx.fill();
        }
      });

      if (rayState.mode !== "raw" && pFill > 0.05 && pFill < 0.98) {
        ctx.save();
        ctx.globalAlpha = Math.sin(pFill * Math.PI);
        pts3d.forEach((p) => {
          const x = colX(p.col);
          [-1, 1].forEach((dc) => {
            const nc = p.col + dc;
            if (nc < 0 || nc >= NCOLS) return;
            if (rayState.mode === "zho" && origOwner[nc]) return;
            if (rayState.mode === "exp" && origOwner[nc] && origOwner[nc].z >= p.z) return;
            const nx = colX(nc);
            ctx.strokeStyle = rayState.mode === "exp" && origOwner[nc] ? "#f87171" : "#fbbf24";
            ctx.lineWidth = 2.6;
            ctx.beginPath(); ctx.moveTo(x, gridY + cellH / 2); ctx.lineTo(x + (nx - x) * pFill, gridY + cellH / 2); ctx.stroke();
          });
        });
        ctx.restore();
      }

      for (let c = 0; c < NCOLS; c++) {
        const x0 = padX + c * colW + 3, wCell = colW - 6;
        const st = filledState[c];
        let bg = "#141f2d", txt = "", txtCol = "#fff";
        if (st === "roof") { bg = "#c96a2f"; txt = "Z12"; }
        else if (st === "wall") { bg = "#0284c7"; txt = "Z5"; }
        else if (st === "overwritten") { bg = "#dc2626"; txt = "×"; }
        else if (st.startsWith("gap_")) {
          bg = `rgba(246, 200, 95, ${(0.28 + 0.70 * pFill).toFixed(2)})`;
          txt = lang === "zh" ? "补" : "fill"; txtCol = "#261904";
        }
        rrect(ctx, x0, gridY, wCell, cellH, 6);
        ctx.fillStyle = bg; ctx.fill();
        ctx.strokeStyle = origOwner[c] && st !== "overwritten" ? "#2dd4bf" : "rgba(255,255,255,0.18)";
        ctx.lineWidth = origOwner[c] ? 2 : 1; ctx.stroke();
        if (txt) {
          ctx.fillStyle = txtCol; ctx.font = "700 12px ui-monospace, Consolas, monospace";
          ctx.textAlign = "center"; ctx.fillText(txt, x0 + wCell / 2, gridY + 26);
        }
      }
      ctx.textAlign = "left";

      pts3d.forEach((p) => {
        const x = colX(p.col);
        const isBroken = overwrittenCols.has(p.col) && pFill > 0.35;
        const liftedDone = pLift > 0.85;
        ctx.beginPath(); ctx.arc(x, p.y3d, 11.5, 0, Math.PI * 2);
        if (liftedDone && isBroken) {
          ctx.fillStyle = "#1c2532"; ctx.strokeStyle = "#f87171"; ctx.lineWidth = 2.5; ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#f87171"; ctx.font = "700 12px sans-serif"; ctx.textAlign = "center"; ctx.fillText("×", x, p.y3d + 4);
        } else {
          ctx.fillStyle = liftedDone && rayState.mode === "raw" ? "#64748b" : p.colHex; ctx.fill();
          ctx.strokeStyle = liftedDone && rayState.mode === "zho" ? "#2dd4bf" : "#ffffff";
          ctx.lineWidth = liftedDone ? 2.8 : 1.6; ctx.stroke();
          ctx.fillStyle = "#fff"; ctx.font = "700 10.5px sans-serif"; ctx.textAlign = "center";
          ctx.fillText(liftedDone ? (rayState.mode === "raw" ? "?" : "✓") : p.z === 12 ? "R" : "W", x, p.y3d + 4);
        }
      });
      ctx.textAlign = "left";

      const kept = pts3d.length - overwrittenCols.size;
      const summary =
        rayState.mode === "raw"
          ? (lang === "zh" ? "2D 画面：存在孔洞   |   3D 对应：6/6 保留，但 2D 上下文断裂 (?)" : "2D View: Perforated   |   3D Pairs: 6/6 kept, 2D context broken (?)")
          : rayState.mode === "exp"
          ? (lang === "zh" ? `2D 画面：连续平滑   |   3D 对应：仅留 ${kept}/6（背景墙点被覆写）` : `2D View: Continuous   |   3D Pairs: ${kept}/6 survive (Wall pairs overwritten)`)
          : (lang === "zh" ? "2D 画面：连续平滑   |   3D 对应：6/6 (100%) 全部保留 ✓" : "2D View: Continuous   |   3D Pairs: 6/6 (100%) preserved ✓");
      ctx.fillStyle = rayState.mode === "exp" ? "#fca5a5" : rayState.mode === "zho" ? "#5eead4" : "#cbd5e1";
      ctx.font = "700 11.8px 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif";
      ctx.fillText(summary, 28, 336);

      const legItems = lang === "zh"
        ? [["#eb8644", "R 前景屋檐 Z12"], ["#38bdf8", "W 背景墙面 Z5"], ["#f6c85f", "补 仅填空像素"], ["#dc2626", "× 覆写断链"]]
        : [["#eb8644", "R Roof Z12"], ["#38bdf8", "W Wall Z5"], ["#f6c85f", "fill Empty Only"], ["#dc2626", "× Overwritten"]];
      let lx = 24;
      ctx.font = "600 11px 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif";
      legItems.forEach(([col, label]) => {
        rrect(ctx, lx, H - 30, 10, 10, 3);
        ctx.fillStyle = col; ctx.fill();
        ctx.fillStyle = "#9fb4c8"; ctx.fillText(label, lx + 15, H - 21);
        lx += ctx.measureText(label).width + 32;
      });
    }

    function loop(now) {
      rafId = 0;
      if (!rayState.visible) return;
      const dt = Math.min(0.1, (now - rayState.lastTs) / 1000);
      rayState.lastTs = now;
      if (!rayState.paused) rayState.elapsed = (rayState.elapsed + dt) % 7.2;
      drawOnce();
      rafId = requestAnimationFrame(loop);
    }

    observeVisibility(cv, (vis) => {
      rayState.visible = vis;
      if (vis && !rafId) { rayState.lastTs = performance.now(); rafId = requestAnimationFrame(loop); }
    });
    drawOnce();
    rafId = requestAnimationFrame(loop);
  }

  // =========================================================================
  // 4. STAGE 1B: REAL HELSINKI SPLIT CANVAS + DYNAMIC ROI STATS LOUPE
  // =========================================================================
  function initHelsinkiSplit() {
    const splitCv = document.getElementById("helSplitCanvas");
    const loupeCv = document.getElementById("helLoupeCanvas");
    const SPLIT_W = 620, SPLIT_H = 295;
    const LOUPE_W = 620, LOUPE_H = 148;

    const imgs = {};
    let maskData = null;
    let splitPct = 0.50;
    const DEFAULT_ROI = { x: 145, y: 177, w: 24, h: 6 };
    let roi = { ...DEFAULT_ROI };
    let draggingSplit = false;

    const files = [
      ["exp", "assets/helsinki_exp_r2.png"],
      ["zho", "assets/helsinki_zho_r2.png"],
      ["mask", "assets/helsinki_pixel_mask.png"],
    ];
    let nDone = 0;
    files.forEach(([k, rel]) => {
      const im = new Image();
      im.onload = () => {
        imgs[k] = im;
        if (k === "mask") {
          const off = document.createElement("canvas");
          off.width = 320; off.height = 320;
          const octx = off.getContext("2d");
          octx.drawImage(im, 0, 0);
          maskData = octx.getImageData(0, 0, 320, 320).data;
          const dmg = document.createElement("canvas");
          dmg.width = 320; dmg.height = 320;
          imgs.dmgCanvas = dmg;
        }
        nDone++;
        if (nDone === files.length) {
          const dctx = imgs.dmgCanvas.getContext("2d");
          dctx.drawImage(imgs.exp, 0, 0);
          const fd = dctx.getImageData(0, 0, 320, 320);
          for (let i = 0; i < 320 * 320; i++) {
            if (maskData[i * 4 + 2] > 128) {
              const p = i * 4;
              fd.data[p] = Math.min(255, Math.round(fd.data[p] * 0.25 + 235 * 0.75));
              fd.data[p + 1] = Math.round(fd.data[p + 1] * 0.22 + 42 * 0.78);
              fd.data[p + 2] = Math.round(fd.data[p + 2] * 0.22 + 48 * 0.78);
            }
          }
          dctx.putImageData(fd, 0, 0);
          renderSplit();
        }
      };
      im.src = assetUrl(rel);
    });

    const sy0 = 40, sySpan = 215;

    function updatePointer(e, isMoveRoi) {
      const r = splitCv.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
      if (draggingSplit) {
        splitPct = Math.max(0.06, Math.min(0.94, nx));
      } else if (isMoveRoi) {
        const px = Math.round(nx * 320);
        const py = Math.round(sy0 + ny * sySpan);
        roi.x = Math.max(0, Math.min(320 - roi.w, px - Math.floor(roi.w / 2)));
        roi.y = Math.max(sy0, Math.min(sy0 + sySpan - roi.h, py - Math.floor(roi.h / 2)));
      }
      renderSplit();
    }

    splitCv.addEventListener("pointerdown", (e) => {
      const r = splitCv.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width;
      if (Math.abs(nx - splitPct) < 0.065) {
        draggingSplit = true;
        splitCv.setPointerCapture(e.pointerId);
      } else {
        updatePointer(e, true);
      }
    });
    splitCv.addEventListener("pointermove", (e) => {
      const r = splitCv.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width;
      splitCv.style.cursor = draggingSplit || Math.abs(nx - splitPct) < 0.065 ? "ew-resize" : "crosshair";
      if (draggingSplit) updatePointer(e, false);
    });
    splitCv.addEventListener("pointerup", () => (draggingSplit = false));

    document.getElementById("btnResetHelRoi").addEventListener("click", () => {
      roi = { ...DEFAULT_ROI }; splitPct = 0.50; renderSplit();
    });

    window.renderHelSplit = renderSplit;

    function renderSplit() {
      if (!imgs.zho || !imgs.dmgCanvas || !maskData) return;

      // First compute EXACT dynamic statistics for current 24x6 ROI!
      let nOrig = 0, nOw = 0, nFilled = 0;
      for (let r = 0; r < roi.h; r++) {
        for (let c = 0; c < roi.w; c++) {
          const idx = ((roi.y + r) * 320 + (roi.x + c)) * 4;
          const valid = maskData[idx] > 128;
          const filled = maskData[idx + 1] > 128;
          const ow = maskData[idx + 2] > 128;
          if (valid) { nOrig++; if (ow) nOw++; }
          else if (filled) nFilled++;
        }
      }
      const keptExp = nOrig - nOw;
      const hasOrig = nOrig > 0;
      const expKeepPct = hasOrig ? ((keptExp / nOrig) * 100).toFixed(1) : null;
      const expLostPct = hasOrig ? ((nOw / nOrig) * 100).toFixed(1) : null;

      const { ctx: sCtx, W, H } = setupHiDPICanvas(splitCv, SPLIT_W, SPLIT_H);
      const sx = Math.round(W * splitPct);

      sCtx.imageSmoothingEnabled = false;
      sCtx.drawImage(imgs.zho, 0, sy0, 320, sySpan, 0, 0, W, H);

      sCtx.save();
      sCtx.beginPath(); sCtx.rect(0, 0, sx, H); sCtx.clip();
      sCtx.drawImage(imgs.dmgCanvas, 0, sy0, 320, sySpan, 0, 0, W, H);
      sCtx.restore();

      const rx = (roi.x / 320) * W;
      const ry = ((roi.y - sy0) / sySpan) * H;
      const rw = (roi.w / 320) * W;
      const rh = (roi.h / sySpan) * H;
      sCtx.strokeStyle = "#080e16"; sCtx.lineWidth = 4; sCtx.strokeRect(rx, ry, rw, rh);
      sCtx.strokeStyle = "#fde047"; sCtx.lineWidth = 2; sCtx.strokeRect(rx, ry, rw, rh);

      sCtx.strokeStyle = "#ffffff"; sCtx.lineWidth = 2.5;
      sCtx.beginPath(); sCtx.moveTo(sx, 0); sCtx.lineTo(sx, H); sCtx.stroke();
      sCtx.fillStyle = "#2dd4bf"; sCtx.beginPath(); sCtx.arc(sx, H / 2, 14, 0, Math.PI * 2); ctxArcStroke(sCtx);
      sCtx.fillStyle = "#04201d"; sCtx.font = "700 12px sans-serif"; sCtx.textAlign = "center";
      sCtx.fillText("⇆", sx, H / 2 + 4); sCtx.textAlign = "left";

      // Dynamic ROI-computed corner pills (handles 0-original-pair empty regions cleanly!)
      sCtx.font = "700 11.2px 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif";
      const leftTxt = !hasOrig
        ? (lang === "zh" ? "点扩张 · 当前窗口无原始对应" : "Point Expansion · Empty ROI (0 pairs)")
        : (lang === "zh"
            ? `点扩张 · 当前窗口被毁 ${nOw}/${nOrig} (${expLostPct}%)`
            : `Point Expansion · ROI: ${nOw}/${nOrig} Lost (${expLostPct}%)`);
      const lw = sCtx.measureText(leftTxt).width + 18;
      rrect(sCtx, 10, 10, lw, 25, 7);
      sCtx.fillStyle = hasOrig ? "rgba(180, 32, 36, 0.90)" : "rgba(51, 65, 85, 0.92)"; sCtx.fill();
      sCtx.fillStyle = "#fff"; sCtx.fillText(leftTxt, 19, 26.5);

      const rightTxt = !hasOrig
        ? (lang === "zh" ? "零覆写 · 当前窗口无原始对应" : "Zero-Overwrite · Empty ROI (0 pairs)")
        : (lang === "zh"
            ? `零覆写 · 当前窗口保留 ${nOrig}/${nOrig} (100.0%)`
            : `Zero-Overwrite · ROI: ${nOrig}/${nOrig} Retained (100.0%)`);
      const rwPill = sCtx.measureText(rightTxt).width + 18;
      rrect(sCtx, W - rwPill - 10, 10, rwPill, 25, 7);
      sCtx.fillStyle = hasOrig ? "rgba(13, 148, 136, 0.92)" : "rgba(51, 65, 85, 0.92)"; sCtx.fill();
      sCtx.fillStyle = "#fff"; sCtx.fillText(rightTxt, W - rwPill - 1, 26.5);

      const { ctx: lCtx, W: LW, H: LH } = setupHiDPICanvas(loupeCv, LOUPE_W, LOUPE_H);
      lCtx.fillStyle = "#0a111b";
      lCtx.fillRect(0, 0, LW, LH);

      const cell = 11.6;
      const drawGrid = (ox, isExp) => {
        for (let r = 0; r < roi.h; r++) {
          for (let c = 0; c < roi.w; c++) {
            const idx = ((roi.y + r) * 320 + (roi.x + c)) * 4;
            const valid = maskData[idx] > 128;
            const filled = maskData[idx + 1] > 128;
            const ow = maskData[idx + 2] > 128;
            let fill = "#1c2838";
            if (valid) fill = isExp && ow ? "#ef4444" : "#14b8a6";
            else if (filled) fill = "#f3cc73";
            const px = ox + c * cell, py = 32 + r * cell;
            lCtx.fillStyle = fill;
            lCtx.fillRect(px, py, cell - 1, cell - 1);
            if (isExp && valid && ow) {
              lCtx.strokeStyle = "#fff"; lCtx.lineWidth = 1.4;
              lCtx.beginPath();
              lCtx.moveTo(px + 2.5, py + 2.5); lCtx.lineTo(px + cell - 3.5, py + cell - 3.5);
              lCtx.moveTo(px + cell - 3.5, py + 2.5); lCtx.lineTo(px + 2.5, py + cell - 3.5);
              lCtx.stroke();
            }
          }
        }
      };
      drawGrid(18, true);
      drawGrid(322, false);

      lCtx.font = "700 11.6px 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif";
      lCtx.fillStyle = hasOrig ? "#fca5a5" : "#94a3b8";
      lCtx.fillText(
        !hasOrig
          ? (lang === "zh" ? "点扩张当前窗口：无原始有效对应 (0)" : "Point Expansion ROI: No original pairs (0)")
          : (lang === "zh"
              ? `点扩张当前窗口：保留 ${keptExp}/${nOrig} (${expKeepPct}%)`
              : `Point Expansion ROI: ${keptExp}/${nOrig} kept (${expKeepPct}%)`),
        18,
        21
      );
      lCtx.fillStyle = hasOrig ? "#5eead4" : "#94a3b8";
      lCtx.fillText(
        !hasOrig
          ? (lang === "zh" ? "零覆写当前窗口：无原始有效对应 (0)" : "Zero-Overwrite ROI: No original pairs (0)")
          : (lang === "zh"
              ? `零覆写当前窗口：保留 ${nOrig}/${nOrig} (100.0%)`
              : `Zero-Overwrite ROI: ${nOrig}/${nOrig} kept (100.0%)`),
        322,
        21
      );

      lCtx.strokeStyle = "rgba(164,198,224,0.12)";
      lCtx.beginPath(); lCtx.moveTo(18, 114); lCtx.lineTo(LW - 18, 114); lCtx.stroke();

      const swatches = lang === "zh"
        ? [["#14b8a6", "保留真实 3D 对应", false], ["#f3cc73", "零覆写补洞", false], ["#ef4444", "点扩张覆写丢失", true], ["#1c2838", "空像素", false]]
        : [["#14b8a6", "Retained 3D Pair", false], ["#f3cc73", "Zero-Overwrite Fill", false], ["#ef4444", "Overwritten / Lost", true], ["#1c2838", "Empty", false]];
      let sxLeg = 18;
      lCtx.font = "600 11px 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif";
      swatches.forEach(([col, lbl, hasX]) => {
        lCtx.fillStyle = col; lCtx.fillRect(sxLeg, 124, 11, 11);
        if (hasX) {
          lCtx.strokeStyle = "#fff"; lCtx.lineWidth = 1.3;
          lCtx.beginPath(); lCtx.moveTo(sxLeg + 2, 126); lCtx.lineTo(sxLeg + 9, 133); lCtx.moveTo(sxLeg + 9, 126); lCtx.lineTo(sxLeg + 2, 133); lCtx.stroke();
        }
        lCtx.fillStyle = "#9fb4c8"; lCtx.fillText(lbl, sxLeg + 16, 133.5);
        sxLeg += lCtx.measureText(lbl).width + 34;
      });

      document.getElementById("helBadge").textContent = hasOrig
        ? `${nOrig}/${nOrig} vs ${keptExp}/${nOrig}`
        : (lang === "zh" ? "空窗口 (0 对应)" : "Empty ROI (0)");
      document.getElementById("helTipBox").innerHTML = !hasOrig
        ? (lang === "zh"
            ? "<strong>当前窗口不存在原始有效对应</strong>，请点击画面中有建筑/树冠的区域移动放大镜，或点击「↺ 复位论文区域」。"
            : "<strong>No original correspondences in this ROI.</strong> Move the inspection window to an occupied region, or click <em>↺ Fig.1 Roof</em>.")
        : (lang === "zh"
            ? `<strong>当前 24×6 窗口实时统计（144 像素）：</strong>原始有效对应 <strong>${nOrig}</strong> 个（空洞填补 ${nFilled} 个）。点扩张覆写丢失 <strong>${nOw}</strong> 个（保留率 ${expKeepPct}%），零覆写保留 <strong>${nOrig}/${nOrig}（本窗口 100% 保留）</strong>。拖动分界线或点击画面任意处移动放大镜。`
            : `<strong>Live 24×6 ROI Statistics (144 px):</strong> <strong>${nOrig}</strong> original valid correspondences (${nFilled} filled holes). Point expansion overwrites <strong>${nOw}</strong> (${expKeepPct}% retained), whereas zero-overwrite preserves <strong>${nOrig}/${nOrig} (100% correspondences retained in this ROI)</strong>. Drag divider or click anywhere to relocate the ROI.`);
    }
    function ctxArcStroke(c) { c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 2; c.stroke(); }
  }

  // =========================================================================
  // 5A. STAGE 2 LEFT: QINGDAO FIG. 5 OCCLUSION CURTAIN + 4-STATE DELTA FILTER
  // =========================================================================
  const occState = { step: "curtain", deltaFilter: "all", split: 0.50, dragging: false, animRaf: 0 };

  function initOccStage() {
    const cv = document.getElementById("occStageCanvas");
    const filterBar = document.getElementById("deltaFilterBar");
    const imgs = {};
    let maskBytes = null, maskW = 0, maskH = 0;
    const deltaCache = new Map();
    const files = [
      ["A", "assets/qingdao_area4_uA.webp"],
      ["W", "assets/qingdao_area4_uW.webp"],
      ["delta", "assets/qingdao_area4_udelta.webp"],
      ["deltaMask", "assets/qingdao_area4_udelta_mask.png"],
      ["rgb", "assets/qingdao_area4_uRGB.webp"],
      ["gt", "assets/qingdao_area4_uGT.webp"],
    ];
    files.forEach(([k, rel]) => {
      const im = new Image();
      im.onload = () => {
        imgs[k] = im;
        if (k === "deltaMask") {
          const mc = document.createElement("canvas");
          mc.width = im.naturalWidth; mc.height = im.naturalHeight;
          const mctx = mc.getContext("2d", { willReadFrequently: true });
          mctx.drawImage(im, 0, 0);
          maskBytes = mctx.getImageData(0, 0, mc.width, mc.height).data;
          maskW = mc.width; maskH = mc.height;
          deltaCache.clear();
        }
        renderOcc();
      };
      im.src = assetUrl(rel);
    });

    // Render exact pixel-accurate 4-state categorical map from the lossless PNG state mask
    // Codes in qingdao_area4_udelta_mask.png: 0=bg, 64=c2c (12,028), 128=w2c (3,716), 192=c2w (245), 255=w2w (1,427)
    function getFilteredDeltaCanvas(fallbackIm, mode) {
      if (!maskBytes) return fallbackIm;
      if (deltaCache.has(mode)) return deltaCache.get(mode);
      const oc = document.createElement("canvas");
      oc.width = maskW; oc.height = maskH;
      const octx = oc.getContext("2d");
      const out = octx.createImageData(maskW, maskH);
      const d = out.data;
      const PAL = {
        64: [183, 201, 211],  // c2c: cool light gray
        128: [0, 143, 122],   // w2c: vivid teal-green
        192: [212, 30, 58],   // c2w: vivid crimson
        255: [107, 91, 149],  // w2w: muted slate-violet
      };
      const targetCode = mode === "c2c" ? 64 : mode === "w2c" ? 128 : mode === "c2w" ? 192 : mode === "w2w" ? 255 : -1;
      const nPx = maskW * maskH;
      for (let i = 0; i < nPx; i++) {
        const p = i * 4;
        const v = maskBytes[p];
        if (v < 32) {
          d[p] = 244; d[p + 1] = 247; d[p + 2] = 250; d[p + 3] = 255;
        } else {
          const code = v < 96 ? 64 : v < 160 ? 128 : v < 224 ? 192 : 255;
          if (targetCode === -1 || code === targetCode) {
            const c = PAL[code];
            d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = 255;
          } else {
            // Softly fade non-selected states into subtle neutral silhouette
            d[p] = 224; d[p + 1] = 230; d[p + 2] = 236; d[p + 3] = 255;
          }
        }
      }
      octx.putImageData(out, 0, 0);
      deltaCache.set(mode, oc);
      return oc;
    }

    function updateOccCaption() {
      const cap = document.getElementById("occ3dCaption");
      const texts = {
        curtain: {
          en: "<strong>Fig. 5 Local Uncovered ROI Accuracy (17,416 unseen voxels):</strong> 3D-Only <strong>70.47%</strong> (12,273) ⇄ DA-OVMap <strong>90.40%</strong> (15,744, <strong>+19.93 pp</strong>) · <strong>3,716 Corrected · 245 New Errors · +3,471 Net</strong>.",
          zh: "<strong>Fig. 5 青岛局部无 2D 观测框选区准确率（17,416 体素，非整街区 mIoU）：</strong>纯 3D <strong>70.47%</strong> ⇄ DA-OVMap <strong>90.40%（+19.93 pp）</strong> · <strong>纠正 3,716 · 新增错误 245 · 净增 +3,471</strong>。",
        },
        delta: {
          en: "<strong>Lossless 4-State Mask (Fig. 5 ROI · 17,416 voxels):</strong> Pixel-exact states from archived pre/post predictions — <strong>3,716 Wrong→Correct</strong>, <strong>245 Correct→Wrong</strong>, <strong>12,028 Correct→Correct</strong>, <strong>1,427 Wrong→Wrong</strong>.",
          zh: "<strong>无损四状态掩码（Fig. 5 局部区 · 17,416 体素）：</strong>由原始补齐前后预测直接生成的逐像素无损掩码 — <strong>错→对 3,716</strong>、<strong>对→错 245</strong>、<strong>对→对 12,028</strong>、<strong>错→错 1,427</strong>。",
        },
        rgb: {
          en: "<strong>Input RGB Closeup (Qingdao Area 4):</strong> Recessed skyscraper facade occluded from aerial 2D views by surrounding towers.",
          zh: "<strong>原始 RGB 局部特写（青岛 Area 4）：</strong>被邻近高层建筑遮挡、缺乏二维观测的凹陷立面区域。",
        },
        gt: {
          en: "<strong>Ground Truth Reference:</strong> Benchmark labels confirming the recessed facade belongs to Building (orange).",
          zh: "<strong>真实标注参考（GT）：</strong>人工标注核对可见该凹陷立面属于建筑（橙色）。",
        },
      };
      cap.innerHTML = texts[occState.step][lang];
    }

    function renderOcc() {
      const rect = cv.getBoundingClientRect();
      const logW = Math.max(240, Math.round(rect.width || 620));
      const logH = Math.max(240, Math.round(rect.height || 500));
      const { ctx, W, H } = setupHiDPICanvas(cv, logW, logH);

      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(0, 0, W, H);

      const vp = cv.parentElement;
      const hudTop = vp && vp.querySelector(".hud-tl");
      const hudBot = vp && vp.querySelector(".hud-bl");
      const isDocked = hudTop ? getComputedStyle(hudTop).position !== "absolute" : false;
      const topPad = isDocked ? 10 : (hudTop ? Math.max(56, hudTop.offsetHeight + 18) : (occState.step === "delta" ? 96 : 56));
      const padB = isDocked ? 10 : (hudBot ? Math.max(66, hudBot.offsetHeight + 18) : 78);
      const drawContained = (im) => {
        if (!im || !(im.naturalWidth || im.width)) return null;
        const iw = im.naturalWidth || im.width;
        const ih = im.naturalHeight || im.height;
        const padX = isDocked ? 8 : 12;
        const aw = Math.max(140, W - padX * 2), ah = Math.max(140, H - topPad - padB);
        const s = Math.min(aw / iw, ah / ih);
        const dw = Math.round(iw * s), dh = Math.round(ih * s);
        const dx = Math.round((W - dw) * 0.5), dy = Math.round(topPad + (ah - dh) * 0.5);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(im, dx, dy, dw, dh);
        return { dx, dy, dw, dh };
      };

      if (occState.step === "curtain") {
        const imA = imgs.A, imW = imgs.W;
        if (imA && imW) {
          const box = drawContained(imW);
          const sx = Math.round(W * occState.split);
          ctx.save(); ctx.beginPath(); ctx.rect(0, 0, sx, H); ctx.clip();
          drawContained(imA);
          ctx.restore();

          const lineTop = isDocked ? 8 : Math.max(44, topPad - 6);
          const lineBot = isDocked ? H - 8 : H - Math.max(58, padB - 6);
          ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(sx, lineTop); ctx.lineTo(sx, lineBot); ctx.stroke();
          ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(sx, lineTop); ctx.lineTo(sx, lineBot); ctx.stroke();

          const ky = (lineTop + lineBot) * 0.5;
          ctx.fillStyle = "#2dd4bf"; ctx.beginPath(); ctx.arc(sx, ky, 15, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.2; ctx.stroke();
          ctx.fillStyle = "#04201d"; ctx.font = "700 13px sans-serif"; ctx.textAlign = "center";
          ctx.fillText("⇆", sx, ky + 4.5); ctx.textAlign = "left";

          const compactBadge = W < 490;
          const ty = box ? Math.max(lineTop + 6, box.dy + 8) : lineTop + 8;
          ctx.font = compactBadge ? "700 10.2px 'Segoe UI', 'PingFang SC', sans-serif" : "700 11px 'Segoe UI', 'PingFang SC', sans-serif";
          const lTxt = compactBadge
            ? (lang === "zh" ? "纯 3D · 70.5%" : "3D-Only · 70.5%")
            : (lang === "zh" ? "纯 3D 局部准确率 · 70.47%" : "3D-Only ROI Acc · 70.47%");
          const lw = ctx.measureText(lTxt).width + 14;
          rrect(ctx, 10, ty, lw, 23, 6);
          ctx.fillStyle = "rgba(180, 42, 38, 0.90)"; ctx.fill();
          ctx.fillStyle = "#fff"; ctx.fillText(lTxt, 17, ty + 15);

          const rTxt = compactBadge
            ? (lang === "zh" ? "DA-OVMap · 90.4%" : "DA-OVMap · 90.4%")
            : (lang === "zh" ? "DA-OVMap 局部准确率 · 90.40% (+19.93pp)" : "DA-OVMap ROI Acc · 90.40% (+19.93 pp)");
          const rw = ctx.measureText(rTxt).width + 14;
          rrect(ctx, W - rw - 10, ty, rw, 23, 6);
          ctx.fillStyle = "rgba(13, 148, 136, 0.92)"; ctx.fill();
          ctx.fillStyle = "#fff"; ctx.fillText(rTxt, W - rw - 3, ty + 15);
        }
      } else if (occState.step === "delta") {
        if (imgs.delta) {
          drawContained(getFilteredDeltaCanvas(imgs.delta, occState.deltaFilter));
        }
      } else {
        drawContained(imgs[occState.step === "rgb" ? "rgb" : "gt"]);
      }
    }

    function setOccStep(step) {
      cancelAnimationFrame(occState.animRaf);
      occState.step = step;
      document.querySelectorAll("#occStepGroup .chip-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.ostep === step);
      });
      filterBar.classList.toggle("hidden", step !== "delta");
      cv.style.cursor = step === "curtain" ? "ew-resize" : "default";
      updateOccCaption();
      renderOcc();
    }

    const updateSplitFromPtr = (e) => {
      const r = cv.getBoundingClientRect();
      occState.split = Math.max(0.06, Math.min(0.94, (e.clientX - r.left) / r.width));
      renderOcc();
    };
    cv.addEventListener("pointerdown", (e) => {
      if (occState.step !== "curtain") return;
      cancelAnimationFrame(occState.animRaf);
      occState.dragging = true;
      cv.setPointerCapture(e.pointerId);
      updateSplitFromPtr(e);
    });
    cv.addEventListener("pointermove", (e) => { if (occState.dragging) updateSplitFromPtr(e); });
    cv.addEventListener("pointerup", () => { occState.dragging = false; });

    document.getElementById("occStepGroup").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-ostep]");
      if (b) setOccStep(b.dataset.ostep);
    });

    filterBar.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-df]");
      if (!b) return;
      occState.deltaFilter = b.dataset.df;
      filterBar.querySelectorAll(".delta-chip").forEach((x) => x.classList.toggle("active", x === b));
      renderOcc();
    });

    document.getElementById("btnPlayOcc").addEventListener("click", () => {
      setOccStep("curtain");
      const t0 = performance.now();
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / 2400);
        const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        occState.split = 0.90 - ease * 0.78;
        renderOcc();
        if (p < 1) occState.animRaf = requestAnimationFrame(tick);
      };
      occState.animRaf = requestAnimationFrame(tick);
    });

    window.addEventListener("resize", renderOcc);
    if (typeof ResizeObserver !== "undefined") {
      const occRo = new ResizeObserver(() => renderOcc());
      occRo.observe(cv);
    }
    window.updateOccCaption = () => { updateOccCaption(); renderOcc(); };
    setOccStep("curtain");
  }

  // =========================================================================
  // 5B. INTERACTIVE DUAL-TEACHER DISTILLATION SELECTOR (LOCKED TABLE 5)
  // =========================================================================
  const TEACHER_DATA = {
    reg_cls: {
      ubVal: 24.00, ubBld: 28.08, cam13: 13.73, hkVal: 18.42, col: "#38bdf8",
      en: "<strong>Region Class Scores (SAM 2-pooled):</strong> Improves over 1-block training, yet mask pooling smooths out fine facade boundaries (UrbanBIS Building IoU 28.08%, Cambridge 13.73%).",
      zh: "<strong>区域类别分数（SAM 2 掩码池化）：</strong>在 5 个源域街区上可迁移，但掩码池化会平滑立面边界（UrbanBIS 建筑 IoU 28.08%，剑桥 13.73%）。",
    },
    dense_cls: {
      ubVal: 26.16, ubBld: 40.32, cam13: 9.71, hkVal: 19.59, col: "#a78bfa",
      en: "<strong>Dense Class Scores (SegEarth-OV KL):</strong> Sharpens UrbanBIS Building IoU to 40.32% and Hong Kong val to 19.59%, yet transfers poorly to fine-grained 13-class Cambridge (9.71%).",
      zh: "<strong>稠密类别分数（SegEarth-OV KL 蒸馏）：</strong>显著拉升 UrbanBIS 建筑 IoU（40.32%）与香港验证集（19.59%），但迁移至 13 类细粒度剑桥退化至 9.71%。",
    },
    reg_vis: {
      ubVal: 16.67, ubBld: 0.00, cam13: 5.10, hkVal: 5.61, col: "#f87171",
      en: "<strong>Region Visual Features Alone (SAM 2 + OpenCLIP):</strong> Without explicit class-boundary KL supervision, visual alignment alone fails to separate urban buildings reliably (Building IoU 0.00%, Cambridge 5.10%).",
      zh: "<strong>仅区域视觉特征（SAM 2 + OpenCLIP）：</strong>缺乏显式类别边界监督时无法可靠分割城市建筑（UrbanBIS 建筑 IoU 0.00%，剑桥 5.10%）。",
    },
    dual: {
      ubVal: 27.05, ubBld: 41.52, cam13: 21.31, hkVal: 21.26, col: "#2dd4bf",
      en: "<strong>Dense Scores + Region Visual Features (Dual-Teacher, Ours):</strong> Combines sharp class boundaries with open-vocabulary visual geometry — best 3D-only transfer across all 4 metrics (+11.60 pp on Cambridge over dense scores alone).",
      zh: "<strong>稠密分数 + 区域视觉特征（双教师联合，本文）：</strong>兼顾清晰语义边界与开放词汇视觉表征 — 4 项纯 3D 跨城指标全部最优（剑桥较单稠密分数提升 +11.60 pp）。",
    },
  };
  let curTeacher = "dual";

  function initTeacherSelector() {
    function renderTeacher() {
      const d = TEACHER_DATA[curTeacher];
      document.getElementById("teacherCaption").innerHTML = d[lang];
      const rows = [
        [lang === "zh" ? "UrbanBIS 验证集 (6 类)" : "UrbanBIS Val (6-cls)", d.ubVal, 45],
        [lang === "zh" ? "UrbanBIS 建筑 IoU" : "UrbanBIS Building IoU", d.ubBld, 45],
        [lang === "zh" ? "Cambridge (13 类)" : "Cambridge (13-cls)", d.cam13, 45],
        [lang === "zh" ? "Hong Kong 验证集 (7 类)" : "Hong Kong Val (7-cls)", d.hkVal, 45],
      ];
      document.getElementById("teacherBars").innerHTML = rows
        .map(
          ([lbl, val, maxV]) => `<div class="t-metric">
            <div class="t-metric-head"><span>${lbl}</span><strong style="color:${d.col}">${val.toFixed(2)}%</strong></div>
            <div class="mb-track"><div class="mb-fill" style="width:${Math.min(100, (val / maxV) * 100).toFixed(1)}%;background:${d.col}"></div></div>
          </div>`
        )
        .join("");
    }
    document.getElementById("teacherGroup").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-tc]");
      if (!b) return;
      curTeacher = b.dataset.tc;
      document.querySelectorAll("#teacherGroup .chip-btn").forEach((x) => x.classList.toggle("active", x === b));
      renderTeacher();
    });
    window.renderTeacher = renderTeacher;
    renderTeacher();
  }

  // =========================================================================
  // 5C. PRECISION LiDAR OCCLUSION CROSS-SECTION + LIVE GAUSSIAN DECAY TELEMETRY
  // =========================================================================
  const canyonState = { d: 1.8, dragging: false, visible: true };

  function initCanyon() {
    const cv = document.getElementById("canyonCanvas");
    const sl = document.getElementById("canyonSlider");
    const LOG_W = 620, LOG_H = 390;

    const rimX = 148, farX = 568;
    const xToD = (x) => ((x - rimX) / (farX - rimX)) * 35.0;
    const dToX = (d) => rimX + (d / 35.0) * (farX - rimX);

    function makeRng(seed) {
      let s = seed >>> 0;
      return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    }
    const rng = makeRng(20261225);

    const treePts = [];
    for (let i = 0; i < 82; i++) {
      const ang = rng() * Math.PI * 2, rad = Math.sqrt(rng());
      const cx = 114 + Math.cos(ang) * 28 * rad + (rng() - 0.5) * 6;
      const cy = 190 + Math.sin(ang) * 19 * rad + (rng() - 0.5) * 4;
      treePts.push({ x: cx, y: cy, r: 1.5 + rng() * 2.1, sunlit: cy < 192 || cx < 118, hue: rng() });
    }
    const shadowVox = [];
    for (let i = 0; i < 150; i++) {
      shadowVox.push({ x: 156 + rng() * 416, y: 100 + rng() * 118, r: 1.0 + rng() * 1.4, a: 0.14 + rng() * 0.24 });
    }

    const setD = (val) => {
      canyonState.d = Math.max(0.5, Math.min(35.0, val));
      sl.value = canyonState.d.toFixed(1);
      document.querySelectorAll("button[data-cd]").forEach((b) => {
        b.classList.toggle("active", Math.abs(parseFloat(b.dataset.cd) - canyonState.d) < 0.9);
      });
      updateCanyonCaption();
    };

    cv.addEventListener("pointerdown", (e) => {
      canyonState.dragging = true; cv.setPointerCapture(e.pointerId);
      const r = cv.getBoundingClientRect();
      setD(xToD(((e.clientX - r.left) / r.width) * LOG_W));
    });
    cv.addEventListener("pointermove", (e) => {
      if (!canyonState.dragging) return;
      const r = cv.getBoundingClientRect();
      setD(xToD(((e.clientX - r.left) / r.width) * LOG_W));
    });
    cv.addEventListener("pointerup", () => (canyonState.dragging = false));
    sl.addEventListener("input", () => setD(parseFloat(sl.value)));
    document.querySelectorAll("button[data-cd]").forEach((b) => b.addEventListener("click", () => setD(parseFloat(b.dataset.cd))));

    function updateCanyonCaption() {
      const d = canyonState.d;
      const g = 0.15 * (1 + Math.exp(-Math.pow(d / 20.0, 2)));
      document.getElementById("canyonDistBadge").textContent = `d = ${d.toFixed(1)} m · γ = ${(g * 100).toFixed(1)}%`;
      const cap = document.getElementById("canyonCaption");
      if (d < 10) {
        cap.innerHTML =
          lang === "zh"
            ? `<strong>近遮挡边缘（d = ${d.toFixed(1)} m，Eq. 14 UrbanBIS 参数 b=0.15, σ=20m）：</strong>最近可见体素 u*(v) 位于同一建筑立面 → 权重保持高位 <strong>γ = ${(g * 100).toFixed(1)}%</strong>（Table 6 实测 d&lt;2m 较固定低权提升 +1.59 pp）。`
            : `<strong>Near Occlusion Rim (d = ${d.toFixed(1)} m, Eq. 14 b=0.15, σ=20 m):</strong> Nearest covered voxel u*(v) lies on the same facade → higher <strong>γ = ${(g * 100).toFixed(1)}%</strong> corrects local 3D errors (+1.59 pp vs. fixed low b in Table 6).`;
      } else if (d < 20) {
        cap.innerHTML =
          lang === "zh"
            ? `<strong>遮挡过渡区（d = ${d.toFixed(1)} m）：</strong>随距离增大邻域语义相关性减弱 → 权重沿高斯曲线衰减至 <strong>γ = ${(g * 100).toFixed(1)}%</strong>，逐步由 3D 学生主导。`
            : `<strong>Mid-Shadow Transition (d = ${d.toFixed(1)} m):</strong> As distance grows, neighbor correlation decreases → weight decays smoothly to <strong>γ = ${(g * 100).toFixed(1)}%</strong>, shifting reliance to the 3D student.`;
      } else {
        cap.innerHTML =
          lang === "zh"
            ? `<strong>深峡谷遮挡（d = ${d.toFixed(1)} m）：</strong>最近可见点 u*(v) 跨越至外部树冠；权重衰减至 <strong>γ = ${(g * 100).toFixed(1)}%</strong>（Table 6 实测 d≥15m 较固定高权提升 +1.58 pp）。注意适用边界：若整类失去全部 2D 观测，残余基线权重 b 会引入跨类噪声（Table 6：−7.95 pp）。`
            : `<strong>Deep Canyon Occlusion (d = ${d.toFixed(1)} m):</strong> Nearest visible voxel u*(v) belongs to a different object (tree); decaying to <strong>γ = ${(g * 100).toFixed(1)}%</strong> reduces leakage (+1.58 pp vs. fixed high 2b in Table 6). Note boundary condition: when an entire class loses all 2D observations, nonzero baseline b leaks other classes (−7.95 pp).`;
      }
    }
    window.updateCanyonCaption = updateCanyonCaption;
    updateCanyonCaption();

    let rafId = 0;
    function drawCanyon(ts) {
      rafId = 0;
      if (!canyonState.visible) return;
      const { ctx, W, H } = setupHiDPICanvas(cv, LOG_W, LOG_H);
      const now = (ts || performance.now()) / 1000;
      const d = canyonState.d;
      const gamma = 0.15 * (1 + Math.exp(-Math.pow(d / 20.0, 2)));
      const relStr = Math.exp(-Math.pow(d / 20.0, 2));
      const crossObj = d >= 18.0;
      const qx = dToX(d), qy = 172, groundY = 224;

      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, "#08101c"); bgGrad.addColorStop(0.65, "#0b1523"); bgGrad.addColorStop(1, "#09111c");
      ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = "rgba(56, 189, 248, 0.045)"; ctx.lineWidth = 1;
      for (let gx = 20; gx < W; gx += 24) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, groundY); ctx.stroke(); }
      for (let gy = 20; gy < groundY; gy += 24) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

      const camX = 74, camY = 24;
      const frustumGrad = ctx.createLinearGradient(camX, camY, 155, groundY);
      frustumGrad.addColorStop(0, "rgba(251, 191, 36, 0.24)");
      frustumGrad.addColorStop(0.65, "rgba(45, 212, 191, 0.09)");
      frustumGrad.addColorStop(1, "rgba(45, 212, 191, 0.02)");
      ctx.fillStyle = frustumGrad;
      ctx.beginPath(); ctx.moveTo(camX, camY + 6); ctx.lineTo(22, groundY); ctx.lineTo(rimX, groundY); ctx.lineTo(rimX, 74); ctx.closePath(); ctx.fill();

      ctx.save(); ctx.strokeStyle = "rgba(251, 191, 36, 0.42)"; ctx.lineWidth = 1.25; ctx.setLineDash([4, 4]);
      [34, 88, rimX, 270, 420, 560].forEach((tx) => {
        ctx.beginPath(); ctx.moveTo(camX, camY + 6); ctx.lineTo(tx, tx > rimX ? 74 : tx < 80 ? 74 : 172); ctx.stroke();
      });
      ctx.restore();

      ctx.save();
      ctx.fillStyle = "rgba(251,191,36,0.16)"; ctx.beginPath(); ctx.arc(camX, camY, 13 + 2 * Math.sin(now * 3), 0, Math.PI * 2); ctx.fill();
      rrect(ctx, camX - 11, camY - 6, 22, 12, 4); ctx.fillStyle = "#1e293b"; ctx.fill(); ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = "#fbbf24"; ctx.beginPath(); ctx.arc(camX, camY, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fde68a"; ctx.font = "700 11px 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif";
      ctx.fillText(lang === "zh" ? "虚拟 2D 相机（最多 68 个正交视角）" : "Virtual 2D Camera (Up to 68 Orthographic Views)", camX + 18, camY + 4);
      ctx.restore();

      const towerGrad = ctx.createLinearGradient(22, 74, 96, groundY);
      towerGrad.addColorStop(0, "#b85d28"); towerGrad.addColorStop(1, "#6f3314");
      ctx.fillStyle = towerGrad; ctx.fillRect(22, 74, 72, groundY - 74);
      ctx.strokeStyle = "rgba(251, 191, 146, 0.35)"; ctx.lineWidth = 1; ctx.strokeRect(22, 74, 72, groundY - 74);

      for (let fy = 90; fy < groundY - 12; fy += 20) {
        for (let fx = 30; fx < 84; fx += 15) {
          ctx.fillStyle = "rgba(15, 28, 44, 0.58)"; ctx.fillRect(fx, fy, 9, 11);
          ctx.fillStyle = "rgba(56, 189, 248, 0.22)"; ctx.fillRect(fx, fy, 9, 2.5);
        }
      }

      const rimWallGrad = ctx.createLinearGradient(94, 74, rimX, 168);
      rimWallGrad.addColorStop(0, "#9e4d21"); rimWallGrad.addColorStop(1, "#4c2614");
      ctx.fillStyle = rimWallGrad; ctx.fillRect(94, 74, rimX - 94, 90);
      for (let fy = 90; fy < 156; fy += 20) {
        for (let fx = 102; fx < 140; fx += 16) { ctx.fillStyle = "rgba(15, 28, 44, 0.52)"; ctx.fillRect(fx, fy, 10, 11); }
      }

      ctx.strokeStyle = "#6d4c33"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(116, 200); ctx.lineTo(116, groundY); ctx.stroke();
      ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(116, 206); ctx.lineTo(106, 194); ctx.moveTo(116, 204); ctx.lineTo(128, 192); ctx.stroke();

      const treeGlow = ctx.createRadialGradient(115, 190, 6, 115, 190, 34);
      treeGlow.addColorStop(0, "rgba(52, 211, 153, 0.34)"); treeGlow.addColorStop(1, "rgba(16, 185, 129, 0.0)");
      ctx.fillStyle = treeGlow; ctx.beginPath(); ctx.arc(115, 190, 34, 0, Math.PI * 2); ctx.fill();

      treePts.forEach((pt) => {
        ctx.fillStyle = pt.sunlit ? (pt.hue > 0.5 ? "rgba(74, 222, 128, 0.85)" : "rgba(45, 212, 191, 0.78)") : "rgba(22, 163, 74, 0.65)";
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
      });

      const roofGrad = ctx.createLinearGradient(22, 64, 588, 82);
      roofGrad.addColorStop(0, "#d97736"); roofGrad.addColorStop(0.24, "#9a4b20"); roofGrad.addColorStop(1, "#334155");
      ctx.fillStyle = roofGrad; ctx.fillRect(22, 66, 566, 18);
      ctx.strokeStyle = "#2dd4bf"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(22, 66); ctx.lineTo(588, 66); ctx.stroke();

      const shadowGrad = ctx.createLinearGradient(rimX, 84, 588, 84);
      shadowGrad.addColorStop(0, "rgba(180, 62, 42, 0.16)"); shadowGrad.addColorStop(0.45, "rgba(120, 42, 34, 0.12)"); shadowGrad.addColorStop(1, "rgba(48, 22, 28, 0.22)");
      ctx.fillStyle = shadowGrad; ctx.fillRect(rimX, 84, 588 - rimX, groundY - 84);

      ctx.save(); ctx.beginPath(); ctx.rect(rimX, 84, 588 - rimX, groundY - 84); ctx.clip();
      ctx.strokeStyle = "rgba(248, 113, 113, 0.065)"; ctx.lineWidth = 1;
      for (let hx = rimX - 150; hx < 620; hx += 14) { ctx.beginPath(); ctx.moveTo(hx, 84); ctx.lineTo(hx + 140, groundY); ctx.stroke(); }
      ctx.strokeStyle = "rgba(235, 134, 68, 0.16)";
      for (let rx = rimX + 26; rx < 568; rx += 38) { for (let ry = 104; ry < groundY - 14; ry += 26) ctx.strokeRect(rx, ry, 22, 14); }
      shadowVox.forEach((p) => { ctx.fillStyle = `rgba(248, 130, 88, ${p.a.toFixed(2)})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); });
      ctx.restore();

      ctx.strokeStyle = "#2dd4bf"; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(rimX, 84); ctx.lineTo(rimX, groundY); ctx.stroke();
      for (let vy = 90; vy < groundY - 4; vy += 9) { ctx.fillStyle = vy > 166 ? "#4ade80" : "#2dd4bf"; ctx.beginPath(); ctx.arc(rimX, vy, 2.2, 0, Math.PI * 2); ctx.fill(); }

      ctx.font = "700 10.8px 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif";
      ctx.fillStyle = "#fff"; ctx.fillText(lang === "zh" ? "可见建筑墙 V+" : "Visible Wall V+", 28, 86);
      ctx.fillStyle = "#86efac"; ctx.fillText(lang === "zh" ? "街边树冠" : "Edge Tree", 94, 164);
      ctx.fillStyle = "#e2e8f0"; ctx.fillText(lang === "zh" ? "高层挑檐 / 邻楼遮挡面（阻断 2D 视线）" : "Occluding Overhang / Adjacent Tower (Blocks 2D Views)", 215, 78.5);
      ctx.fillStyle = "rgba(252, 165, 165, 0.88)"; ctx.fillText(lang === "zh" ? "无 2D 观测深遮挡峡谷（仅 3D 体素 V−）" : "Occluded Urban Canyon (Zero 2D Views · 3D Voxels V−)", 236, 102);

      const srcY = crossObj ? 190 : 142;
      const srcColor = crossObj ? "#f87171" : "#2dd4bf";
      const pulse = 0.72 + 0.28 * Math.sin(now * 4.5);
      ctx.fillStyle = crossObj ? `rgba(248,113,113,${(0.24 * pulse).toFixed(2)})` : `rgba(45,212,191,${(0.28 * pulse).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(rimX, srcY, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = crossObj ? "#4ade80" : "#eb8644"; ctx.beginPath(); ctx.arc(rimX, srcY, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.6; ctx.stroke();

      ctx.save();
      const beamAlpha = 0.28 + 0.72 * relStr;
      ctx.strokeStyle = crossObj ? `rgba(248, 113, 113, ${beamAlpha.toFixed(2)})` : `rgba(45, 212, 191, ${beamAlpha.toFixed(2)})`;
      ctx.lineWidth = 1.6 + 4.4 * relStr; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -now * (14 + 28 * relStr);
      ctx.beginPath(); ctx.moveTo(rimX, srcY); ctx.lineTo(qx, qy); ctx.stroke();
      ctx.restore();

      const midX = Math.max(rimX + 54, Math.min((rimX + qx) / 2, W - 115));
      const midY = (srcY + qy) / 2 - 22;
      const beamLbl = crossObj
        ? (lang === "zh" ? `d = ${d.toFixed(1)} m · 跨物体树冠` : `d = ${d.toFixed(1)} m · Cross-Obj Tree`)
        : (lang === "zh" ? `d = ${d.toFixed(1)} m · 同墙近邻` : `d = ${d.toFixed(1)} m · Same Wall`);
      ctx.font = "700 10.5px ui-monospace, 'Segoe UI', 'PingFang SC', sans-serif";
      const bw = ctx.measureText(beamLbl).width + 16;
      rrect(ctx, midX - bw / 2, midY - 10, bw, 20, 6);
      ctx.fillStyle = "rgba(8, 14, 24, 0.92)"; ctx.fill();
      ctx.strokeStyle = srcColor; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.fillStyle = crossObj ? "#fca5a5" : "#5eead4"; ctx.textAlign = "center"; ctx.fillText(beamLbl, midX, midY + 3.8); ctx.textAlign = "left";

      ctx.strokeStyle = "rgba(251, 191, 36, 0.35)"; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(qx, qy + 13); ctx.lineTo(qx, groundY); ctx.stroke(); ctx.setLineDash([]);

      const shieldRad = 21 + 11 * (1 - relStr) + 2.5 * pulse;
      const shieldGrad = ctx.createRadialGradient(qx, qy, 8, qx, qy, shieldRad);
      shieldGrad.addColorStop(0, `rgba(56, 189, 248, ${(0.20 + 0.28 * (1 - relStr)).toFixed(2)})`);
      shieldGrad.addColorStop(1, "rgba(56, 189, 248, 0.0)");
      ctx.fillStyle = shieldGrad; ctx.beginPath(); ctx.arc(qx, qy, shieldRad, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(56, 189, 248, ${(0.45 + 0.5 * (1 - relStr)).toFixed(2)})`; ctx.lineWidth = 1.6 + 1.2 * (1 - relStr);
      ctx.beginPath(); ctx.arc(qx, qy, 17 + 4 * (1 - relStr), 0, Math.PI * 2); ctx.stroke();

      ctx.fillStyle = "#eb8644"; ctx.beginPath(); ctx.arc(qx, qy, 11.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "700 10.5px ui-monospace, Consolas, monospace"; ctx.textAlign = "center"; ctx.fillText("v", qx, qy + 3.8);
      ctx.fillStyle = "rgba(255,255,255,0.68)"; ctx.font = "700 10px sans-serif";
      ctx.fillText("‹", qx - 16, qy + 3.5); ctx.fillText("›", qx + 16, qy + 3.5); ctx.textAlign = "left";

      ctx.fillStyle = "#142030"; ctx.fillRect(0, groundY, W, 28);
      ctx.strokeStyle = "rgba(148, 184, 212, 0.22)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, groundY); ctx.lineTo(W, groundY); ctx.stroke();
      ctx.fillStyle = crossObj ? "rgba(248,113,113,0.75)" : "rgba(45,212,191,0.85)"; ctx.fillRect(rimX, groundY, qx - rimX, 3.5);

      ctx.font = "600 9.8px ui-monospace, Consolas, monospace"; ctx.textAlign = "center";
      for (let m = 0; m <= 35; m += 1) {
        const tx = dToX(m), major = m % 5 === 0;
        ctx.strokeStyle = major ? "rgba(148,184,212,0.55)" : "rgba(148,184,212,0.20)";
        ctx.beginPath(); ctx.moveTo(tx, groundY); ctx.lineTo(tx, groundY + (major ? 8 : 4)); ctx.stroke();
        if (major) { ctx.fillStyle = "#94a3b8"; ctx.fillText(`${m}m`, tx, groundY + 19); }
      }
      ctx.textAlign = "left"; ctx.fillStyle = "#5eead4"; ctx.font = "700 9.8px 'Segoe UI', 'PingFang SC', sans-serif";
      ctx.fillText(lang === "zh" ? "← 拖动点 v" : "← Drag v", 20, groundY + 18);

      const p1x = 12, p1y = 260, p1w = 294, p1h = 122;
      rrect(ctx, p1x, p1y, p1w, p1h, 9); ctx.fillStyle = "#0d1725"; ctx.fill(); ctx.strokeStyle = "rgba(148,184,212,0.18)"; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = "#cbd5e1"; ctx.font = "700 10.6px 'Segoe UI', 'PingFang SC', sans-serif";
      ctx.fillText(lang === "zh" ? "高斯衰减曲线  γ(d) = 0.15(1 + e^{-(d/20)²})" : "Gaussian Decay  γ(d) = 0.15(1 + e^{-(d/20)²})", p1x + 10, p1y + 17);

      const gx0 = p1x + 36, gx1 = p1x + p1w - 14, gy0 = p1y + 28, gy1 = p1y + p1h - 22;
      const mapGX = (dm) => gx0 + (dm / 35) * (gx1 - gx0);
      const mapGY = (gv) => gy1 - ((gv - 0.12) / (0.33 - 0.12)) * (gy1 - gy0);

      ctx.font = "600 9px ui-monospace, Consolas, monospace";
      [0.15, 0.225, 0.30].forEach((gv) => {
        const y = mapGY(gv);
        ctx.strokeStyle = gv === 0.30 ? "rgba(248,113,113,0.38)" : "rgba(148,184,212,0.12)";
        ctx.setLineDash(gv === 0.30 ? [4, 3] : []);
        ctx.beginPath(); ctx.moveTo(gx0, y); ctx.lineTo(gx1, y); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = gv === 0.30 ? "#fca5a5" : "#64748b"; ctx.textAlign = "right"; ctx.fillText(`${Math.round(gv * 100)}%`, gx0 - 5, y + 3);
      });
      ctx.textAlign = "left";

      const sx20 = mapGX(20);
      ctx.strokeStyle = "rgba(251,191,36,0.28)"; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(sx20, gy0); ctx.lineTo(sx20, gy1); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "#fbbf24"; ctx.font = "600 8.8px ui-monospace, Consolas, monospace"; ctx.fillText("σ=20m", sx20 + 3, gy0 + 8);
      ctx.fillStyle = "rgba(252,165,165,0.85)"; ctx.fillText(lang === "zh" ? "固定高权 30%" : "Fixed 30%", gx1 - 54, mapGY(0.30) - 3);

      const areaGrad = ctx.createLinearGradient(0, gy0, 0, gy1);
      areaGrad.addColorStop(0, "rgba(45, 212, 191, 0.28)"); areaGrad.addColorStop(1, "rgba(45, 212, 191, 0.02)");
      ctx.fillStyle = areaGrad; ctx.beginPath(); ctx.moveTo(gx0, gy1);
      for (let dm = 0; dm <= 35; dm += 0.5) ctx.lineTo(mapGX(dm), mapGY(0.15 * (1 + Math.exp(-Math.pow(dm / 20, 2)))));
      ctx.lineTo(gx1, gy1); ctx.closePath(); ctx.fill();

      ctx.strokeStyle = "#2dd4bf"; ctx.lineWidth = 2.2; ctx.beginPath();
      for (let dm = 0; dm <= 35; dm += 0.5) {
        const gVal = 0.15 * (1 + Math.exp(-Math.pow(dm / 20, 2)));
        if (dm === 0) ctx.moveTo(mapGX(dm), mapGY(gVal)); else ctx.lineTo(mapGX(dm), mapGY(gVal));
      }
      ctx.stroke();

      const cxCur = mapGX(d), cyCur = mapGY(gamma);
      ctx.strokeStyle = "rgba(45,212,191,0.55)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cxCur, cyCur); ctx.lineTo(cxCur, gy1); ctx.stroke();
      ctx.fillStyle = "rgba(45,212,191,0.28)"; ctx.beginPath(); ctx.arc(cxCur, cyCur, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2dd4bf"; ctx.beginPath(); ctx.arc(cxCur, cyCur, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.4; ctx.stroke();

      const gTxt = `${(gamma * 100).toFixed(1)}%`;
      ctx.font = "700 9.5px ui-monospace, Consolas, monospace";
      const gtw = ctx.measureText(gTxt).width + 8;
      const pillGx = cxCur > gx1 - 62 ? cxCur - gtw - 7 : cxCur + 8;
      const pillGy = Math.max(gy0 + 2, Math.min(gy1 - 16, cyCur - 16));
      rrect(ctx, pillGx, pillGy, gtw, 14, 4); ctx.fillStyle = "rgba(8, 16, 28, 0.90)"; ctx.fill();
      ctx.strokeStyle = "rgba(45, 212, 191, 0.45)"; ctx.lineWidth = 0.9; ctx.stroke();
      ctx.fillStyle = "#5eead4"; ctx.fillText(gTxt, pillGx + 4, pillGy + 10.2);

      ctx.fillStyle = "#64748b"; ctx.font = "600 9px ui-monospace, Consolas, monospace"; ctx.textAlign = "center";
      [0, 10, 20, 35].forEach((dm) => ctx.fillText(`${dm}m`, mapGX(dm), gy1 + 12)); ctx.textAlign = "left";

      const p2x = 314, p2y = 260, p2w = 294, p2h = 122;
      rrect(ctx, p2x, p2y, p2w, p2h, 9); ctx.fillStyle = "#0d1725"; ctx.fill(); ctx.strokeStyle = "rgba(148,184,212,0.18)"; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = "#cbd5e1"; ctx.font = "700 10.6px 'Segoe UI', 'PingFang SC', sans-serif";
      ctx.fillText(lang === "zh" ? "融合权重与决策对比" : "Fusion Weights & Behavior", p2x + 10, p2y + 17);

      ctx.font = "700 9.6px ui-monospace, Consolas, monospace"; ctx.textAlign = "right";
      const s2d = `2D ${(100 * gamma).toFixed(1)}%`, s3d = `3D ${(100 * (1 - gamma)).toFixed(1)}%`;
      ctx.fillStyle = crossObj ? "#fca5a5" : "#5eead4"; ctx.fillText(s2d, p2x + p2w - 10, p2y + 17);
      const w2dTxt = ctx.measureText(s2d).width;
      ctx.fillStyle = "#64748b"; ctx.fillText("·", p2x + p2w - 15 - w2dTxt, p2y + 17);
      ctx.fillStyle = "#7dd3fc"; ctx.fillText(s3d, p2x + p2w - 23 - w2dTxt, p2y + 17); ctx.textAlign = "left";

      const barX = p2x + 10, barY = p2y + 27, barW = p2w - 20, barH = 19, w3d = barW * (1 - gamma);
      rrect(ctx, barX, barY, barW, barH, 5); ctx.fillStyle = "#162436"; ctx.fill();
      ctx.save(); rrect(ctx, barX, barY, barW, barH, 5); ctx.clip();
      ctx.fillStyle = "#0284c7"; ctx.fillRect(barX, barY, w3d, barH);
      ctx.fillStyle = crossObj ? "#ef4444" : "#14b8a6"; ctx.fillRect(barX + w3d + 1.5, barY, barW - w3d - 1.5, barH);
      ctx.restore();

      ctx.font = "700 9.8px ui-monospace, Consolas, monospace"; ctx.fillStyle = "#fff";
      ctx.fillText(lang === "zh" ? "3D 学生权重 (1−γ)" : "3D Student (1−γ)", barX + 8, barY + 13);
      ctx.textAlign = "right"; ctx.fillText("2D", barX + barW - 7, barY + 13); ctx.textAlign = "left";

      const drawVerdictRow = (ry, leftLbl, badgeTxt, ok) => {
        rrect(ctx, p2x + 10, ry, p2w - 20, 28, 6);
        ctx.fillStyle = ok ? "rgba(45, 212, 191, 0.10)" : "rgba(248, 113, 113, 0.10)"; ctx.fill();
        ctx.strokeStyle = ok ? "rgba(45, 212, 191, 0.36)" : "rgba(248, 113, 113, 0.32)"; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = "#cbd5e1"; ctx.font = "600 10.5px 'Segoe UI', 'PingFang SC', sans-serif"; ctx.fillText(leftLbl, p2x + 18, ry + 18);
        ctx.font = "700 10.5px 'Segoe UI', 'PingFang SC', sans-serif";
        const tw = ctx.measureText(badgeTxt).width + 14;
        rrect(ctx, p2x + p2w - 16 - tw, ry + 5, tw, 18, 5);
        ctx.fillStyle = ok ? "#0f766e" : "#991b1b"; ctx.fill();
        ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.fillText(badgeTxt, p2x + p2w - 16 - tw / 2, ry + 17.5); ctx.textAlign = "left";
      };

      if (d < 10) {
        drawVerdictRow(p2y + 54, lang === "zh" ? "纯 3D 预测 (γ=0%)" : "3D-Only (γ=0%)", lang === "zh" ? "暗部误判: 植被 ✗" : "Shadow Err: Veg ✗", false);
        drawVerdictRow(p2y + 87, `DA-OVMap (${(gamma * 100).toFixed(1)}%)`, lang === "zh" ? "同墙纠偏: 建筑 ✓" : "Wall Fixed: Bld ✓", true);
      } else if (d < 20) {
        drawVerdictRow(p2y + 54, lang === "zh" ? "固定高权 (γ=30%)" : "Fixed High (γ=30%)", lang === "zh" ? "跨区偏移风险 !" : "Drift Risk !", false);
        drawVerdictRow(p2y + 87, `DA-OVMap (${(gamma * 100).toFixed(1)}%)`, lang === "zh" ? "平滑过渡: 建筑 ✓" : "Balanced: Bld ✓", true);
      } else {
        drawVerdictRow(p2y + 54, lang === "zh" ? "固定高权 (γ=30%)" : "Fixed High (γ=30%)", lang === "zh" ? "跨物泄漏: 植被 ✗" : "Tree Leak: Veg ✗", false);
        drawVerdictRow(p2y + 87, `DA-OVMap (${(gamma * 100).toFixed(1)}%)`, lang === "zh" ? "3D 主导: 建筑 ✓" : "3D Dominant: Bld ✓", true);
      }
      rafId = requestAnimationFrame(drawCanyon);
    }

    observeVisibility(cv, (vis) => {
      canyonState.visible = vis;
      if (vis && !rafId) rafId = requestAnimationFrame(drawCanyon);
    });
    rafId = requestAnimationFrame(drawCanyon);
  }

  // =========================================================================
  // 6. STAGE 3: 84K MIT PROCEDURAL 3D + CONTROLLED VARIABLE TOGGLE + TABLE 7
  // =========================================================================
  let densViewer = null;
  let densCloud = null;
  const densState = { rho: 20, ctrl: "full", sweep: false, sweepRaf: 0 };

  function projectPointsToCanvas(canvas, cloud, frac, gM, zeroOverwrite, topTagText) {
    const LOG_W = 300, LOG_H = 248;
    const { ctx, W, H } = setupHiDPICanvas(canvas, LOG_W, LOG_H);
    ctx.fillStyle = "#101824";
    ctx.fillRect(0, 0, W, H);
    if (!cloud) return { occPct: 0, voidPct: 100, cols: 0, rows: 0 };

    const spanU = 21.5, spanV = 18.0;
    const cols = Math.max(22, Math.round(spanU / gM));
    const rows = Math.max(18, Math.round(spanV / gM));
    const nPix = cols * rows;
    const zbuf = new Float32Array(nPix).fill(-1e9);
    const owner = new Int32Array(nPix).fill(-1);

    const nUse = Math.max(400, Math.floor(cloud.n * frac));
    const pos = cloud.pos, rgb = cloud.rgb;

    const rx = 0.814, rz = 0.581;
    const ux = 0.408, uy = 0.711, uz = -0.572;
    const dx = -0.413, dy = 0.703, dz = 0.578;
    const u0 = -0.84, uSpan = 1.66;
    const v1 = 0.78, vSpan = 1.40;

    for (let i = 0; i < nUse; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      const u = x * rx + z * rz;
      const v = x * ux + y * uy + z * uz;
      const depth = x * dx + y * dy + z * dz;
      const cu = Math.floor(((u - u0) / uSpan) * cols);
      const cvIdx = Math.floor(((v1 - v) / vSpan) * rows);
      if (cu < 0 || cu >= cols || cvIdx < 0 || cvIdx >= rows) continue;
      const idx = cvIdx * cols + cu;
      if (depth > zbuf[idx]) { zbuf[idx] = depth; owner[idx] = i; }
    }

    const finalOwner = new Int32Array(owner);
    if (zeroOverwrite) {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          if (owner[idx] !== -1) continue;
          let bestD = -1e9, bestI = -1;
          for (let dr = -1; dr <= 1; dr++) {
            const nr = r + dr; if (nr < 0 || nr >= rows) continue;
            for (let dc = -1; dc <= 1; dc++) {
              const nc = c + dc; if (nc < 0 || nc >= cols) continue;
              const nidx = nr * cols + nc;
              if (owner[nidx] !== -1 && zbuf[nidx] > bestD) { bestD = zbuf[nidx]; bestI = owner[nidx]; }
            }
          }
          if (bestI !== -1) finalOwner[idx] = bestI;
        }
      }
    }

    const off = document.createElement("canvas");
    off.width = cols; off.height = rows;
    const octx = off.getContext("2d");
    const imgData = octx.createImageData(cols, rows);
    const d = imgData.data;
    let occ = 0;
    for (let i = 0; i < nPix; i++) {
      const p = i * 4, oid = finalOwner[i];
      if (oid === -1) { d[p] = 16; d[p + 1] = 24; d[p + 2] = 36; d[p + 3] = 255; }
      else {
        occ++;
        d[p] = Math.min(255, Math.round(rgb[oid * 3] * 255));
        d[p + 1] = Math.min(255, Math.round(rgb[oid * 3 + 1] * 255));
        d[p + 2] = Math.min(255, Math.round(rgb[oid * 3 + 2] * 255));
        d[p + 3] = 255;
      }
    }
    octx.putImageData(imgData, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, W, H);

    if (topTagText) {
      ctx.font = "700 9.8px ui-monospace, 'Segoe UI', 'PingFang SC', sans-serif";
      const bw = ctx.measureText(topTagText).width + 12;
      rrect(ctx, W - bw - 8, 8, bw, 19, 5);
      ctx.fillStyle = "rgba(8, 16, 26, 0.86)"; ctx.fill();
      ctx.strokeStyle = zeroOverwrite ? "rgba(45, 212, 191, 0.55)" : "rgba(148, 184, 212, 0.35)";
      ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = zeroOverwrite ? "#5eead4" : "#cbd5e1";
      ctx.fillText(topTagText, W - bw - 2, 20.5);
    }

    const occPct = Math.round((occ / nPix) * 100);
    const voidPct = 100 - occPct;
    rrect(ctx, 8, H - 28, W - 16, 21, 6);
    ctx.fillStyle = "rgba(8, 14, 22, 0.86)"; ctx.fill();
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 10.4px ui-monospace, Consolas, monospace";
    ctx.fillText(`${cols}×${rows} px · ${occPct}% filled · ${voidPct}% void`, 14, H - 14);
    return { occPct, voidPct, cols, rows };
  }

  function initDensityStudio() {
    const cv3d = document.getElementById("densCanvas3d");
    densViewer = new window.DA3D.PointCloudViewer3D(cv3d, {
      yaw: -0.62, pitch: 0.78, dist: 2.18, target: [-0.02, 0.04, 0.0],
      pointSize: 2.7, mode: 0, autoRotate: false, showGrid: false,
    });
    densCloud = window.DA3D.generateProceduralUrbanBlock(84000);
    densViewer.setCloud(densCloud);

    const sl = document.getElementById("densSlider");
    const sweepBtn = document.getElementById("btnSweepDensity");

    function renderTable7Strip() {
      const items = [
        {
          name: lang === "zh" ? "Cambridge Block 4（高密 · 10.93M 点）" : "Cambridge Block 4 (Dense · 10.93M pts)",
          sub: "2,499 → 1,150 crops · 110.10 s → 82.30 s (g*=0.10 m)",
          spd: "1.34×",
        },
        {
          name: lang === "zh" ? "Qingdao Area 12（中密 · 1.11M 点）" : "Qingdao Area 12 (Medium · 1.11M pts)",
          sub: "8,077 → 1,325 crops · 175.71 s → 61.19 s (g*=0.35 m)",
          spd: "2.87×",
        },
        {
          name: lang === "zh" ? "Hong Kong Tile（中密 · 1.67M 点）" : "Hong Kong Tile (Medium · 1.67M pts)",
          sub: "6,383 → 776 crops · 147.97 s → 51.08 s (g*=0.35 m)",
          spd: "2.90×",
        },
      ];
      document.getElementById("table7Strip").innerHTML = items
        .map(
          (it) => `<div class="bench-item">
            <div><div class="b-name">${it.name}</div><div class="b-sub">${it.sub}</div></div>
            <span class="b-spd">${it.spd}</span>
          </div>`
        )
        .join("");
    }

    function updateDensityVisuals() {
      const rho = densState.rho;
      const gSel = pickAdaptiveScale(rho);
      const oHat = (1 - Math.exp(-rho * gSel * gSel)) * 100;
      const normLog = Math.max(0, Math.min(1, (Math.log10(rho) - 0.7) / (2.8 - 0.7)));
      const frac = 0.042 + 0.958 * Math.pow(normLog, 1.38);
      const nSampled = Math.max(400, Math.floor((densCloud ? densCloud.n : 84000) * frac));

      if (densViewer) { densViewer.subsampleFrac = frac; densViewer.renderOnce(); }
      document.getElementById("densReadout").textContent =
        lang === "zh"
          ? `目标密度 ${Math.round(rho)} pts/m²  →  g* = ${gSel.toFixed(2)} m`
          : `Target ${Math.round(rho)} pts/m²  →  g* = ${gSel.toFixed(2)} m`;
      document.getElementById("d3dPtsTag").textContent =
        lang === "zh" ? `目标: ${Math.round(rho)} pts/m²` : `Target: ${Math.round(rho)} pts/m²`;
      document.getElementById("d3dSub").textContent =
        lang === "zh"
          ? `当前采样：${nSampled.toLocaleString()} / 84,000 点 · 可拖拽旋转`
          : `Sampled: ${nSampled.toLocaleString()} / 84,000 pts · Drag to rotate`;
      document.getElementById("tagOursG").textContent = `g* = ${gSel.toFixed(2)} m`;

      const zhoFixed = densState.ctrl === "iso_zho";
      const zhoOurs = densState.ctrl !== "iso_raw";

      document.querySelectorAll("#densPresetGroup .chip-btn").forEach((b) => {
        b.classList.toggle("active", Math.abs(parseFloat(b.dataset.drho) - rho) < Math.max(2, rho * 0.15));
      });

      const zTagFixed = zhoFixed ? "ZHO ON" : "ZHO OFF";
      const zTagOurs = `ô=${oHat.toFixed(0)}% · ${zhoOurs ? "ZHO ON" : "ZHO OFF"}`;
      projectPointsToCanvas(document.getElementById("projFineCanvas"), densCloud, frac, 0.10, zhoFixed, zTagFixed);
      projectPointsToCanvas(document.getElementById("projCoarseCanvas"), densCloud, frac, 0.50, zhoFixed, zTagFixed);
      const oursRes = projectPointsToCanvas(document.getElementById("projOursCanvas"), densCloud, frac, gSel, zhoOurs, zTagOurs);

      document.getElementById("densTheoryBadge").textContent =
        lang === "zh"
          ? `目标密度 ${Math.round(rho)} · 采样 ${(nSampled / 1000).toFixed(1)}k 点 · g*=${gSel.toFixed(2)}m · 理论占用 ${oHat.toFixed(1)}% · 实测 ${oursRes.occPct}%`
          : `Target ${Math.round(rho)} pts/m² · Sampled ${(nSampled / 1000).toFixed(1)}k pts · g*=${gSel.toFixed(2)}m · Theory ô=${oHat.toFixed(1)}% · Meas=${oursRes.occPct}%`;

      const fineTag = document.getElementById("tagFineStatus");
      const coarseTag = document.getElementById("tagCoarseStatus");
      if (rho < 40) {
        fineTag.textContent = lang === "zh" ? "稀疏投影" : "Sparse Projection";
        fineTag.className = "badge-tag rust";
        coarseTag.textContent = lang === "zh" ? "粗粒度连续" : "Coarse Sampling";
        coarseTag.className = "badge-tag violet";
      } else if (rho > 200) {
        fineTag.textContent = lang === "zh" ? "高密细节清晰" : "Detail Preserved";
        fineTag.className = "badge-tag blue";
        coarseTag.textContent = lang === "zh" ? "空间细节损失" : "Loss of Spatial Detail";
        coarseTag.className = "badge-tag rust";
      } else {
        fineTag.textContent = lang === "zh" ? "空洞偏多" : "Elevated Void Rate";
        fineTag.className = "badge-tag rust";
        coarseTag.textContent = lang === "zh" ? "边界平滑退化" : "Coarse Boundaries";
        coarseTag.className = "badge-tag violet";
      }
      document.getElementById("subFine").textContent =
        lang === "zh" ? "低密度扫描下空洞比例上升" : "Elevated void rate on sparse scans";
      document.getElementById("subCoarse").textContent =
        lang === "zh" ? "高密度扫描下窗格、斑马线与车辆细节退化" : "Loss of spatial detail on dense scans";
      document.getElementById("subOurs").textContent =
        zhoOurs
          ? (lang === "zh" ? `自适应尺度 ${gSel.toFixed(2)} m + 零覆写填补` : `Adaptive ${gSel.toFixed(2)} m scale with zero-overwrite`)
          : (lang === "zh" ? `独立尺度选择 ${gSel.toFixed(2)} m（已关零覆写以隔离变量）` : `Isolated ${gSel.toFixed(2)} m scale selection (ZHO off)`);
      renderTable7Strip();
    }

    const stopSweep = () => {
      densState.sweep = false;
      cancelAnimationFrame(densState.sweepRaf);
      sweepBtn.classList.remove("playing");
      sweepBtn.textContent = t("btnSweep");
    };

    sl.addEventListener("input", () => { stopSweep(); densState.rho = Math.pow(10, parseFloat(sl.value)); updateDensityVisuals(); });
    document.getElementById("densPresetGroup").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-drho]"); if (!b) return;
      stopSweep(); densState.rho = parseFloat(b.dataset.drho); sl.value = Math.log10(densState.rho).toFixed(2); updateDensityVisuals();
    });
    document.getElementById("densCtrlGroup").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-dctrl]"); if (!b) return;
      densState.ctrl = b.dataset.dctrl;
      document.querySelectorAll("#densCtrlGroup .chip-btn").forEach((x) => x.classList.toggle("active", x === b));
      updateDensityVisuals();
    });
    sweepBtn.addEventListener("click", () => {
      if (densState.sweep) { stopSweep(); return; }
      densState.sweep = true; sweepBtn.classList.add("playing"); sweepBtn.textContent = t("btnStopSweep");
      const t0 = performance.now(); let lastDraw = 0;
      const tick = (now) => {
        if (!densState.sweep) return;
        const cyc = ((now - t0) / 5500) % 2;
        const u = cyc <= 1 ? cyc : 2 - cyc;
        const lv = 0.72 + u * (2.78 - 0.72);
        sl.value = lv.toFixed(2); densState.rho = Math.pow(10, lv);
        if (now - lastDraw > 55) { lastDraw = now; updateDensityVisuals(); }
        densState.sweepRaf = requestAnimationFrame(tick);
      };
      densState.sweepRaf = requestAnimationFrame(tick);
    });

    window.updateDensityVisuals = updateDensityVisuals;
    updateDensityVisuals();
  }

  // =========================================================================
  // 7. STAGE 4: REAL-WORLD COMPARISONS + COLLAPSIBLE EVIDENCE DRAWERS
  // =========================================================================
  const SOTA_SCENES = {
    qingdao_area4: {
      layers: {
        rgb: "assets/qingdao_area4_rgb.webp", gt: "assets/qingdao_area4_gt.webp",
        M: "assets/qingdao_area4_M.webp", S: "assets/qingdao_area4_S.webp", W: "assets/qingdao_area4_W.webp",
      },
      scores: { W: 67.5, S: 26.1, M: 23.5 },
      perClass: { W: [90.9, 77.4, 66.0, 35.7], S: [22.2, 58.8, 23.5, 0.0], M: [67.6, 22.7, 1.5, 2.2] },
      hotspots: [
        {
          x: 64, y: 46, mechHref: "#studio-m3",
          mechEn: "→ Inspect Mechanism ③ (Density Scale)", mechZh: "→ 查看机制 ③（密度自适应尺度）",
          titleEn: "Shaded Tower Facade (SegEarth-OV Confuses with Water)",
          titleZh: "高层阴影立面（SegEarth-OV 误标为水体）",
          gain: "Bld 90.9% vs 22.2%",
          en: "Fixed fine-grid projection produces perforated facades on shaded towers, causing SegEarth-OV to misclassify vertical walls as blue <strong>Water</strong>. Adaptive 0.35 m projection with zero-overwrite filling restores coherent orange <strong>Building</strong> predictions.",
          zh: "固定细网格在阴影高层立面产生空洞，导致 SegEarth-OV 将垂直墙体误标为蓝色<strong>水体</strong>。自适应 0.35 m 投影结合零覆写填补恢复了连续的橙色<strong>建筑</strong>预测。",
        },
        {
          x: 34, y: 60, mechHref: "#studio-m2",
          mechEn: "→ Inspect Mechanism ② (Occluded Completion)", mechZh: "→ 查看机制 ②（遮挡区域补齐）",
          titleEn: "Recessed Occluded Facade (Fig. 5 ROI: +19.93 pp Acc)",
          titleZh: "高层凹陷遮挡区（Fig. 5 局部准确率 +19.93 pp）",
          gain: "ROI Acc 90.40% vs 70.47%",
          en: "Across 17,416 unobserved voxels in this Fig. 5 region, distance-adaptive fusion improves local accuracy from 70.47% to 90.40% (3,716 corrected, 245 new errors, +3,471 net).",
          zh: "在该 Fig. 5 框选区的 17,416 个无 2D 观测体素上，距离自适应融合将局部准确率由 70.47% 提升至 90.40%（纠正 3,716、新增错误 245、净增 +3,471）。",
        },
      ],
    },
    longhua_area23: {
      layers: {
        rgb: "assets/longhua_area23_rgb.webp", gt: "assets/longhua_area23_gt.webp",
        M: "assets/longhua_area23_M.webp", S: "assets/longhua_area23_S.webp", W: "assets/longhua_area23_W.webp",
      },
      scores: { W: 57.8, S: 31.3, M: 18.8 },
      perClass: { W: [90.5, 66.0, 53.4, 21.3], S: [38.3, 53.1, 33.7, 0.0], M: [57.9, 14.1, 1.5, 1.7] },
      hotspots: [
        {
          x: 24, y: 74, mechHref: "#studio-m1",
          mechEn: "→ Inspect Mechanism ① (Zero-Overwrite Filling)", mechZh: "→ 查看机制 ①（零覆写空洞填补）",
          titleEn: "Low-Rise Footprints & Paved Roads",
          titleZh: "低层建筑轮廓与硬化道路",
          gain: "Bld 90.5% vs 38.3%",
          en: "3D-only Mosaic3D misclassifies paved roads as Building (1.5% Ground IoU), while 2D SegEarth-OV confuses low roofs with Ground. Calibrated 2D–3D fusion recovers cleaner building footprints and road boundaries.",
          zh: "纯 3D 基线 Mosaic3D 将硬化道路大面积误标为建筑（地面 IoU 仅 1.5%）；2D 基线 SegEarth-OV 常将低矮屋顶混为地面。温度校准 2D–3D 融合恢复了更清晰的建筑与道路边界。",
        },
      ],
    },
    wuhu_area38: {
      layers: {
        rgb: "assets/wuhu_area38_rgb.webp", gt: "assets/wuhu_area38_gt.webp",
        M: "assets/wuhu_area38_M.webp", S: "assets/wuhu_area38_S.webp", W: "assets/wuhu_area38_W.webp",
      },
      scores: { W: 52.4, S: 29.0, M: 19.5 },
      perClass: { W: [81.3, 76.6, 33.7, 17.8], S: [43.9, 58.6, 13.4, 0.0], M: [63.0, 11.7, 1.4, 1.8] },
      hotspots: [
        {
          x: 42, y: 66, mechHref: "#studio-m2",
          mechEn: "→ Inspect Mechanism ② (Distance Decay)", mechZh: "→ 查看机制 ②（距离衰减权重）",
          titleEn: "Roadside Tree Canopies Adjacent to Houses",
          titleZh: "行道树冠与紧邻住宅边界",
          gain: "Veg 76.6% · Bld 81.3%",
          en: "Temperature-calibrated fusion and distance-decaying weighting separate dense tree canopies from adjacent residential rooftops while limiting cross-object label leakage.",
          zh: "温度校准融合与距离衰减传播在树冠与住宅相邻边界处抑制跨类泄漏，清晰分离植被与建筑。",
        },
      ],
    },
  };

  function renderEvidenceDrawers() {
    // Stage 0 Drawer: Exact Eq. (15) Standardization + Linear Combination & Table S5(b)
    document.getElementById("ev0Body").innerHTML = `
      <div class="ev-eq-row">
        <span class="ev-eq">Eq. (15) Branch Standardization: z_{ik}^ℓ = (s_{ik}^ℓ − μ_ℓ) / δ_ℓ,  ℓ ∈ {2, 3}</span>
        <span class="ev-eq">Free-Text Fusion (skip softmax): u_i = α·z_i^3 + (1 − α)·z_i^2 → Eq. (12) voxel ranking</span>
      </div>
      <div class="ev-table-wrap">
        <table class="ev-table">
          <thead><tr>
            <th>${lang === "zh" ? "自由文本查询（Table S5(b)）" : "Free-Text Query (Table S5(b))"}</th>
            <th>${lang === "zh" ? "目标类别" : "Target"}</th>
            <th class="num">Qingdao Area 12 (3D / 2D / Fused)</th>
            <th class="num">Cambridge Block 4 (3D / 2D / Fused)</th>
            <th class="num">Hong Kong Val (3D / 2D / Fused)</th>
          </tr></thead>
          <tbody>
            <tr><td><em>red brick pitched roof</em></td><td>Building</td><td class="num">0.867 / 0.891 / <strong>0.923</strong></td><td class="num">0.902 / 0.840 / <strong>0.884</strong></td><td class="num">0.859 / 0.598 / <strong>0.793</strong></td></tr>
            <tr><td><em>parked passenger car</em></td><td>Vehicle</td><td class="num">0.663 / 0.930 / <strong>0.803</strong></td><td class="num">0.858 / 0.962 / <strong>0.949</strong></td><td class="num">0.730 / 0.708 / <strong>0.742</strong></td></tr>
            <tr><td><em>asphalt road intersection</em></td><td>Ground</td><td class="num">0.868 / 0.837 / <strong>0.886</strong></td><td class="num">0.858 / 0.783 / <strong>0.851</strong></td><td class="num">0.901 / 0.693 / <strong>0.924</strong></td></tr>
            <tr><td><em>dense urban tree canopy</em></td><td>Vegetation</td><td class="num">0.921 / 0.976 / <strong>0.979</strong></td><td class="num">0.928 / 0.962 / <strong>0.963</strong></td><td class="num">0.715 / 0.899 / <strong>0.880</strong></td></tr>
            <tr><td><em>river canal waterbody</em></td><td>Water</td><td class="num">0.691 / 0.542 / <strong>0.699</strong></td><td class="num">— (no positives)</td><td class="num">0.251 / 0.177 / <strong>0.129</strong></td></tr>
            <tr><td><em>high-rise glass building facade</em></td><td>Building</td><td class="num">0.859 / 0.943 / <strong>0.935</strong></td><td class="num">0.873 / 0.845 / <strong>0.887</strong></td><td class="num">0.892 / 0.907 / <strong>0.941</strong></td></tr>
            <tr class="ev-hi"><td colspan="2">Mean AUROC (Fused surpasses 3D on 13/17 valid pairs)</td><td class="num">0.811 / 0.853 / 0.871</td><td class="num">0.884 / 0.878 / 0.907</td><td class="num">0.725 / 0.664 / 0.735</td></tr>
          </tbody>
        </table>
      </div>
      <div class="ev-note">${
        lang === "zh"
          ? "说明：上方 360° 视口的「语义类别聚焦」是对渲染图预测类别做视觉高亮；上表为论文 Table S5(b) 在 3 座城市实测的离线开放词汇自由文本检索 AUROC（使用冻结 OpenCLIP ViT-L/14 文本特征）。"
          : "Note: The interactive Semantic Class Spotlight above highlights pre-rendered class colors visually, whereas Table S5(b) reports measured offline open-vocabulary free-text retrieval AUROC across three cities."
      }</div>`;

    // Stage 1 Drawer: Exact Eqs. (3)-(4) matching manuscript camera-facing depth z_j(i)
    document.getElementById("ev1Body").innerHTML = `
      <div class="ev-eq-row">
        <span class="ev-eq">Eq. (3) Orthographic Z-Buffer: U_j = {ψ_j(i)},  π_j(u) = argmax_{i: ψ_j(i)=u} z_j(i),  u ∈ U_j</span>
        <span class="ev-eq">Eq. (4) Zero-Overwrite: Ĩ_j(u) = I_j(u) (u ∈ U_j); I_j(w*), w* = argmax_{w ∈ D_j(u)} Z_j(w) (u ∉ U_j, D_j(u) ≠ ∅); r_bg else (π_j unchanged)</span>
      </div>
      <div class="ev-table-wrap">
        <table class="ev-table">
          <thead><tr>
            <th>${lang === "zh" ? "投影处理方式（Table 3，0.10 m，32 局部视角）" : "Projection Processing (Table 3 · 0.10 m, 32 local views)"}</th>
            <th class="num">Radius (px)</th>
            <th class="num">${lang === "zh" ? "前景轮廓占用率 ↑" : "Silhouette Occ. ↑"}</th>
            <th class="num">${lang === "zh" ? "三维体素覆盖率 ↑" : "Voxel Coverage ↑"}</th>
            <th class="num">${lang === "zh" ? "2D 反投影 mIoU ↑" : "2D Back-Proj mIoU ↑"}</th>
            <th class="num">${lang === "zh" ? "融合 mIoU ↑" : "Fused mIoU ↑"}</th>
          </tr></thead>
          <tbody>
            <tr><td>Raw projection</td><td class="num">0</td><td class="num">23.20%</td><td class="num">98.14%</td><td class="num">8.71%</td><td class="num">27.41 ± 0.97%</td></tr>
            <tr><td>Zero-overwrite filling</td><td class="num">1</td><td class="num">84.20%</td><td class="num">98.14%</td><td class="num">31.10%</td><td class="num">39.31 ± 0.51%</td></tr>
            <tr class="ev-hi"><td>Zero-overwrite filling (Ours)</td><td class="num">2</td><td class="num">99.16%</td><td class="num">98.14%</td><td class="num">34.54%</td><td class="num">41.60 ± 0.40%</td></tr>
            <tr class="ev-warn"><td>Point expansion</td><td class="num">2</td><td class="num">99.16%</td><td class="num">37.70%</td><td class="num">20.21%</td><td class="num">38.48 ± 1.05%</td></tr>
          </tbody>
        </table>
      </div>
      <div class="ev-note">${
        lang === "zh"
          ? "证据链：动画阐明机理 → 赫尔辛基默认屋顶窗口（Fig. 1）实测 32/32 vs 9/32 保留对应 → 验证集 Table 3 证实零覆写在保持 98.14% 三维覆盖率的同时将 2D 反投影 mIoU 从 8.71% 提升至 34.54%。"
          : "Evidence chain: Ray animation illustrates mechanism → Helsinki Fig. 1 ROI verifies 32/32 vs. 9/32 retained pairs → Table 3 confirms 98.14% voxel coverage (vs. 37.70% for point expansion) and 41.60% fused mIoU."
      }</div>`;

    // Stage 2 Drawer: Eqs. (6)-(14) & Table 6 Stress Tests + Applicability Boundary
    document.getElementById("ev2Body").innerHTML = `
      <div class="ev-eq-row">
        <span class="ev-eq">Eqs. (7)–(10) Dual-Teacher Loss: L = L_KL(SegEarth-OV) + λ_vis · L_cos(SAM 2 / OpenCLIP)</span>
        <span class="ev-eq">Eq. (14) Distance Weight: γ(d_v) = b · [1 + exp(−(d_v / σ)²)], σ = 20 m</span>
      </div>
      <div class="ev-table-wrap">
        <table class="ev-table">
          <thead><tr>
            <th>${lang === "zh" ? "遮挡压力测试场景与范围（Table 6）" : "Occlusion Regime & Scope (Table 6 Paired Bootstrap)"}</th>
            <th>${lang === "zh" ? "对比基准" : "Reference"}</th>
            <th class="num">UrbanBIS Δ (pp, 95% CI)</th>
            <th class="num">HK-B Δ (pp, 95% CI)</th>
          </tr></thead>
          <tbody>
            <tr><td>Contiguous occlusion · Distance &lt; 2 m</td><td>Fixed low b</td><td class="num">+1.59 [+1.17, +2.04]</td><td class="num">+0.86 [+0.25, +1.56]</td></tr>
            <tr><td>Contiguous occlusion · Distance ≥ 15 m</td><td>Fixed high 2b</td><td class="num">+1.58 [+1.02, +2.08]</td><td class="num">+0.72 [+0.34, +1.06]</td></tr>
            <tr class="ev-hi"><td>All uncovered voxels</td><td>Fixed high 2b</td><td class="num">+1.38 [+0.87, +1.84]</td><td class="num">+0.66 [+0.33, +0.95]</td></tr>
            <tr><td>All uncovered voxels</td><td>Same-mask uniform mean</td><td class="num">+0.15 [+0.10, +0.21]</td><td class="num">+0.13 [+0.08, +0.19]</td></tr>
            <tr class="ev-hi"><td>Restricted views · uncovered back-face mIoU</td><td>No propagation</td><td class="num">+3.48 [+2.65, +4.34]</td><td class="num">—</td></tr>
            <tr class="ev-warn"><td><strong>Applicability Boundary:</strong> All building 2D removed (Building IoU)</td><td>No propagation</td><td class="num"><strong>−7.95 [−9.75, −6.23]</strong></td><td class="num">—</td></tr>
          </tbody>
        </table>
      </div>
      <div class="ev-note">${
        lang === "zh"
          ? "<strong>适用条件（Table 6 末行）：</strong>当某类别在真实遮挡（如建筑背面）下仍保有同物体近邻可见观测时，距离衰减传播显著提升准确率（+3.48 pp；Fig. 5 局部区 +19.93 pp）；但在极端情况下若整类完全丧失全部二维观测，非零基线权重 b 会引入异类泄漏（−7.95 pp）。"
          : "<strong>Applicability Boundary (Table 6, bottom row):</strong> Distance-adaptive completion improves accuracy under realistic partial/back-face occlusion (+3.48 pp; Fig. 5 ROI +19.93 pp), but if an entire semantic class loses all 2D observations everywhere, nonzero baseline b transfers other classes (−7.95 pp)."
      }</div>`;

    // Stage 3 Drawer: Exact Eqs. (1)-(2) + discrete ladder with 0.50 m cap & Table S4
    document.getElementById("ev3Body").innerHTML = `
      <div class="ev-eq-row">
        <span class="ev-eq">Eq. (1) Density Estimation: Â = h²|B̃|,  ρ̂ = N / max(Â, 1 m²)</span>
        <span class="ev-eq">Eq. (2) Poisson Occupancy &amp; Scale: ô(g) = 1 − exp(−ρ̂·g²),  g_η = √(−log(1 − η) / ρ̂)</span>
        <span class="ev-eq">Discrete Rule (η = 0.90): smallest g ∈ {0.10, 0.15, 0.20, 0.25, 0.35, 0.50} m with ô(g) ≥ 0.90 (capped at 0.50 m in very sparse scenes)</span>
      </div>
      <div class="ev-table-wrap">
        <table class="ev-table">
          <thead><tr>
            <th>${lang === "zh" ? "投影尺度与视角预算（Table S4，71 场景均值）" : "Projection Setting (Table S4 · 71 Scenes, Common-5 mIoU %)"}</th>
            <th class="num">Cambridge ↑</th>
            <th class="num">UrbanBIS ↑</th>
            <th class="num">HK-B ↑</th>
            <th class="num">Mean ↑</th>
            <th class="num">Mean Crops ↓</th>
            <th class="num">2D Time (s) ↓</th>
          </tr></thead>
          <tbody>
            <tr><td>Fixed 0.25 m (68 views)</td><td class="num">54.20</td><td class="num">52.53</td><td class="num">48.80</td><td class="num">51.84</td><td class="num">1,019.1</td><td class="num">79.3</td></tr>
            <tr><td>Fixed 0.25 m (crop-matched)</td><td class="num">53.85</td><td class="num">52.06</td><td class="num">48.11</td><td class="num">51.34</td><td class="num">1,293.6</td><td class="num">119.1</td></tr>
            <tr><td>Fixed 0.10 m (crop-capped)</td><td class="num">57.60</td><td class="num">51.46</td><td class="num">45.95</td><td class="num">51.67</td><td class="num">1,275.3</td><td class="num">87.3</td></tr>
            <tr><td>Three-scale ensemble (0.10+0.25+0.35 m)</td><td class="num">56.88</td><td class="num">52.95</td><td class="num">48.07</td><td class="num">52.63</td><td class="num">2,817.6</td><td class="num">224.2</td></tr>
            <tr class="ev-hi"><td>Adaptive (68 views, Ours)</td><td class="num">57.60</td><td class="num">52.35</td><td class="num">48.46</td><td class="num">52.80</td><td class="num">1,292.1</td><td class="num">105.6</td></tr>
          </tbody>
        </table>
      </div>
      <div class="ev-note">${
        lang === "zh"
          ? "论文 Table 4 跨密度消融表明：单次自适应选尺在 50×+ 密度跨度上的最坏尺度后悔度仅 ≤ 0.55 pp（固定 0.10 m 最坏后悔度达 9.20 pp），较三尺度集成减少 54% 裁剪数。"
          : "Across the 50×+ density range in Table 4, single-scale adaptive selection keeps worst-case regret ≤ 0.55 pp (vs. 9.20 pp for fixed 0.10 m) and cuts crops by 54% relative to the three-scale ensemble."
      }</div>`;

    // Stage 4 Drawer: Master Quantitative Evidence & Paper Reference Index
    document.getElementById("ev4Body").innerHTML = `
      <div class="ev-table-wrap">
        <table class="ev-table">
          <thead><tr>
            <th>${lang === "zh" ? "交互模块" : "Studio Module"}</th>
            <th>${lang === "zh" ? "对应论文公式与图表" : "Paper Equations & Figures"}</th>
            <th>${lang === "zh" ? "实证表格" : "Evidence Tables"}</th>
            <th>${lang === "zh" ? "开源代码模块" : "Repository Module"}</th>
          </tr></thead>
          <tbody>
            <tr><td>0. 360° Pipeline &amp; Spotlight</td><td>Algorithm 1, Eq. (15), Figs. 2–3</td><td>Tables 1, 2, S1, S5(b)</td><td><code>da_ovmap/pipeline.py</code></td></tr>
            <tr><td>1. Zero-Overwrite Hole Filling</td><td>Eqs. (3)–(5), Fig. 1, Fig. 4</td><td>Tables 3, S2, S3</td><td><code>da_ovmap/projection/zbuffer.py</code></td></tr>
            <tr><td>2. Dual-Teacher 3D &amp; Distance Fusion</td><td>Eqs. (6)–(14), Figs. 2, 5, 6</td><td>Tables 5, 6, S5(a)</td><td><code>da_ovmap/distillation/</code>, <code>fusion/</code></td></tr>
            <tr><td>3. Density-Adaptive Scale Selection</td><td>Eqs. (1)–(2), Fig. 4(c)</td><td>Tables 4, 7, S4</td><td><code>da_ovmap/projection/density.py</code></td></tr>
            <tr><td>4. Real-World Comparisons</td><td>Fig. 3, Common-5 &amp; Native mIoU</td><td>Tables 2, S1</td><td><code>scripts/eval_benchmarks.py</code></td></tr>
          </tbody>
        </table>
      </div>`;
  }

  function initSotaShowdown() {
    const stage = document.getElementById("sotaCurtain");
    const overlay = document.getElementById("sotaOverlay");
    const line = document.getElementById("sotaLine");
    const knob = document.getElementById("sotaKnob");
    let dragging = false, curScene = "qingdao_area4", curHotspot = 0;

    const setSplit = (pct) => {
      const p = Math.max(4, Math.min(96, pct));
      overlay.style.clipPath = `inset(0 ${(100 - p).toFixed(1)}% 0 0)`;
      line.style.left = `${p.toFixed(1)}%`;
      knob.style.left = `${p.toFixed(1)}%`;
    };
    stage.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".hotspot-pin")) return;
      dragging = true; stage.setPointerCapture(e.pointerId);
      const r = stage.getBoundingClientRect(); setSplit(((e.clientX - r.left) / r.width) * 100);
    });
    stage.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const r = stage.getBoundingClientRect(); setSplit(((e.clientX - r.left) / r.width) * 100);
    });
    stage.addEventListener("pointerup", () => (dragging = false));

    const lSel = document.getElementById("sotaLeftSel");
    const rSel = document.getElementById("sotaRightSel");
    const lblMap = {
      rgb: { en: "Input RGB", zh: "输入 RGB 点云" },
      gt: { en: "Ground Truth", zh: "真实标注 GT" },
      M: { en: "Mosaic3D (3D Baseline)", zh: "Mosaic3D（3D 基线）" },
      S: { en: "SegEarth-OV (2D Baseline)", zh: "SegEarth-OV（2D 基线）" },
      W: { en: "DA-OVMap (Ours)", zh: "DA-OVMap（本文）" },
    };
    const badgeMap = {
      rgb: { en: "Input RGB", zh: "输入 RGB" },
      gt: { en: "Ground Truth", zh: "真实标注 GT" },
      M: { en: "Mosaic3D (3D)", zh: "Mosaic3D (3D)" },
      S: { en: "SegEarth-OV (2D)", zh: "SegEarth-OV (2D)" },
      W: { en: "DA-OVMap (Ours)", zh: "DA-OVMap (本文)" },
    };

    function localizeSelects() {
      [lSel, rSel].forEach((sel) => {
        Array.from(sel.options).forEach((opt) => {
          if (lblMap[opt.value]) opt.textContent = lblMap[opt.value][lang];
        });
      });
    }

    function renderSota() {
      localizeSelects();
      const sc = SOTA_SCENES[curScene];
      document.getElementById("sotaImgLeft").src = assetUrl(sc.layers[lSel.value]);
      document.getElementById("sotaImgRight").src = assetUrl(sc.layers[rSel.value]);
      document.getElementById("sotaBadgeLeft").textContent = badgeMap[lSel.value][lang];
      document.getElementById("sotaBadgeRight").textContent = badgeMap[rSel.value][lang];

      document.getElementById("sotaHotspots").innerHTML = sc.hotspots
        .map((h, idx) => `<button class="hotspot-pin ${idx === curHotspot ? "active" : ""}" data-hidx="${idx}" style="left:${h.x}%;top:${h.y}%" type="button">${idx + 1}</button>`)
        .join("");

      document.getElementById("hotspotTabs").innerHTML = sc.hotspots
        .map((h, idx) => `<button class="hs-tab ${idx === curHotspot ? "active" : ""}" data-hidx="${idx}" type="button">${lang === "zh" ? `区域 ${idx + 1}` : `Region #${idx + 1}`}</button>`)
        .join("");

      const h = sc.hotspots[curHotspot] || sc.hotspots[0];
      document.getElementById("hotspotTitle").textContent = lang === "zh" ? h.titleZh : h.titleEn;
      document.getElementById("hotspotGain").textContent = h.gain;
      document.getElementById("hotspotDesc").innerHTML = lang === "zh" ? h.zh : h.en;
      const mechLink = document.getElementById("hotspotMechLink");
      mechLink.href = h.mechHref;
      mechLink.textContent = lang === "zh" ? h.mechZh : h.mechEn;

      const s = sc.scores;
      document.getElementById("sceneMiniBars").innerHTML = [
        { n: "DA-OVMap (Ours)", v: s.W, c: "#2dd4bf" },
        { n: "SegEarth-OV", v: s.S, c: "#38bdf8" },
        { n: "Mosaic3D", v: s.M, c: "#f87171" },
      ]
        .map(
          (row) => `<div class="mb-row">
            <span style="color:${row.c === "#2dd4bf" ? "#2dd4bf" : "#94a3b8"};font-weight:700">${row.n}</span>
            <div class="mb-track"><div class="mb-fill" style="width:${row.v}%;background:${row.c}"></div></div>
            <span style="text-align:right;font-family:var(--font-mono);font-weight:700">${row.v.toFixed(1)}%</span>
          </div>`
        )
        .join("");

      // Dynamically link per-class IoU chart strictly to the currently selected Left / Right layers!
      const MODEL_META = {
        W: { name: lang === "zh" ? "DA-OVMap (本文)" : "DA-OVMap", col: "#2dd4bf" },
        S: { name: "SegEarth-OV", col: "#38bdf8" },
        M: { name: "Mosaic3D", col: "#f87171" },
      };
      const clsNames = lang === "zh" ? ["建筑", "植被", "地面", "车辆"] : ["Building", "Vegetation", "Ground", "Vehicle"];
      const clsDots = ["#ed9556", "#29a679", "#9bb0c4", "#9e57b8"];
      const lKey = lSel.value, rKey = rSel.value;
      const lIsModel = !!MODEL_META[lKey], rIsModel = !!MODEL_META[rKey];
      const pcBox = document.getElementById("scenePerClassBox");

      if (lIsModel && rIsModel && lKey !== rKey) {
        // Two distinct prediction models selected: compare Left vs Right directly!
        const lm = MODEL_META[lKey], rm = MODEL_META[rKey];
        const lv = sc.perClass[lKey], rv = sc.perClass[rKey];
        pcBox.innerHTML =
          `<div class="pc-head">
            <span>${lang === "zh" ? "当前所选两模型逐类 IoU 对比" : "Per-Class IoU (Selected Left vs. Right)"}</span>
            <span style="font-family:var(--font-mono);font-size:10.8px"><span style="color:${lm.col}">■ ${lm.name}</span> · <span style="color:${rm.col}">■ ${rm.name}</span></span>
          </div>` +
          clsNames
            .map(
              (cn, i) => `<div class="pc-row">
                <span style="display:flex;align-items:center;gap:5px;color:#cbd5e1;font-weight:600"><span class="dot" style="background:${clsDots[i]};width:7px;height:7px"></span>${cn}</span>
                <div class="pc-bars">
                  <div class="pc-track"><div class="pc-fill" style="width:${lv[i]}%;background:${lm.col}"></div></div>
                  <div class="pc-track"><div class="pc-fill" style="width:${rv[i]}%;background:${rm.col}"></div></div>
                </div>
                <div class="pc-nums"><span style="color:${lm.col};font-weight:700">${lv[i].toFixed(1)}</span><span style="color:#64748b"> / </span><span style="color:${rm.col};font-weight:700">${rv[i].toFixed(1)}%</span></div>
              </div>`
            )
            .join("");
      } else if (lIsModel || rIsModel) {
        // Exactly one prediction model selected (paired with GT / RGB or itself): show that single model's per-class IoU!
        const mKey = rIsModel ? rKey : lKey;
        const mm = MODEL_META[mKey];
        const mv = sc.perClass[mKey];
        pcBox.innerHTML =
          `<div class="pc-head">
            <span>${lang === "zh" ? `所选模型逐类 IoU（${mm.name}）` : `Selected Model Per-Class IoU (${mm.name})`}</span>
            <span style="font-family:var(--font-mono);font-size:10.8px;color:${mm.col}">mIoU ${s[mKey].toFixed(1)}%</span>
          </div>` +
          clsNames
            .map(
              (cn, i) => `<div class="pc-row">
                <span style="display:flex;align-items:center;gap:5px;color:#cbd5e1;font-weight:600"><span class="dot" style="background:${clsDots[i]};width:7px;height:7px"></span>${cn}</span>
                <div class="pc-bars">
                  <div class="pc-track" style="height:7px"><div class="pc-fill" style="width:${mv[i]}%;background:${mm.col}"></div></div>
                </div>
                <div class="pc-nums"><span style="color:${mm.col};font-weight:700">${mv[i].toFixed(1)}%</span></div>
              </div>`
            )
            .join("");
      } else {
        // RGB vs GT (no prediction model selected): display neutral scene overview statistics instead of model IoU bars!
        const nViews = HERO_SCORES[curScene].views;
        pcBox.innerHTML =
          `<div class="pc-head">
            <span>${lang === "zh" ? "场景基础统计（当前仅查看 RGB / GT 参考层）" : "Scene Reference Info (Viewing RGB / GT Layers)"}</span>
            <span style="font-family:var(--font-mono);font-size:10.8px;color:var(--blue)">${nViews}/68 views</span>
          </div>
          <div style="font-size:11.6px;color:var(--muted);line-height:1.5">
            ${
              lang === "zh"
                ? `当前左右图层均未选中预测模型。该 UrbanBIS 测试街区有效正交视角为 <strong>${nViews}/68</strong>，自适应尺度 <strong>g* = 0.35 m</strong>；评测包含建筑、植被、地面、车辆 4 个在场 Common-5 类别。切换到任意预测模型即可联动查看对应逐类 IoU。`
                : `No prediction model is currently selected. This UrbanBIS test block uses <strong>${nViews}/68</strong> active orthographic views at adaptive scale <strong>g* = 0.35 m</strong> across 4 present Common-5 classes (Building, Vegetation, Ground, Vehicle). Select any model above to inspect its linked per-class IoU.`
            }
          </div>`;
      }

      const cards = [
        {
          lbl: lang === "zh" ? "UrbanBIS 测试集（35 街区 · Table 2）" : "UrbanBIS Test (35 blocks · Table 2)",
          big: "52.6%", unit: "mIoU",
          vs: lang === "zh" ? "较源域有监督 PTv3 +2.4 pp" : "+2.4 pp vs. Supervised PTv3",
          bars: [["DA-OVMap", 52.6, "#2dd4bf"], ["PTv3 (Sup.)", 50.2, "#a78bfa"], ["Mosaic+SegE", 41.6, "#38bdf8"], ["SegEarth-OV", 29.7, "#64748b"]],
          footLbl: lang === "zh" ? "青岛实测加速 (Table 7)" : "Qingdao Speedup (Tbl 7)", footVal: "2.87×",
        },
        {
          lbl: lang === "zh" ? "香港 HRHD-HK（30 图块 · Table 2）" : "Hong Kong HK-B (30 tiles · Table 2)",
          big: "48.8%", unit: "mIoU",
          vs: lang === "zh" ? "较源域有监督 PTv3 +18.5 pp" : "+18.5 pp vs. Supervised PTv3",
          bars: [["DA-OVMap", 48.8, "#2dd4bf"], ["PTv3 (Sup.)", 30.3, "#a78bfa"], ["Mosaic+SegE", 28.9, "#38bdf8"], ["SegEarth-OV", 19.7, "#64748b"]],
          footLbl: lang === "zh" ? "香港实测加速 (Table 7)" : "HK Speedup (Tbl 7)", footVal: "2.90×",
        },
        {
          lbl: lang === "zh" ? "外部泛化 · 剑桥（Table S1）" : "External · Cambridge (Table S1)",
          big: "59.2%", unit: "mIoU", vs: "597.9 pts/m² · g* = 0.10 m (b=0.100)",
          bars: [[lang === "zh" ? "建筑 IoU" : "Building IoU", 80.4, "#ed9556"], [lang === "zh" ? "植被 IoU" : "Vegetation IoU", 63.4, "#29a679"], ["Common-5 mIoU", 59.2, "#2dd4bf"], [lang === "zh" ? "车辆 IoU" : "Vehicle IoU", 50.5, "#9e57b8"]],
          footLbl: lang === "zh" ? "自由文本 AUROC (S5b)" : "Free-Text AUROC (S5b)", footVal: "0.907",
        },
        {
          lbl: lang === "zh" ? "外部泛化 · 赫尔辛基（Table S1）" : "External · Helsinki (Table S1)",
          big: "49.6%", unit: "mIoU", vs: "11.0 pts/m² · g* = 0.50 m (b=0.100)",
          bars: [["DA-OVMap", 49.6, "#2dd4bf"], [lang === "zh" ? "0.10 m 原始" : "0.10 m Raw", 47.2, "#f87171"], [lang === "zh" ? "纯 3D 学生" : "3D-Only", 42.2, "#38bdf8"], [lang === "zh" ? "0.25 m 零覆写" : "0.25 m ZHO", 51.2, "#a78bfa"]],
          footLbl: lang === "zh" ? "跨密度最大后悔度 (Tbl 4)" : "Max Scale Regret (Tbl 4)", footVal: "≤ 0.55 pp",
        },
      ];
      document.getElementById("scoreRibbon").innerHTML = cards
        .map(
          (c) => `<div class="score-tile">
            <div class="lbl">${c.lbl}</div>
            <div class="big-row"><span class="big">${c.big}</span><span class="unit">${c.unit}</span></div>
            <div class="vs">${c.vs}</div>
            <div class="mini-bar-group">
              ${c.bars
                .map(
                  ([bn, bv, bc]) => `<div class="mb-row">
                    <span style="color:#cbd5e1">${bn}</span>
                    <div class="mb-track"><div class="mb-fill" style="width:${Math.min(100, bv)}%;background:${bc}"></div></div>
                    <span style="text-align:right;font-family:var(--font-mono)">${bv.toFixed(1)}%</span>
                  </div>`
                )
                .join("")}
            </div>
            <div class="tile-foot-pill"><span>${c.footLbl}</span><strong>${c.footVal}</strong></div>
          </div>`
        )
        .join("");
    }

    document.getElementById("sotaSceneGroup").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-sscene]"); if (!b) return;
      curScene = b.dataset.sscene; curHotspot = 0;
      document.querySelectorAll("#sotaSceneGroup .chip-btn").forEach((x) => x.classList.remove("active"));
      b.classList.add("active"); renderSota();
    });
    const onSelectHotspot = (e) => {
      const b = e.target.closest("[data-hidx]"); if (!b) return;
      curHotspot = parseInt(b.dataset.hidx, 10); renderSota();
    };
    document.getElementById("sotaHotspots").addEventListener("click", onSelectHotspot);
    document.getElementById("hotspotTabs").addEventListener("click", onSelectHotspot);
    lSel.addEventListener("change", renderSota);
    rSel.addEventListener("change", renderSota);

    window.renderSota = renderSota;
    renderSota();
  }

  // =========================================================================
  // 8. BOOTSTRAP EVERYTHING
  // =========================================================================
  function rerenderLang() {
    applyI18n();
    updateHeroUI();
    renderEvidenceDrawers();
    if (window.redrawHeroTurntable) window.redrawHeroTurntable();
    if (window.updateRayCaption) window.updateRayCaption();
    if (window.renderHelSplit) window.renderHelSplit();
    if (window.updateOccCaption) window.updateOccCaption();
    if (window.renderTeacher) window.renderTeacher();
    if (window.updateCanyonCaption) window.updateCanyonCaption();
    if (window.updateDensityVisuals) window.updateDensityVisuals();
    if (window.renderSota) window.renderSota();
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (INLINED) {
      document.querySelectorAll("img[src]").forEach((im) => {
        const s = im.getAttribute("src");
        if (INLINED[s]) im.src = INLINED[s];
      });
    }
    document.getElementById("btnEn").addEventListener("click", () => { if (lang !== "en") { lang = "en"; rerenderLang(); } });
    document.getElementById("btnZh").addEventListener("click", () => { if (lang !== "zh") { lang = "zh"; rerenderLang(); } });

    applyI18n();
    renderEvidenceDrawers();
    initScrollSpy();
    initHeroTurntable();
    initRayCinema();
    initHelsinkiSplit();
    initOccStage();
    initTeacherSelector();
    initCanyon();
    initDensityStudio();
    initSotaShowdown();
  });
})();
