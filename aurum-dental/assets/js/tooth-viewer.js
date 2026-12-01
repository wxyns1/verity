/* ============================================================
   Verity Dental Studio — interactive 3D dental arch
   Three.js is loaded as a classic script (works from file://).
   If it is unavailable, the viewer falls back to a flat,
   still-clickable dental chart.
   ============================================================ */

(() => {
  "use strict";

  /* One quadrant, distal → mesial, mirrored for the second half. */
  const TYPE_SEQUENCE = [
    ["molar", "Третий моляр", 0.84],
    ["molar", "Второй моляр", 0.94],
    ["molar", "Первый моляр", 1],
    ["premolar", "Второй премоляр", 0.92],
    ["premolar", "Первый премоляр", 0.97],
    ["canine", "Клык", 1],
    ["incisor", "Латеральный резец", 0.9],
    ["incisor", "Центральный резец", 1.12],
    ["incisor", "Центральный резец", 1.12],
    ["incisor", "Латеральный резец", 0.9],
    ["canine", "Клык", 1],
    ["premolar", "Первый премоляр", 0.97],
    ["premolar", "Второй премоляр", 0.92],
    ["molar", "Первый моляр", 1],
    ["molar", "Второй моляр", 0.94],
    ["molar", "Третий моляр", 0.84],
  ];

  const UPPER_FDI = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
  const LOWER_FDI = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

  const TREATMENTS = {
    incisor: {
      desc: "Передние зубы формируют улыбку и участвуют в звучании. Здесь особенно важны естественная форма, оттенок и сохранение эмали.",
      items: [
        ["Эстетическая реставрация", "Сколы, форма и оттенок в пределах эмали"],
        ["Керамические виниры", "Тонкие накладки с минимальной обточкой"],
        ["Лечение кариеса", "Пломба, подобранная под цвет вашей эмали"],
        ["Гигиена и полировка", "Профилактика и уход за поверхностью"],
      ],
    },
    canine: {
      desc: "Клыки задают симметрию и поддерживают угол улыбки. Работаем с формой бережно, сохраняя естественный объём.",
      items: [
        ["Коррекция формы", "Симметрия и пропорции без агрессивной обточки"],
        ["Отбеливание", "Щадящий протокол под наблюдением врача"],
        ["Реставрация сколов", "Композит в пределах эмали"],
        ["Гигиена и полировка", "Профилактический уход"],
      ],
    },
    premolar: {
      desc: "Премоляры берут на себя жевательную нагрузку и часто первыми реагируют на скученность или старые пломбы.",
      items: [
        ["Терапевтическое лечение", "Кариес и замена старых реставраций"],
        ["Керамические вкладки", "Восстановление формы и функции"],
        ["Ортодонтическое перемещение", "Если зуб стоит вне дуги"],
        ["Гигиена и профилактика", "Контроль каждые 6 месяцев"],
      ],
    },
    molar: {
      desc: "Моляры — опора прикуса. Здесь важны точная диагностика, работа под увеличением и предсказуемая защита коронкой.",
      items: [
        ["Лечение каналов", "Микроскопная эндодонтия до 25×"],
        ["Керамическая коронка", "Защита после лечения или при трещинах"],
        ["Лечение кариеса", "Реставрация с контролем окклюзии"],
        ["Гигиена и профилактика", "Уход за труднодоступными зонами"],
      ],
    },
  };

  /* 32 permanent teeth: 16 per jaw, mirrored FDI numbering. */
  const TEETH = [];
  ["upper", "lower"].forEach((jaw) => {
    TYPE_SEQUENCE.forEach(([type, name, variation], i) => {
      TEETH.push({
        index: TEETH.length,
        jaw,
        type,
        name,
        variation,
        fdi: (jaw === "upper" ? UPPER_FDI : LOWER_FDI)[i],
        archIndex: i,
        side: i < 8 ? "правая сторона" : "левая сторона",
      });
    });
  });

  const viewer = document.querySelector("[data-tooth-viewer]");
  if (!viewer) return;

  const jawButtons = [...viewer.querySelectorAll("[data-tooth-jaw]")];
  const typeButtons = [...viewer.querySelectorAll("[data-tooth-type]")];
  const resetButtons = [...viewer.querySelectorAll("[data-tooth-reset], [data-tooth-close]")];

  const state = { jaw: "upper", selected: -1 };
  const panel = createPanel(viewer);
  const view = { select: () => {}, setJaw: () => {} };

  function setJawState(jaw) {
    if (jaw !== "upper" && jaw !== "lower") return;

    state.jaw = jaw;
    jawButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.toothJaw === jaw));
    });

    if (state.selected >= 0 && TEETH[state.selected].jaw !== jaw) {
      view.select(-1);
    }

    view.setJaw(jaw);
  }

  jawButtons.forEach((button) => {
    button.addEventListener("click", () => setJawState(button.dataset.toothJaw));
  });

  typeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const matches = [];
      TEETH.forEach((tooth, index) => {
        if (tooth.jaw === state.jaw && tooth.type === button.dataset.toothType) {
          matches.push(index);
        }
      });

      if (matches.length) {
        view.select(matches[Math.floor((matches.length - 1) / 2)]);
      }
    });
  });

  resetButtons.forEach((button) => {
    button.addEventListener("click", () => view.select(-1));
  });

  /* ------------------------------------------------------------
     Detail panel: shared by the 3D scene and the fallback chart
  ------------------------------------------------------------ */

  function createPanel(scope) {
    const empty = scope.querySelector("[data-tooth-empty]");
    const result = scope.querySelector("[data-tooth-result]");
    const nameEl = scope.querySelector("[data-tooth-name]");
    const descEl = scope.querySelector("[data-tooth-desc]");
    const regionEl = scope.querySelector("[data-tooth-region]");
    const listEl = scope.querySelector("[data-tooth-treatments]");

    function reset() {
      scope.classList.remove("is-selected");
      if (empty) empty.hidden = false;
      if (result) result.hidden = true;
    }

    function show(index) {
      if (index < 0 || !TEETH[index]) {
        reset();
        return;
      }

      const tooth = TEETH[index];
      const data = TREATMENTS[tooth.type];

      if (regionEl) {
        regionEl.textContent = `Зуб №${index + 1} · ${tooth.jaw === "upper" ? "Верхняя" : "Нижняя"} челюсть · ${tooth.side}`;
      }
      if (nameEl) nameEl.textContent = `${tooth.name} · ${tooth.fdi}`;
      if (descEl) descEl.textContent = data.desc;

      if (listEl) {
        listEl.textContent = "";

        data.items.forEach(([title, note]) => {
          const item = document.createElement("li");
          item.innerHTML =
            '<svg class="icon" aria-hidden="true"><use href="#i-check"/></svg><span><strong></strong><small></small></span>';
          item.querySelector("strong").textContent = title;
          item.querySelector("small").textContent = note;
          listEl.append(item);
        });
      }

      scope.classList.add("is-selected");
      if (empty) empty.hidden = true;
      if (result) result.hidden = false;
    }

    return { show, reset };
  }

  /* ------------------------------------------------------------
     Photographic jaw: a static cut-out with 32 numbered tooth
     targets laid over it.
  ------------------------------------------------------------ */

  function initImage(onJawChange) {
    const model = viewer.querySelector("[data-tooth-model]");
    const inner = viewer.querySelector("[data-tooth-model-inner]");
    const spotsLayer = viewer.querySelector("[data-tooth-spots]");

    if (!model || !inner || !spotsLayer) {
      return { select: () => {}, setJaw: () => {} };
    }

    /* [tooth index, centre x %, centre y %, width %, height %] */
    const HOTSPOTS = [
      /* upper posterior, including the third molars */
      [0, 12.6, 44.6, 3.8, 6.4],
      [1, 15.58, 42.46, 4.26, 6.83],
      [2, 19.0, 40.48, 4.26, 6.83],
      [3, 22.19, 38.65, 4.26, 6.19],
      [4, 25.08, 37.3, 4.26, 6.19],
      [11, 75.68, 37.3, 4.26, 6.19],
      [12, 78.42, 38.65, 4.26, 6.19],
      [13, 81.16, 40.48, 4.26, 6.83],
      [14, 84.04, 42.46, 4.26, 6.83],
      [15, 86.9, 44.6, 3.8, 6.4],
      /* upper canines */
      [5, 27.58, 35.32, 4.86, 7.3],
      [10, 73.1, 35.32, 4.86, 7.3],
      /* upper laterals */
      [6, 34.95, 32.7, 5.93, 8.25],
      [9, 66.19, 32.7, 5.93, 8.25],
      /* upper centrals */
      [7, 44.6, 31.75, 10.03, 10.32],
      [8, 56.46, 31.75, 10.03, 10.32],
      /* lower posterior, including the third molars */
      [16, 14.9, 60.4, 3.8, 6.1],
      [17, 17.86, 62.3, 4.26, 6.35],
      [18, 20.9, 64.13, 4.26, 6.51],
      [19, 23.94, 65.87, 4.26, 6.51],
      [20, 27.74, 67.3, 4.41, 6.83],
      [27, 73.56, 67.3, 4.41, 6.83],
      [28, 77.36, 65.87, 4.26, 6.51],
      [29, 80.4, 64.13, 4.26, 6.51],
      [30, 83.43, 62.3, 4.26, 6.35],
      [31, 86.4, 60.4, 3.8, 6.1],
      /* lower canines */
      [21, 33.28, 68.41, 4.86, 7.3],
      [26, 68.09, 68.41, 4.86, 7.3],
      /* lower laterals */
      [22, 40.05, 69.21, 6.08, 7.94],
      [25, 61.47, 69.21, 6.08, 7.94],
      /* lower centrals */
      [23, 47.11, 69.84, 6.99, 8.25],
      [24, 54.48, 69.84, 6.99, 8.25],
    ];

    const spots = new Map();

    HOTSPOTS.forEach(([index, x, y, width, height]) => {
      const tooth = TEETH[index];
      const spot = document.createElement("button");
      const number = document.createElement("span");

      spot.type = "button";
      spot.className = "tooth-spot";
      spot.tabIndex = 0;
      spot.style.setProperty("--x", `${x}%`);
      spot.style.setProperty("--y", `${y}%`);
      spot.style.setProperty("--w", `${width}%`);
      spot.style.setProperty("--h", `${height}%`);
      spot.setAttribute("aria-label", `Зуб ${index + 1}, ${tooth.name}, ${tooth.fdi}`);
      spot.title = `Зуб ${index + 1} · ${tooth.name}`;

      number.className = "tooth-spot__num";
      number.textContent = String(index + 1);
      number.setAttribute("aria-hidden", "true");
      spot.append(number);

      spot.addEventListener("click", () => select(index));

      spots.set(index, spot);
      spotsLayer.append(spot);
    });

    function select(index) {
      const tooth = index >= 0 ? TEETH[index] : null;

      if (tooth && tooth.jaw !== state.jaw) onJawChange(tooth.jaw);

      state.selected = index;
      spots.forEach((spot, spotIndex) => {
        spot.classList.toggle("is-active", spotIndex === index);
      });
      panel.show(index);
    }

    function setJaw(jaw) {
      const focused = jaw === "upper" || jaw === "lower";

      if (focused) {
        model.dataset.jaw = jaw;
      } else {
        delete model.dataset.jaw;
      }
    }

    return { select, setJaw };
  }

  /* ------------------------------------------------------------
     Procedural enamel: colour, roughness and bump maps
  ------------------------------------------------------------ */

  function seeded(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function paintEnamel(size, mode) {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;

    const ctx = canvas.getContext("2d");
    const rnd = seeded(mode === "color" ? 11 : mode === "rough" ? 29 : 47);
    const clamp = (value) => Math.max(0, Math.min(255, value));
    const color = mode === "color";

    /* Canvas top = incisal edge, bottom = cervical margin. */
    if (color) {
      const gradient = ctx.createLinearGradient(0, 0, 0, size);
      gradient.addColorStop(0, "#edf0ec");
      gradient.addColorStop(0.07, "#f6f6f1");
      gradient.addColorStop(0.28, "#fcf9f0");
      gradient.addColorStop(0.55, "#f9f2e2");
      gradient.addColorStop(0.78, "#f1e4c7");
      gradient.addColorStop(0.93, "#e8d5af");
      gradient.addColorStop(1, "#ddc79d");
      ctx.fillStyle = gradient;
    } else if (mode === "rough") {
      const gradient = ctx.createLinearGradient(0, 0, 0, size);
      gradient.addColorStop(0, "#7c7c7c");
      gradient.addColorStop(0.42, "#8d8d8d");
      gradient.addColorStop(1, "#a9a9a9");
      ctx.fillStyle = gradient;
    } else {
      ctx.fillStyle = "#808080";
    }

    ctx.fillRect(0, 0, size, size);

    const image = ctx.getImageData(0, 0, size, size);
    const data = image.data;
    const amount = color ? 6 : mode === "rough" ? 20 : 26;

    for (let i = 0; i < data.length; i += 4) {
      const noise = (rnd() - 0.5) * amount;
      data[i] = clamp(data[i] + noise);
      data[i + 1] = clamp(data[i + 1] + noise);
      data[i + 2] = clamp(data[i + 2] + noise);
    }

    ctx.putImageData(image, 0, 0);

    /* Incisal translucency — a faint cool veil at the very edge. */
    if (color) {
      const veil = ctx.createLinearGradient(0, 0, 0, size * 0.24);
      veil.addColorStop(0, "rgba(206,220,220,0.42)");
      veil.addColorStop(1, "rgba(206,220,220,0)");
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, size, size * 0.24);
    }

    /* Striae of Retzius: faint near-vertical growth bands. */
    for (let i = 0; i < 90; i += 1) {
      const x = rnd() * size;
      const drift = (rnd() - 0.5) * 26;

      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + drift, size * 0.34, x - drift, size * 0.72, x + drift * 0.5, size);

      if (color) {
        ctx.strokeStyle =
          rnd() > 0.55
            ? `rgba(255,255,255,${0.02 + rnd() * 0.05})`
            : `rgba(178,158,124,${0.012 + rnd() * 0.028})`;
        ctx.lineWidth = 0.6 + rnd() * 1.2;
      } else if (mode === "rough") {
        ctx.strokeStyle = `rgba(96,96,96,${0.04 + rnd() * 0.08})`;
        ctx.lineWidth = 0.8 + rnd() * 1.6;
      } else {
        ctx.strokeStyle = `rgba(52,52,52,${0.05 + rnd() * 0.12})`;
        ctx.lineWidth = 0.7 + rnd() * 1.4;
      }
      ctx.stroke();
    }

    /* Perikymata: fine wavy horizontal lines across the crown. */
    for (let i = 0; i < 58; i += 1) {
      const y = rnd() * size;

      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= size; x += 16) {
        ctx.lineTo(x, y + Math.sin(x * 0.05 + i) * 1.8);
      }

      if (color) {
        ctx.strokeStyle = `rgba(190,170,134,${0.018 + rnd() * 0.03})`;
      } else if (mode === "rough") {
        ctx.strokeStyle = `rgba(186,186,186,${0.03 + rnd() * 0.05})`;
      } else {
        ctx.strokeStyle = `rgba(74,74,74,${0.035 + rnd() * 0.06})`;
      }
      ctx.lineWidth = 0.5 + rnd() * 1.1;
      ctx.stroke();
    }

    /* Soft mamelon hints near the incisal edge (centred on the labial face). */
    if (color) {
      for (let i = 0; i < 3; i += 1) {
        const x = size * (0.25 + (i - 1) * 0.12);
        const band = ctx.createLinearGradient(x - size * 0.055, 0, x + size * 0.055, 0);
        band.addColorStop(0, "rgba(255,255,255,0)");
        band.addColorStop(0.5, "rgba(255,255,255,0.22)");
        band.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = band;
        ctx.fillRect(x - size * 0.055, 0, size * 0.11, size * 0.17);
      }
    }

    /* Cervical warmth and tiny stains near the gum line. */
    if (color) {
      for (let i = 0; i < 36; i += 1) {
        ctx.beginPath();
        ctx.fillStyle = `rgba(188,156,108,${0.02 + rnd() * 0.035})`;
        ctx.ellipse(
          rnd() * size,
          size * (0.76 + rnd() * 0.22),
          2 + rnd() * 7,
          1 + rnd() * 3,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }

    /* Enamel spots, pits and tiny surface defects. */
    for (let i = 0; i < 84; i += 1) {
      ctx.beginPath();
      if (color) {
        ctx.fillStyle = `rgba(255,255,255,${0.02 + rnd() * 0.045})`;
      } else if (mode === "rough") {
        ctx.fillStyle = `rgba(255,255,255,${0.035 + rnd() * 0.05})`;
      } else {
        ctx.fillStyle = `rgba(214,214,214,${0.04 + rnd() * 0.08})`;
      }
      ctx.arc(rnd() * size, rnd() * size, 0.7 + rnd() * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    return canvas;
  }

  function makeEnamelTextureSet(THREE, anisotropy) {
    const map = new THREE.CanvasTexture(paintEnamel(512, "color"));
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1, 1);
    map.anisotropy = anisotropy;

    const roughnessMap = new THREE.CanvasTexture(paintEnamel(512, "rough"));
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(1, 1);
    roughnessMap.anisotropy = anisotropy;

    const bumpMap = new THREE.CanvasTexture(paintEnamel(512, "bump"));
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(1, 1);
    bumpMap.anisotropy = anisotropy;

    return { map, roughnessMap, bumpMap };
  }

  function makeHaloTexture(THREE) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;

    const ctx = canvas.getContext("2d");
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "rgba(255,245,224,0.95)");
    gradient.addColorStop(0.3, "rgba(212,197,169,0.55)");
    gradient.addColorStop(1, "rgba(212,197,169,0)");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  /* ------------------------------------------------------------
     Dental arch: a U-shaped curve. Each tooth is placed by its
     mesiodistal width, so neighbouring crowns meet at a contact
     point instead of floating apart or overlapping.
  ------------------------------------------------------------ */

  const ARCH_GUIDE = [
    [2.6, -2.55],
    [2.76, -1.9],
    [2.87, -1.2],
    [2.82, -0.5],
    [2.56, 0.25],
    [2.06, 0.9],
    [1.26, 1.27],
    [0.46, 1.41],
    [0, 1.43],
    [-0.46, 1.41],
    [-1.26, 1.27],
    [-2.06, 0.9],
    [-2.56, 0.25],
    [-2.82, -0.5],
    [-2.87, -1.2],
    [-2.76, -1.9],
    [-2.6, -2.55],
  ];

  const ARCH_RATIO = { incisor: 0.8, canine: 0.78, premolar: 0.85, molar: 1.12 };

  const ARCH = { ready: false, curve: null, teeth: [], contacts: [], length: 0 };

  function buildArch(THREE) {
    if (ARCH.ready) return ARCH;

    ARCH.curve = new THREE.CatmullRomCurve3(
      ARCH_GUIDE.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      false,
      "catmullrom",
      0.5
    );
    ARCH.length = ARCH.curve.getLength();

    const widths = [];
    for (let i = 0; i < 16; i += 1) {
      const tooth = TEETH[i];
      widths.push(ARCH_RATIO[tooth.type] * Math.pow(tooth.variation, 0.7));
    }

    const total = widths.reduce((sum, width) => sum + width, 0);
    const tail = 0.32;
    const scale = (ARCH.length - tail * 2) / total;

    let cursor = tail;
    for (let i = 0; i < 16; i += 1) {
      const width = widths[i] * scale;
      ARCH.teeth.push({
        x: 0,
        z: 0,
        yaw: 0,
        width,
        arc: (cursor + width / 2) / ARCH.length,
      });
      cursor += width;
      if (i < 15) ARCH.contacts.push(cursor / ARCH.length);
    }

    ARCH.teeth.forEach((slot) => {
      const point = ARCH.curve.getPointAt(slot.arc);
      const tangent = ARCH.curve.getTangentAt(slot.arc);
      slot.x = point.x;
      slot.z = point.z;
      slot.yaw = Math.atan2(tangent.z, -tangent.x);
    });

    ARCH.ready = true;
    return ARCH;
  }

  function papillaAt(u) {
    let amount = 0;
    for (let i = 0; i < ARCH.contacts.length; i += 1) {
      const distance = Math.abs(u - ARCH.contacts[i]);
      amount = Math.max(amount, Math.max(0, 1 - distance / 0.017));
    }
    return amount * amount;
  }

  /* ------------------------------------------------------------
     Anatomical crown: superellipse cross-section, cervical
     constriction, cusped occlusal table and fissures.
  ------------------------------------------------------------ */

  const CROWN_SHAPE = {
    incisor: { depth: 0.6, height: 1.16, power: 3.4, xExp: 0.16, zExp: 0.82, cingulum: 0.16, fossa: 0.05 },
    canine: { depth: 0.76, height: 1.3, power: 2.95, xExp: 0.3, zExp: 0.66, cingulum: 0.14, fossa: 0.03 },
    premolar: { depth: 0.94, height: 1.02, power: 2.6, xExp: 0.5, zExp: 0.54, cingulum: 0.05, fossa: 0 },
    molar: { depth: 1, height: 0.82, power: 2.35, xExp: 0.56, zExp: 0.56, cingulum: 0, fossa: 0 },
  };

  const CROWN_RADIUS = {
    incisor: [[0, 0.7], [0.12, 0.83], [0.26, 0.93], [0.42, 0.972], [0.58, 0.993], [0.74, 1], [0.88, 0.988]],
    canine: [[0, 0.74], [0.12, 0.85], [0.26, 0.94], [0.42, 0.985], [0.58, 1], [0.74, 0.996], [0.88, 0.98]],
    premolar: [[0, 0.78], [0.12, 0.885], [0.26, 0.955], [0.42, 0.992], [0.6, 1], [0.76, 0.992], [0.88, 0.972]],
    molar: [[0, 0.8], [0.12, 0.9], [0.26, 0.965], [0.42, 0.996], [0.6, 1], [0.78, 0.994], [0.88, 0.976]],
  };

  function createCrownGeometry(THREE, tooth, widthOverride) {
    const shape = CROWN_SHAPE[tooth.type];
    const width = widthOverride || tooth.width || 0.6;
    const seed = ((tooth.index * 61) % 13) / 13;
    const phase = (seed - 0.5) * 0.22;
    const rx = width * 0.497;
    const rz = width * 0.497 * shape.depth;
    const height = width * shape.height * (0.98 + seed * 0.04);
    const exponent = 2 / shape.power;
    const SEGMENTS = 72;
    const SIDE = 12;
    const RIM = 0.88;

    function radiusAt(v) {
      for (let i = 1; i < CROWN_RADIUS[tooth.type].length; i += 1) {
        if (v <= CROWN_RADIUS[tooth.type][i][0]) {
          const [v0, r0] = CROWN_RADIUS[tooth.type][i - 1];
          const [v1, r1] = CROWN_RADIUS[tooth.type][i];
          return r0 + ((r1 - r0) * (v - v0)) / (v1 - v0);
        }
      }
      return CROWN_RADIUS[tooth.type][CROWN_RADIUS[tooth.type].length - 1][1];
    }

    function occlusal(u, t) {
      const cuspVariation = 1 + (seed - 0.5) * 0.12;

      if (tooth.type === "molar") {
        const cusp = Math.pow(0.5 + 0.5 * Math.cos(4 * (u - Math.PI / 4 - phase)), 3.2);
        const groove = Math.pow(Math.abs(Math.cos(2 * (u - phase))), 10);
        const margin = Math.pow(Math.abs(Math.cos(u)), 8);
        return (
          height *
          (0.17 * cuspVariation * cusp * Math.sin(Math.PI * Math.pow(t, 0.8)) -
            0.045 * groove * Math.pow(1 - t, 1.2) -
            0.05 * Math.pow(1 - t, 2.4) +
            0.018 * margin * t)
        );
      }
      if (tooth.type === "premolar") {
        const cusp = Math.pow(0.5 + 0.5 * Math.cos(2 * (u - Math.PI / 2 - phase)), 2.6);
        const groove = Math.pow(Math.abs(Math.cos(u - phase)), 10);
        return (
          height *
          (0.16 * cuspVariation * cusp * Math.sin(Math.PI * Math.pow(t, 0.8)) -
            0.04 * groove * Math.pow(1 - t, 1.2) -
            0.035 * Math.pow(1 - t, 2.4))
        );
      }
      if (tooth.type === "canine") {
        return height * 0.24 * cuspVariation * Math.pow(1 - t, 1.3);
      }
      return height * 0.022 * Math.sin(Math.PI * t);
    }

    /* Cross-section, with very subtle developmental lobes. */
    const section = [];
    for (let j = 0; j < SEGMENTS; j += 1) {
      const u = (j / SEGMENTS) * Math.PI * 2;
      const c = Math.cos(u);
      const s = Math.sin(u);
      const lobe = 1 + 0.01 * Math.cos((tooth.type === "incisor" ? 3 : 5) * u + Math.PI / 2);
      section.push({
        u,
        x: Math.sign(c) * Math.pow(Math.abs(c), exponent) * rx * lobe,
        z: Math.sign(s) * Math.pow(Math.abs(s), exponent) * rz * lobe,
      });
    }

    const rings = [];
    const ringV = [];

    /* Side walls: cervical constriction, lingual cingulum and fossa. */
    for (let i = 0; i < SIDE; i += 1) {
      const v = (i / (SIDE - 1)) * RIM;
      const r = radiusAt(v);
      const cingulum = shape.cingulum * rx * Math.exp(-Math.pow((v - 0.24) / 0.15, 2));
      const fossa = shape.fossa * rx * Math.exp(-Math.pow((v - 0.56) / 0.17, 2));

      rings.push(
        section.map((point) => {
          const lingual = Math.max(0, -Math.sin(point.u));
          const weight = lingual * lingual;
          return [
            point.x * r,
            height * v,
            point.z * r + (fossa - cingulum) * weight,
          ];
        })
      );
      ringV.push(v);
    }

    /* Occlusal table: cusps, fissures and a wide incisal ridge. */
    const rimRadius = radiusAt(RIM);
    const rimY = height * RIM;
    [0.95, 0.88, 0.79, 0.68, 0.56, 0.43, 0.3, 0.16].forEach((t) => {
      const xs = Math.pow(t, shape.xExp) * rimRadius;
      const zs = Math.pow(t, shape.zExp) * rimRadius;
      rings.push(
        section.map((point) => [
          point.x * xs,
          rimY + occlusal(point.u, t),
          point.z * zs,
        ])
      );
      ringV.push(RIM + (1 - t) * 0.12);
    });

    const positions = [];
    const uvs = [];
    const indices = [];

    rings.forEach((ring, ringIndex) => {
      ring.forEach(([x, y, z], segmentIndex) => {
        positions.push(x, y, z);
        uvs.push(segmentIndex / SEGMENTS, ringV[ringIndex]);
      });
    });

    const centerIndex = positions.length / 3;
    positions.push(0, rimY + occlusal(0, 0), 0);
    uvs.push(0.5, 1);

    for (let i = 0; i < rings.length - 1; i += 1) {
      for (let j = 0; j < SEGMENTS; j += 1) {
        const next = (j + 1) % SEGMENTS;
        const a = i * SEGMENTS + j;
        const b = i * SEGMENTS + next;
        const c = (i + 1) * SEGMENTS + j;
        const d = (i + 1) * SEGMENTS + next;
        indices.push(a, c, b, b, c, d);
      }
    }

    const last = (rings.length - 1) * SEGMENTS;
    for (let j = 0; j < SEGMENTS; j += 1) {
      indices.push(last + j, centerIndex, last + ((j + 1) % SEGMENTS));
    }

    /* Close the cervical opening; it sits inside the gingiva. */
    const rootIndex = positions.length / 3;
    positions.push(0, -0.07, 0);
    uvs.push(0.5, 0);
    for (let j = 0; j < SEGMENTS; j += 1) {
      indices.push(j, (j + 1) % SEGMENTS, rootIndex);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();

    return geometry;
  }

  /* ------------------------------------------------------------
     Gingiva: a full denture base. A closed profile is swept along
     the arch — buccal shelf, ridge crest, lingual wall — and the
     palate / floor of the mouth is lofted across the horseshoe.
  ------------------------------------------------------------ */

  function createGingivaGeometry(THREE, jaw) {
    const arch = buildArch(THREE);
    const dir = jaw === "upper" ? 1 : -1;
    const SEGMENTS = 260;
    const PLATE_SEGMENTS = 110;

    /* [offset from the arch curve, depth away from the bite plane] */
    const PROFILE = [
      [0.4, 0], [0.485, 0.145], [0.552, 0.43], [0.538, 0.75], [0.458, 1.04],
      [0.296, 1.23], [0.04, 1.3], [-0.24, 1.27], [-0.425, 1.18],
      [-0.515, 0.96], [-0.54, 0.64], [-0.495, 0.27], [-0.42, 0],
    ];
    const size = PROFILE.length;
    const positions = [];
    const uvs = [];
    const colors = [];
    const indices = [];

    const points = [];
    const tangents = [];
    for (let i = 0; i <= SEGMENTS; i += 1) {
      const t = i / SEGMENTS;
      points.push(arch.curve.getPointAt(t));
      tangents.push(arch.curve.getTangentAt(t));
    }

    /* Base body. */
    for (let i = 0; i <= SEGMENTS; i += 1) {
      const t = i / SEGMENTS;
      const point = points[i];
      const tangent = tangents[i];
      const nx = tangent.z;
      const nz = -tangent.x;
      const papilla = papillaAt(t);
      const margin = -(0.014 + papilla * 0.05) * dir;
      const taper = 0.44 + 0.56 * Math.min(1, Math.min(t, 1 - t) / 0.05);

      PROFILE.forEach(([offset, depth], j) => {
        const weight = Math.max(0, 1 - depth / 0.15);
        const y = (depth + margin * weight) * dir;
        positions.push(point.x + nx * offset * taper, y, point.z + nz * offset * taper);
        uvs.push(t * 12, j / size);
        const shade =
          0.74 +
          0.16 * Math.min(1, depth / 0.32) -
          0.1 * Math.max(0, 1 - depth / 0.1);
        colors.push(shade, shade, shade);
      });
    }

    for (let i = 0; i < SEGMENTS; i += 1) {
      for (let j = 0; j < size; j += 1) {
        const next = (j + 1) % size;
        const a = i * size + j;
        const b = i * size + next;
        const c = (i + 1) * size + j;
        const d = (i + 1) * size + next;
        indices.push(a, c, b, b, c, d);
      }
    }

    /* Close both horseshoe ends. */
    [0, SEGMENTS * size].forEach((start) => {
      let cx = 0;
      let cy = 0;
      let cz = 0;
      for (let j = 0; j < size; j += 1) {
        cx += positions[(start + j) * 3];
        cy += positions[(start + j) * 3 + 1];
        cz += positions[(start + j) * 3 + 2];
      }
      const center = positions.length / 3;
      positions.push(cx / size, cy / size, cz / size);
      uvs.push(0.5, 0.5);
      colors.push(0.8, 0.8, 0.8);
      for (let j = 0; j < size; j += 1) {
        indices.push(start + j, center, start + ((j + 1) % size));
      }
    });

    /* Palate for the upper jaw, floor of the mouth for the lower one. */
    const centroid = new THREE.Vector3();
    points.forEach((point) => centroid.add(point));
    centroid.divideScalar(points.length);

    const rim = [];
    const rimT = [];
    for (let i = 0; i <= PLATE_SEGMENTS; i += 1) {
      const t = i / PLATE_SEGMENTS;
      const point = arch.curve.getPointAt(t);
      const tangent = arch.curve.getTangentAt(t);
      let nx = tangent.z;
      let nz = -tangent.x;
      const length = Math.hypot(nx, nz) || 1;
      nx /= length;
      nz /= length;

      const outward = Math.hypot(point.x + nx - centroid.x, point.z + nz - centroid.z);
      const inward = Math.hypot(point.x - nx - centroid.x, point.z - nz - centroid.z);
      if (inward > outward) {
        nx = -nx;
        nz = -nz;
      }

      const taper = 0.44 + 0.56 * Math.min(1, Math.min(t, 1 - t) / 0.05);
      rim.push(
        new THREE.Vector3(
          point.x + nx * 0.415 * taper,
          0.18 * dir,
          point.z + nz * 0.415 * taper
        )
      );
      rimT.push(t);
    }

    const PLATE_RINGS = [0, 0.3, 0.58, 0.8];
    const plateStart = positions.length / 3;

    PLATE_RINGS.forEach((k, ringIndex) => {
      rim.forEach((point, i) => {
        const x = point.x + (centroid.x - point.x) * k;
        const z = point.z + (centroid.z - point.z) * k;
        const y = dir * (0.18 + 0.95 * k * k);
        positions.push(x, y, z);
        uvs.push(rimT[i] * 9, ringIndex / PLATE_RINGS.length);
        const shade = 0.72 + 0.09 * k;
        colors.push(shade, shade, shade);
      });
    });

    const centerIndex = positions.length / 3;
    positions.push(centroid.x, dir * 1.14, centroid.z);
    uvs.push(0.5, 1);
    colors.push(0.68, 0.68, 0.68);

    const ringSize = rim.length;
    for (let r = 0; r < PLATE_RINGS.length - 1; r += 1) {
      for (let i = 0; i < ringSize - 1; i += 1) {
        const a = plateStart + r * ringSize + i;
        const b = a + 1;
        const c = a + ringSize;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const lastRing = plateStart + (PLATE_RINGS.length - 1) * ringSize;
    for (let i = 0; i < ringSize - 1; i += 1) {
      indices.push(lastRing + i, centerIndex, lastRing + i + 1);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();

    return geometry;
  }

  function makeStudioEnvironment(THREE, renderer) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    const sky = ctx.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, "#fffaf0");
    sky.addColorStop(0.36, "#f4ead9");
    sky.addColorStop(0.52, "#a99a83");
    sky.addColorStop(0.62, "#4a443c");
    sky.addColorStop(1, "#14130f");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 512);

    ctx.save();
    ctx.filter = "blur(34px)";
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.fillRect(120, 40, 300, 120);
    ctx.fillStyle = "rgba(255,246,228,0.8)";
    ctx.fillRect(640, 70, 220, 90);
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fillRect(430, 20, 120, 60);
    ctx.restore();

    ctx.save();
    ctx.filter = "blur(50px)";
    ctx.fillStyle = "rgba(192,140,96,0.35)";
    ctx.fillRect(250, 400, 560, 110);
    ctx.restore();

    const texture = new THREE.CanvasTexture(canvas);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.colorSpace = THREE.SRGBColorSpace;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const environment = pmrem.fromEquirectangular(texture).texture;
    pmrem.dispose();
    texture.dispose();

    return environment;
  }

  /* ------------------------------------------------------------
     WebGL scene
  ------------------------------------------------------------ */

  function init3D(THREE, onJawChange) {
    const stage = viewer.querySelector("[data-tooth-stage]");
    const canvas = viewer.querySelector("[data-tooth-canvas]");
    const loading = viewer.querySelector("[data-tooth-loading]");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 120);
    const ELEVATION = (-2 * Math.PI) / 180;
    camera.position.set(0, Math.sin(ELEVATION) * 10, Math.cos(ELEVATION) * 10);
    camera.lookAt(0, 0.05, 0);

    const model = new THREE.Group();
    model.rotation.y = -0.04;
    scene.add(model);

    if (THREE.PMREMGenerator) {
      scene.environment = makeStudioEnvironment(THREE, renderer);
    }

    scene.add(new THREE.HemisphereLight(0xfff6ea, 0x3a352e, 0.7));

    const key = new THREE.DirectionalLight(0xfff3e2, 2.1);
    key.position.set(4.2, 8, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -4.8;
    key.shadow.camera.right = 4.8;
    key.shadow.camera.top = 4.8;
    key.shadow.camera.bottom = -4.8;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 28;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.022;
    scene.add(key);

    const fill = new THREE.DirectionalLight(0xffe2cc, 0.5);
    fill.position.set(-5, 3, 4);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xffd9a8, 0.8);
    rim.position.set(-2, 5, -7);
    scene.add(rim);

    const anisotropy = renderer.capabilities.getMaxAnisotropy
      ? renderer.capabilities.getMaxAnisotropy()
      : 4;
    const textures = makeEnamelTextureSet(THREE, anisotropy);

    const gumBump = textures.bumpMap.clone();
    gumBump.needsUpdate = true;
    gumBump.repeat.set(1, 1);

    function createGumMaterial() {
      return new THREE.MeshPhysicalMaterial({
        color: 0xdb8a80,
        vertexColors: true,
        roughness: 0.56,
        clearcoat: 0.24,
        clearcoatRoughness: 0.55,
        sheen: 0.3,
        sheenColor: new THREE.Color(0xffd9d2),
        sheenRoughness: 0.78,
        side: THREE.DoubleSide,
        bumpMap: gumBump,
        bumpScale: 0.004,
        envMapIntensity: 0.85,
      });
    }

    const gumViews = {};
    const arch = buildArch(THREE);
    const ARCH_OFFSET = 0.78;
    const arches = { upper: new THREE.Group(), lower: new THREE.Group() };
    arches.upper.position.y = ARCH_OFFSET;
    arches.lower.position.y = -ARCH_OFFSET;
    model.add(arches.upper, arches.lower);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeHaloTexture(THREE),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    halo.visible = false;
    model.add(halo);

    const pickables = [];
    const views = [];

    ["upper", "lower"].forEach((jaw) => {
      const armature = arches[jaw];
      const upper = jaw === "upper";

      const gumMaterial = createGumMaterial();
      const gums = new THREE.Mesh(createGingivaGeometry(THREE, jaw), gumMaterial);
      gums.castShadow = true;
      gums.receiveShadow = true;
      armature.add(gums);
      gumViews[jaw] = { material: gumMaterial, targetOpacity: 1 };

      TEETH.forEach((tooth) => {
        if (tooth.jaw !== jaw) return;

        const slot = arch.teeth[tooth.archIndex];
        const geometry = createCrownGeometry(THREE, tooth, slot.width);
        const crownHeight = geometry.boundingBox.max.y;

        /* The cervical line sits on the arch plane, the gums wrap it. */
        const pivot = new THREE.Group();
        pivot.position.set(slot.x, 0, slot.z);
        pivot.rotation.y = slot.yaw;
        armature.add(pivot);

        const flip = new THREE.Group();
        flip.rotation.x = upper ? Math.PI : 0;
        pivot.add(flip);

        const tint = ((tooth.index * 37) % 11) / 11 - 0.5;
        const material = new THREE.MeshPhysicalMaterial({
          map: textures.map,
          roughnessMap: textures.roughnessMap,
          bumpMap: textures.bumpMap,
          bumpScale: 0.016,
          color: new THREE.Color().setHSL(
            0.095 + tint * 0.006,
            0.055 + Math.abs(tint) * 0.03,
            0.945 + tint * 0.012
          ),
          roughness: 0.5,
          metalness: 0,
          ior: 1.55,
          specularIntensity: 0.85,
          clearcoat: 0.28,
          clearcoatRoughness: 0.34,
          envMapIntensity: 1,
          transmission: 0,
          thickness: 0.5,
          attenuationColor: new THREE.Color(0xf6e9d0),
          attenuationDistance: 1.6,
          emissive: new THREE.Color(0x000000),
          emissiveIntensity: 0.45,
        });

        const crown = new THREE.Mesh(geometry, material);
        crown.castShadow = true;
        crown.receiveShadow = true;
        crown.userData.index = tooth.index;
        flip.add(crown);
        pickables.push(crown);

        views[tooth.index] = {
          tooth,
          pivot,
          flip,
          material,
          height: crownHeight,
          baseColor: material.color.clone(),
          targetOpacity: 1,
        };
      });
    });

    const baseEmissive = new THREE.Color(0x000000);
    const selectColor = new THREE.Color(0xf0d9a8);
    const selectEmissive = new THREE.Color(0x7a5418);

    /* Frame the finished jaw — the base makes it wider than the bite arch. */
    const bounds = new THREE.Box3();
    bounds.expandByObject(arches.upper);
    bounds.expandByObject(arches.lower);
    const boundsSize = new THREE.Vector3();
    bounds.getSize(boundsSize);

    let selected = -1;
    let hovered = -1;
    let interactingUntil = 0;

    function select(index) {
      if (index >= 0 && TEETH[index] && TEETH[index].jaw !== state.jaw) {
        onJawChange(TEETH[index].jaw);
      }

      state.selected = index;
      selected = index;
      interactingUntil = performance.now() + 6000;

      if (index < 0 || !views[index]) {
        halo.visible = false;
      } else {
        const entry = views[index];
        const upper = entry.tooth.jaw === "upper";
        const jawOffset = upper ? ARCH_OFFSET : -ARCH_OFFSET;
        const y =
          jawOffset +
          entry.pivot.position.y +
          (upper ? -1 : 1) * entry.height * 0.55;
        const scale = 0.7 + entry.height * 0.85;

        halo.position.set(entry.pivot.position.x, y, entry.pivot.position.z);
        halo.scale.set(scale, scale * 1.08, 1);
        halo.visible = true;
      }

      panel.show(index);
    }

    function setJaw(jaw) {
      const focused = jaw === "upper" || jaw === "lower";

      views.forEach((entry) => {
        if (entry) {
          entry.targetOpacity = focused && entry.tooth.jaw !== jaw ? 0.24 : 1;
        }
      });

      Object.keys(gumViews).forEach((name) => {
        gumViews[name].targetOpacity = focused && name !== jaw ? 0.18 : 1;
      });
    }

    /* Pointer interaction: drag rotates, a short press selects. */
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let dragging = false;
    let moved = 0;
    let lastX = 0;
    let lastY = 0;

    function pick(event) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      return hits.length ? hits[0].object.userData.index : -1;
    }

    canvas.addEventListener("pointerdown", (event) => {
      dragging = true;
      moved = 0;
      lastX = event.clientX;
      lastY = event.clientY;
      interactingUntil = performance.now() + 6000;

      if (event.pointerType === "mouse" && canvas.setPointerCapture) {
        canvas.setPointerCapture(event.pointerId);
      }
    });

    canvas.addEventListener("pointermove", (event) => {
      if (!dragging) {
        if (event.pointerType !== "mouse") return;
        const index = pick(event);
        if (index !== hovered) {
          hovered = index;
          canvas.style.cursor = index >= 0 ? "pointer" : "grab";
          canvas.dataset.cursorLabel = index >= 0 ? "выбрать" : "повернуть";
        }
        return;
      }

      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;

      /* On touch, a vertical gesture should scroll the page instead. */
      if (event.pointerType === "touch" && Math.abs(dy) > Math.abs(dx)) {
        dragging = false;
        return;
      }

      lastX = event.clientX;
      lastY = event.clientY;
      moved += Math.abs(dx) + Math.abs(dy);

      model.rotation.y += dx * 0.0065;
      model.rotation.x = Math.max(-0.16, Math.min(0.16, model.rotation.x + dy * 0.0035));
    });

    canvas.addEventListener("pointerup", (event) => {
      if (!dragging) return;
      dragging = false;

      if (moved < 6) {
        select(pick(event));
      }
    });

    canvas.addEventListener("pointercancel", () => {
      dragging = false;
      hovered = -1;
    });

    canvas.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "mouse") {
        dragging = false;
        hovered = -1;
        canvas.style.cursor = "grab";
        canvas.dataset.cursorLabel = "повернуть";
      }
    });

    /* Resize: frame the whole model, whatever the stage proportions. */
    function fitCamera() {
      const halfFov = (camera.fov * Math.PI) / 360;
      const byHeight = (boundsSize.y * 0.5) / Math.tan(halfFov);
      const byWidth = (boundsSize.x * 0.5) / (Math.tan(halfFov) * camera.aspect);
      const distance = Math.max(byHeight, byWidth) * 1.12;
      camera.position.set(
        0,
        Math.sin(ELEVATION) * distance,
        Math.cos(ELEVATION) * distance
      );
      camera.lookAt(0, 0.02, 0);
      camera.updateProjectionMatrix();
    }

    function resize() {
      const rect = stage.getBoundingClientRect();
      const width = Math.max(1, rect.width);
      const height = Math.max(1, rect.height);

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      fitCamera();
    }

    if ("ResizeObserver" in window) {
      new ResizeObserver(resize).observe(stage);
    }
    window.addEventListener("resize", resize, { passive: true });
    resize();

    const clock = new THREE.Clock();

    function frame() {
      const dt = Math.min(clock.getDelta(), 0.05);
      const ease = Math.min(1, dt * 9);

      if (!reduceMotion && performance.now() > interactingUntil) {
        model.rotation.y += dt * 0.075;
      }

      views.forEach((entry, index) => {
        if (!entry) return;

        const isSelected = index === selected;
        const isHovered = index === hovered && !isSelected;
        const targetScale = isSelected ? 1.08 : isHovered ? 1.03 : 1;
        const targetLift = isSelected ? 0.09 : isHovered ? 0.035 : 0;

        entry.flip.scale.x += (targetScale - entry.flip.scale.x) * ease;
        entry.flip.scale.y += (targetScale - entry.flip.scale.y) * ease;
        entry.flip.scale.z += (targetScale - entry.flip.scale.z) * ease;
        entry.flip.position.y += (targetLift - entry.flip.position.y) * ease;

        entry.material.color.lerp(isSelected ? selectColor : entry.baseColor, Math.min(1, dt * 9));
        entry.material.emissive.lerp(isSelected ? selectEmissive : baseEmissive, Math.min(1, dt * 9));
        entry.material.opacity += (entry.targetOpacity - entry.material.opacity) * ease;

        const transparent = entry.material.opacity < 0.995;
        entry.material.transparent = transparent;
        entry.material.depthWrite = !transparent;
      });

      Object.keys(gumViews).forEach((name) => {
        const material = gumViews[name].material;
        material.opacity += (gumViews[name].targetOpacity - material.opacity) * ease;
        const transparent = material.opacity < 0.995;
        material.transparent = transparent;
        material.depthWrite = !transparent;
      });

      halo.material.opacity += ((selected >= 0 ? 0.55 : 0) - halo.material.opacity) * ease;
      halo.visible = halo.material.opacity > 0.01;

      renderer.render(scene, camera);
    }

    renderer.setAnimationLoop(frame);

    if (loading) loading.hidden = true;

    return { select, setJaw };
  }

  /* ------------------------------------------------------------
     Fallback chart without WebGL
  ------------------------------------------------------------ */

  function initFallback(onJawChange) {
    viewer.classList.add("is-fallback");

    const stage = viewer.querySelector("[data-tooth-stage]");
    const loading = viewer.querySelector("[data-tooth-loading]");
    const hint = viewer.querySelector("[data-tooth-hint]");

    if (loading) loading.hidden = true;
    if (hint) hint.textContent = "Выберите зуб на схеме";

    const chart = document.createElement("div");
    chart.className = "tooth-arch-fallback";

    const chips = [];

    TEETH.forEach((tooth) => {
      const i = tooth.archIndex;
      const x = 4.5 + (i / 15) * 91;
      const arc = Math.abs(i - 7.5) / 7.5;
      const y = tooth.jaw === "upper" ? 26 + arc * 9 : 74 - arc * 9;

      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "tooth-chip";
      chip.dataset.jaw = tooth.jaw;
      chip.style.left = `${x}%`;
      chip.style.top = `${y}%`;
      chip.style.transform = `translate(-50%, -50%) rotate(${((i - 7.5) / 7.5) * 11}deg)`;
      chip.setAttribute("aria-label", `${tooth.name}, зуб ${tooth.fdi}`);
      chip.title = `${tooth.name} · ${tooth.fdi}`;
      chip.addEventListener("click", () => select(tooth.index));

      chart.append(chip);
      chips[tooth.index] = chip;
    });

    stage.append(chart);

    function select(index) {
      if (index >= 0 && TEETH[index] && TEETH[index].jaw !== state.jaw) {
        onJawChange(TEETH[index].jaw);
      }

      state.selected = index;
      chips.forEach((chip, chipIndex) => {
        chip.classList.toggle("is-selected", chipIndex === index);
      });
      panel.show(index);
    }

    function setJaw(jaw) {
      const focused = jaw === "upper" || jaw === "lower";

      chips.forEach((chip, chipIndex) => {
        chip.classList.toggle("is-dim", focused && TEETH[chipIndex].jaw !== jaw);
      });
    }

    return { select, setJaw };
  }

  /* All scene helpers and constants are initialised by this point. */
  let controller;

  if (viewer.querySelector("[data-tooth-model]")) {
    controller = initImage(setJawState);
  } else if (window.THREE) {
    try {
      controller = init3D(window.THREE, setJawState);
    } catch (error) {
      console.error("Tooth viewer: WebGL scene unavailable.", error);
      controller = initFallback(setJawState);
    }
  } else {
    controller = initFallback(setJawState);
  }

  view.select = controller.select;
  view.setJaw = controller.setJaw;

  /* Start with both jaws fully visible; dimming starts on the first jaw choice. */
  view.setJaw(null);
})();
