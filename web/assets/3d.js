import {createRoomOverlay} from './room-overlay.js';
import * as THREE from './vendor/three.module.js';
    import { OrbitControls } from './vendor/addons/controls/OrbitControls.js';
    import { Sky } from './vendor/addons/objects/Sky.js';
    import { EffectComposer } from './vendor/addons/postprocessing/EffectComposer.js';
    import { RenderPass } from './vendor/addons/postprocessing/RenderPass.js';
    import { UnrealBloomPass } from './vendor/addons/postprocessing/UnrealBloomPass.js';
    import { OutputPass } from './vendor/addons/postprocessing/OutputPass.js';
    import { SSAOPass } from './vendor/addons/postprocessing/SSAOPass.js';

    if (window.pdfjsLib) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdfjs/pdf.worker.min.js';
    }

const STYLE_RULES = {
  xinzhongshi: {
    label: '新中式 · 浅墙深框',
    neo: true,
    wallColor: 0xf2efe8,
    wallRough: 0.66,
    plinthColor: 0x4a4d51,
    roofColor: 0x33373d,
    roofRough: 0.78,
    trimColor: 0x2c2f33,
    metalnessTrim: 0.45,
    woodColor: 0x4a3a2b,
    doorColor: 0x4a3a2b,
    courtyardWallColor: 0xefece5,
    pavingColor: 0xb3aea3,
    pbr: 'plaster'
  },
  xinjie: {
    label: '新街街道 · 粉墙黛瓦',
    wallColor: 0xf4f2ec,
    plinthColor: 0x5f6773,
    roofColor: 0x262d36,
    trimColor: 0x33373d,
    courtyardWallColor: 0xf0ede6,
    pavingColor: 0x9aa3ad
  },
      zhedong: {
        label: '浙东民居 · 青砖灰瓦',
        wallColor: 0x737982,
        pbr: 'bricks',
        plinthColor: 0x454d59,
        roofColor: 0x2e343d,
    trimColor: 0x3a3d43,
        courtyardWallColor: 0x7c828c,
        pavingColor: 0x868d96
      },
      modern: {
        label: '现代新农居 · 浅灰真石漆',
        wallColor: 0xd4d9df,
        plinthColor: 0x3f4c5e,
        roofColor: 0x363e48,
        trimColor: 0x2b3544,
        courtyardWallColor: 0xcbd1d8,
        pavingColor: 0x9ba3ac
      },
      minnan: {
        label: '闽南式 · 红砖白石燕尾脊',
        wallColor: 0x9c4a38,
        wallRough: 0.88,
        plinthColor: 0xcfc6b4,
        roofColor: 0x8e3a2f,
        trimColor: 0xefe7d9,
        metalnessTrim: 0.08,
        woodColor: 0x5a2f22,
        doorColor: 0x5a2f22,
        courtyardWallColor: 0xa24b3b,
        pavingColor: 0xb8ae9d,
        stoneColor: 0xe7dfd0,
        pbr: 'bricks'
      },
      huizhou: {
        label: '徽派 · 粉墙黛瓦马头墙',
        wallColor: 0xf2f0e9,
        wallRough: 0.7,
        plinthColor: 0x5d6166,
        roofColor: 0x2d3237,
        roofRough: 0.8,
        trimColor: 0x2e3237,
        woodColor: 0x4a3124,
        doorColor: 0x4a3124,
        courtyardWallColor: 0xf1efe8,
        pavingColor: 0x9da1a4,
        stoneColor: 0xcfcbc2,
        pbr: 'plaster'
      },
      suzhou: {
        label: '苏式园林 · 粉墙黛瓦',
        wallColor: 0xf3f2ec,
        wallRough: 0.72,
        plinthColor: 0x5f6468,
        roofColor: 0x30363a,
        roofRough: 0.8,
        trimColor: 0x3c4144,
        woodColor: 0x5a3a29,
        doorColor: 0x5a3a29,
        courtyardWallColor: 0xf1f0ea,
        pavingColor: 0x9ea2a2,
        stoneColor: 0xbfc0ba,
        pbr: 'plaster'
      },
      european: {
        label: '欧式 · 石材线脚与拱窗',
        wallColor: 0xe8dfcf,
        wallRough: 0.68,
        plinthColor: 0x8c877c,
        roofColor: 0x4a525a,
        roofRough: 0.76,
        trimColor: 0xd7cbb7,
        metalnessTrim: 0.1,
        woodColor: 0x5a3a28,
        doorColor: 0x5a3a28,
        courtyardWallColor: 0xe5dccb,
        pavingColor: 0xb1aa9c,
        stoneColor: 0xd9cfbd,
        pbr: 'plaster'
      }
    };

let activeStyleKey = 'xinzhongshi';
    let overlayTexture = null;
    let parsedData = null;   // 图纸解析结果（轮廓/层数/风貌），有则按真实轮廓生成
    let selectedFile = null; // 用户选中的 PDF（点「生成」后才解析）
    let activeProjectMeta = null; // 当前方案项目，用于显示属地院墙要求
    let courtyardRenderContext = null; // 当前场景的院墙源网格/工具，用于同步 AI 渲染
    let generatedPdfActive = false; // 当前显示的是方案页生成的本版 PDF（可回写出图）
    let pdfCourtyardWall = null; // 当前已生成 PDF/审图里的院墙参数

    // 1. 渲染器与后期合成器初始化
    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0xcfd6d8, 0.0038);
    scene.fog = fog;

    const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 4000);
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    document.body.appendChild(renderer.domElement);

    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.18,
      0.55,
      0.86
    );
    composer.addPass(bloomPass);

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    // 精美渲染（默认关）：环境光遮蔽 SSAO，来自 three.js 官方仓库（GitHub: mrdoob/three.js）
    let ssaoPass = null;
    function setFancyRender(on) {
      if (on && !ssaoPass) {
        ssaoPass = new SSAOPass(scene, camera, window.innerWidth, window.innerHeight);
        ssaoPass.kernelRadius = 1.4;
        ssaoPass.minDistance = 0.002;
        ssaoPass.maxDistance = 0.08;
        composer.insertPass(ssaoPass, 1);
      } else if (!on && ssaoPass) {
        composer.removePass(ssaoPass);
        ssaoPass = null;
      }
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.488;

    // 2. 物理大气天空 + 过程化环境贴图（IBL）
    const sky = new Sky();
    sky.scale.setScalar(4500);
    scene.add(sky);

    const skyUniforms = sky.material.uniforms;
    skyUniforms['turbidity'].value = 3.6;
    skyUniforms['rayleigh'].value = 1.35;
    skyUniforms['mieCoefficient'].value = 0.003;
    skyUniforms['mieDirectionalG'].value = 0.82;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.add(new THREE.HemisphereLight(0xdbeafe, 0x586b49, 2.2));
    const envDir = new THREE.DirectionalLight(0xfff4de, 3.0);
    envDir.position.set(20, 35, 18);
    envScene.add(envDir);
    scene.environment = pmremGenerator.fromScene(envScene, 0.03).texture;
    scene.environmentIntensity = 0.55;

    // 3. 主太阳光 + 天地半球补光
    const sunLight = new THREE.DirectionalLight(0xfff5e4, 3.1);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(4096, 4096);
    sunLight.shadow.bias = -0.00025;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);

    const hemiLight = new THREE.HemisphereLight(0xc7ddf7, 0x5c6e4c, 0.75);
    scene.add(hemiLight);

    const sunDirection = new THREE.Vector3();

    function applyLightingAndPost(totalHeight = 14, yardSpan = 22) {
      const elevDeg = Number(document.getElementById('sunElev').value);
      const azimDeg = Number(document.getElementById('sunAzim').value);
      const expo = Number(document.getElementById('exposureSlider').value);
      const bloom = Number(document.getElementById('bloomSlider').value);

      document.getElementById('valElev').textContent = `${elevDeg}°`;
      document.getElementById('valAzim').textContent = `${azimDeg}°`;
      document.getElementById('valExpo').textContent = expo.toFixed(2);
      document.getElementById('valBloom').textContent = bloom.toFixed(2);

      renderer.toneMappingExposure = expo;
      bloomPass.strength = bloom;

      const phi = THREE.MathUtils.degToRad(90 - elevDeg);
      const theta = THREE.MathUtils.degToRad(parsedData?.measured ? 180-azimDeg : azimDeg);
      sunDirection.setFromSphericalCoords(1, phi, theta);
      skyUniforms['sunPosition'].value.copy(sunDirection);

      const dist = Math.max(45, totalHeight * 2.5 + yardSpan);
      sunLight.position.copy(sunDirection).multiplyScalar(dist);

      // 低高度角自动转为温暖黄金/晨昏色调，高高度角保持明亮日光
      const lowSunFactor = 1 - THREE.MathUtils.clamp(elevDeg / 35, 0, 1);
      sunLight.color.setRGB(
        1.0,
        THREE.MathUtils.lerp(0.98, 0.72, lowSunFactor),
        THREE.MathUtils.lerp(0.90, 0.46, lowSunFactor)
      );
      sunLight.intensity = THREE.MathUtils.lerp(3.2, 1.8, lowSunFactor);
      hemiLight.intensity = THREE.MathUtils.lerp(0.78, 0.45, lowSunFactor);

      const d = Math.max(26, yardSpan * 1.15, totalHeight * 1.5);
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = dist * 3.2;
      sunLight.shadow.camera.updateProjectionMatrix();

      // 让雾色与天光氛围协调
      fog.color.setRGB(
        THREE.MathUtils.lerp(0.76, 0.85, 1 - lowSunFactor),
        THREE.MathUtils.lerp(0.70, 0.89, 1 - lowSunFactor),
        THREE.MathUtils.lerp(0.66, 0.94, 1 - lowSunFactor)
      );
    }

    // 4. 程序化生成墙面微颗粒凹凸贴图与瓦片贴图
    function createMicroBumpTexture(seedDensity = 1600, contrast = 32) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'rgb(128,128,128)';
      ctx.fillRect(0, 0, 256, 256);

      for (let i = 0; i < seedDensity; i++) {
        const x = Math.random() * 256;
        const y = Math.random() * 256;
        const r = 0.8 + Math.random() * 2.2;
        const delta = Math.round((Math.random() - 0.5) * 2 * contrast);
        const v = THREE.MathUtils.clamp(128 + delta, 0, 255);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, r, r);
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(10, 10);
      return tex;
    }

    function createRoofTileMaps(baseHex) {
      const colorCanvas = document.createElement('canvas');
      colorCanvas.width = 256;
      colorCanvas.height = 256;
      const cCtx = colorCanvas.getContext('2d');

      const bumpCanvas = document.createElement('canvas');
      bumpCanvas.width = 256;
      bumpCanvas.height = 256;
      const bCtx = bumpCanvas.getContext('2d');

      const hexStr = '#' + baseHex.toString(16).padStart(6, '0');
      cCtx.fillStyle = hexStr;
      cCtx.fillRect(0, 0, 256, 256);

      bCtx.fillStyle = 'rgb(110,110,110)';
      bCtx.fillRect(0, 0, 256, 256);

      for (let x = 0; x < 256; x += 16) {
        cCtx.fillStyle = 'rgba(0,0,0,0.25)';
        cCtx.fillRect(x, 0, 3, 256);
        cCtx.fillStyle = 'rgba(255,255,255,0.08)';
        cCtx.fillRect(x + 4, 0, 3, 256);

        bCtx.fillStyle = 'rgb(215,215,215)';
        bCtx.fillRect(x + 4, 0, 6, 256);
        bCtx.fillStyle = 'rgb(55,55,55)';
        bCtx.fillRect(x, 0, 3, 256);
      }

      for (let y = 0; y < 256; y += 32) {
        cCtx.fillStyle = 'rgba(0,0,0,0.22)';
        cCtx.fillRect(0, y, 256, 2);
        bCtx.fillStyle = 'rgb(70,70,70)';
        bCtx.fillRect(0, y, 256, 2);
      }

      const map = new THREE.CanvasTexture(colorCanvas);
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(8, 6);
      map.colorSpace = THREE.SRGBColorSpace;

      const bumpMap = new THREE.CanvasTexture(bumpCanvas);
      bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
      bumpMap.repeat.set(8, 6);

      return { map, bumpMap };
    }

    const wallBumpTex = createMicroBumpTexture(2200, 28);
    const groundBumpTex = createMicroBumpTexture(2600, 42);

    // ==== PBR 纹理材质（精美渲染用；纹理来自 ambientCG，CC0 许可）====
    const texLoader = new THREE.TextureLoader();
    const TEX_SET = {
      plaster: { dir: 'Plaster007_1K-JPG', name: 'Plaster007_1K-JPG', repeat: [2.5, 2] },
      bricks: { dir: 'Bricks059_1K-JPG', name: 'Bricks059_1K-JPG', repeat: [7, 2] },
      tiles: { dir: 'Tiles074_1K-JPG', name: 'Tiles074_1K-JPG', repeat: [9, 3] }
    };
    const pbrCache = {};
    function pbrMat(base, tint, tintStrength = 1.0) {
      const key = base + '|' + tint;
      if (pbrCache[key]) return pbrCache[key];
      const set = TEX_SET[base];
      const baseUrl = 'assets/vendor/textures/' + set.dir + '/' + set.name + '_';
      const mat = new THREE.MeshStandardMaterial({
        color: tint,
        map: texLoader.load(baseUrl + 'Color.jpg'),
        normalMap: texLoader.load(baseUrl + 'NormalGL.jpg'),
        roughnessMap: texLoader.load(baseUrl + 'Roughness.jpg'),
        roughness: 1.0,
        metalness: 0.0
      });
      mat.map.colorSpace = THREE.SRGBColorSpace;
      [mat.map, mat.normalMap, mat.roughnessMap].forEach(t => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(set.repeat[0], set.repeat[1]);
      });
      pbrCache[key] = mat;
      return mat;
    }
    function styleWallMat(rule, fancy) {
      const rough = rule.wallRough ?? 0.84;
      if (!fancy) {
        return new THREE.MeshStandardMaterial({ color: rule.wallColor, roughness: rough, metalness: 0.02, bumpMap: wallBumpTex, bumpScale: rule.neo ? 0.008 : 0.015 });
      }
      if (rule.pbr === 'bricks') return pbrMat('bricks', rule.wallColor);
      return pbrMat('plaster', rule.wallColor);
    }
    function styleRoofMat(rule, fancy) {
      const rough = rule.roofRough ?? 0.62;
      if (!fancy) {
        const roofMaps = createRoofTileMaps(rule.roofColor);
        return new THREE.MeshStandardMaterial({ map: roofMaps.map, bumpMap: roofMaps.bumpMap, bumpScale: rule.neo ? 0.025 : 0.04, roughness: rough, metalness: 0.04 });
      }
      return pbrMat('tiles', rule.roofColor);
    }

    let auditBox = null;
    const houseRoot = new THREE.Group();
    scene.add(houseRoot);
    const roomOverlay = createRoomOverlay(camera,renderer);

    function clearGroup(group) {
      if (group===houseRoot) { clearAuditBox(); if(parsedData)roomOverlay.clear();else roomOverlay.reset(); }
      while (group.children.length > 0) {
        const obj = group.children[0];
        group.remove(obj);
        const disposed = new Set();
        obj.traverse(part => {
          part.geometry?.dispose();
          if (part.userData.disposeMap) part.material?.map?.dispose();
          if (part.material && !disposed.has(part.material)) {
            disposed.add(part.material);
            part.material.dispose?.();
          }
        });
      }
    }

    function courtyardWallSettings() {
      const formEl = document.getElementById('courtyardForm');
      const heightEl = document.getElementById('courtyardHeight');
      const form = formEl && formEl.value === 'fence' ? 'fence' : 'wall';
      let height = 1.75;
      if (heightEl) {
        const value = Number(heightEl.value);
        if (Number.isFinite(value)) height = Math.min(2.6, Math.max(0.6, value));
      }
      return { form, height };
    }

    function isXinjieProject() {
      const project = activeProjectMeta;
      if (project && typeof project === 'object') {
        const values = [project.province, project.city, project.district, project.town]
          .map(value => String(value || '').trim());
        if (values.every((value, index) => value === ['浙江省', '杭州市', '萧山区', '新街街道'][index])) return true;
        if (values[2] === '萧山区' && values[3] === '新街街道') return true;
        if (/新街街道/.test(String(project.address || '') + ' ' + String(project.name || ''))) return true;
      }
      return /新街街道/.test(String(parsedData?.location || ''));
    }

    function wallFormLabel(form) {
      return form === 'fence' ? '通透式围栏' : '白墙（实墙）';
    }

    function wallHeightValue(value, fallback = 1.75) {
      const number = Number(value);
      return Number.isFinite(number) ? Math.min(2.6, Math.max(0.6, number)) : fallback;
    }

    function sessionSchemeInput() {
      try {
        const raw = sessionStorage.getItem('farmhouse-scheme-input');
        return raw ? JSON.parse(raw) : null;
      } catch (_e) {
        return null;
      }
    }

    function setCourtyardWallControls(form, height) {
      const formEl = document.getElementById('courtyardForm');
      const heightEl = document.getElementById('courtyardHeight');
      const resolvedHeight = wallHeightValue(height);
      if (formEl && (form === 'wall' || form === 'fence')) formEl.value = form;
      if (heightEl) heightEl.value = String(resolvedHeight);
      updateCourtyardWallNote();
    }

    function projectCourtyardWall(project) {
      if (!project || typeof project !== 'object') return null;
      const form = project.courtyard_wall_form === 'wall' ? 'wall'
        : project.courtyard_wall_form === 'fence' ? 'fence' : null;
      if (!form) return null;
      const height = Number(project.courtyard_wall_height_m);
      if (!Number.isFinite(height)) return null;
      return {form, height: wallHeightValue(height)};
    }

    function applyCourtyardWallFromProject(project) {
      const values = projectCourtyardWall(project);
      if (!values) return false;
      const formEl = document.getElementById('courtyardForm');
      const heightEl = document.getElementById('courtyardHeight');
      if (formEl) formEl.value = values.form;
      if (heightEl) heightEl.value = String(values.height);
      return true;
    }

    function applyDefaultCourtyardWall() {
      const local = isXinjieProject();
      setCourtyardWallControls(local ? 'fence' : 'wall', local ? 0.9 : 1.75);
    }

    function canSyncCourtyardToScheme() {
      if (parsedData?.style_preview || !generatedPdfActive || !generatedReviewId()) return false;
      const input = sessionSchemeInput();
      return Boolean(input?.project && input?.drawing && input?.result?.geometry && input?.candidate_id);
    }

    function persistCourtyardWallSettings() {
      const input = sessionSchemeInput();
      if (!input?.project) return false;
      const settings = courtyardWallSettings();
      input.project = {
        ...input.project,
        courtyard_wall_form: settings.form,
        courtyard_wall_height_m: settings.height
      };
      try {
        sessionStorage.setItem('farmhouse-scheme-input', JSON.stringify(input));
      } catch (_e) {
        return false;
      }
      activeProjectMeta = input.project;
      const syncStatus = document.getElementById('courtyardSyncStatus');
      if (syncStatus) syncStatus.textContent = '';
      return true;
    }

    function setCourtyardSyncStatus(message, warning = false) {
      const status = document.getElementById('courtyardSyncStatus');
      if (!status) return;
      status.textContent = message || '';
      status.style.color = warning ? '#fca5a5' : '#86efac';
    }

    function updateCourtyardWallNote() {
      const note = document.getElementById('courtyardWallNote');
      const valueLabel = document.getElementById('valCourtyardH');
      const preset = document.getElementById('applyLocalWallPreset');
      const settings = courtyardWallSettings();
      if (valueLabel) valueLabel.textContent = settings.height.toFixed(2) + ' m';
      const local = isXinjieProject();
      if (preset) preset.hidden = !local;
      if (!note) return;
      const lines = [
        '<span class="wall-ref">参考《浙江省农村住房设计导则（试行）》5.2.37：围墙形式应采用通透式围墙，或者采用绿植形成生态化围墙，不应采用非通透的封闭式围墙；围墙高度不宜大于2 m。</span>'
      ];
      if (local) {
        lines.push('<span class="wall-ref">新街街道2025年实施细则附件7《新街街道农民建房告知单》：确需建设围墙的，需建设通透式围墙，高度控制在0.9 m以下。</span>');
      }
      if (settings.form === 'wall') {
        lines.push('<span class="wall-bad">当前为白墙（实墙）：与省导则“不应采用非通透的封闭式围墙”的要求不一致，请核对属地审批要求。</span>');
      }
      if (settings.height > 2.0 + 1e-9) {
        lines.push('<span class="wall-warn">当前高度超过浙江省导则建议的2.0 m。</span>');
      }
      if (local && settings.height > 0.9 + 1e-9) {
        lines.push('<span class="wall-bad">当前高度超过新街街道告知单0.9 m的控制要求。</span>');
      }
      if (settings.form === 'fence' && settings.height <= 2.0 + 1e-9 && (!local || settings.height <= 0.9 + 1e-9)) {
        lines.push('<span class="wall-ok">当前形式/高度与已查要求一致；最终仍以属地审批为准。</span>');
      }
      const syncButton = document.getElementById('syncCourtyardWall');
      const canSync = canSyncCourtyardToScheme();
      if (syncButton) syncButton.hidden = !canSync;
      if (canSync) {
        const pdf = parsedData?.courtyard_wall;
        const pdfForm = pdf?.form === 'fence' ? 'fence' : pdf?.form === 'wall' ? 'wall' : null;
        const pdfHeight = Number(pdf?.height_m);
        if (pdfForm && Number.isFinite(pdfHeight)) {
          const different = pdfForm !== settings.form || Math.abs(pdfHeight - settings.height) > .005;
          if (different) {
            lines.push(`<span class="wall-warn">已生成的 PDF / 审图仍为 ${wallFormLabel(pdfForm)} ${pdfHeight.toFixed(2)} m；保存并重新出图后同步。</span>`);
          } else {
            lines.push('<span class="wall-ok">已生成 PDF / 审图与当前院墙参数一致。</span>');
          }
        } else {
          lines.push('<span class="wall-warn">本版图纸尚未记录院墙参数；保存并重新出图后会写入 PDF 元数据与审图记录。</span>');
        }
        lines.push('<span class="wall-ref">3D 预览立即使用当前设置；保存并重新出图会把参数写回方案 PDF 与审图记录。</span>');
      } else {
        lines.push('<span class="wall-ref">当前设置仅用于本页 3D 预览；独立版不会修改原 PDF。</span>');
      }
      note.innerHTML = lines.join('<br>');
    }

    function pointToPolylineDistance(x, y, polygon) {
      if (!polygon || polygon.length < 2) return Infinity;
      let best = Infinity;
      for (let index = 0; index < polygon.length; index++) {
        const a = polygon[index], b = polygon[(index + 1) % polygon.length];
        const vx = b[0] - a[0], vy = b[1] - a[1];
        const length2 = vx * vx + vy * vy || 1e-9;
        let t = ((x - a[0]) * vx + (y - a[1]) * vy) / length2;
        t = Math.max(0, Math.min(1, t));
        best = Math.min(best, Math.hypot(x - (a[0] + vx * t), y - (a[1] + vy * t)));
      }
      return best;
    }

    function wallTopBoundaryEdges(groups) {
      const edgeMap = new Map();
      for (const group of groups || []) {
        if (!group || !Array.isArray(group.v) || !Array.isArray(group.f)) continue;
        let top = -Infinity;
        for (const point of group.v) top = Math.max(top, point[2]);
        for (const face of group.f) {
          if (!Array.isArray(face) || face.length < 3) continue;
          if (!face.every(index => group.v[index] && Math.abs(group.v[index][2] - top) <= 2e-3)) continue;
          for (let index = 0; index < face.length; index++) {
            const a = group.v[face[index]], b = group.v[face[(index + 1) % face.length]];
            if (!a || !b) continue;
            const ka = `${Math.round(a[0] * 1000)}:${Math.round(a[1] * 1000)}`;
            const kb = `${Math.round(b[0] * 1000)}:${Math.round(b[1] * 1000)}`;
            const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
            const existing = edgeMap.get(key);
            if (existing) existing.count += 1;
            else edgeMap.set(key, { count: 1, a: [a[0], a[1]], b: [b[0], b[1]] });
          }
        }
      }
      return [...edgeMap.values()].filter(edge => edge.count === 1);
    }

    function chainWallEdges(edges) {
      if (!edges.length) return [];
      const keyOf = point => `${point[0].toFixed(4)}:${point[1].toFixed(4)}`;
      const nodes = new Map();
      const ensure = point => {
        const key = keyOf(point);
        if (!nodes.has(key)) nodes.set(key, { point: [point[0], point[1]], edges: [] });
        return key;
      };
      edges.forEach((edge, index) => {
        const ka = ensure(edge.a), kb = ensure(edge.b);
        nodes.get(ka).edges.push(index);
        nodes.get(kb).edges.push(index);
      });
      const used = new Set();
      const runs = [];
      const trace = (startKey, firstEdge) => {
        const start = nodes.get(startKey);
        const points = [start.point.slice()];
        let currentKey = startKey;
        let edgeIndex = firstEdge;
        let closed = false;
        while (edgeIndex !== undefined) {
          used.add(edgeIndex);
          const edge = edges[edgeIndex];
          const ka = keyOf(edge.a), kb = keyOf(edge.b);
          const nextKey = ka === currentKey ? kb : ka;
          if (nextKey === startKey) {
            closed = true;
            break;
          }
          const next = nodes.get(nextKey);
          if (!next) break;
          points.push(next.point.slice());
          currentKey = nextKey;
          edgeIndex = next.edges.find(index => !used.has(index));
        }
        if (points.length >= 2) runs.push({ points, closed });
      };
      for (const [key, node] of nodes) {
        if (node.edges.length === 1) {
          const first = node.edges.find(index => !used.has(index));
          if (first !== undefined) trace(key, first);
        }
      }
      for (const [key, node] of nodes) {
        let next = node.edges.find(index => !used.has(index));
        while (next !== undefined) {
          trace(key, next);
          next = node.edges.find(index => !used.has(index));
        }
      }
      return runs;
    }

    function extractFenceRuns(groups, sitePoly, tolerance = 0.06) {
      if (!sitePoly || sitePoly.length < 3) return [];
      const edges = wallTopBoundaryEdges(groups).filter(edge =>
        pointToPolylineDistance(edge.a[0], edge.a[1], sitePoly) <= tolerance &&
        pointToPolylineDistance(edge.b[0], edge.b[1], sitePoly) <= tolerance &&
        pointToPolylineDistance((edge.a[0] + edge.b[0]) / 2, (edge.a[1] + edge.b[1]) / 2, sitePoly) <= tolerance * 1.5);
      return chainWallEdges(edges);
    }

    function buildFenceGroup(runs, height, railMat, postMat = railMat) {
      const totalHeight = Math.max(0.4, Number(height) || 1.75);
      const picketItems = [], postItems = [], railItems = [];
      const spacing = 0.11, postSpacing = 2.3;
      const picketWidth = 0.022, postWidth = 0.075, railThickness = 0.032;
      const picketBase = 0.015;
      const picketTop = Math.max(picketBase + 0.05, totalHeight - 0.015);
      const railHeights = [Math.max(0.12, totalHeight * 0.18), totalHeight - 0.075];
      for (const run of runs || []) {
        const points = (run && Array.isArray(run.points) ? run.points : [])
          .filter(point => Array.isArray(point) && point.length >= 2);
        if (points.length < 2) continue;
        const segments = [];
        const prefix = [0];
        const segmentCount = run.closed ? points.length : points.length - 1;
        for (let index = 0; index < segmentCount; index++) {
          const a = points[index], b = points[(index + 1) % points.length];
          const dx = b[0] - a[0], dz = b[1] - a[1];
          const length = Math.hypot(dx, dz);
          if (length >= 1e-4) segments.push({ a, b, dx, dz, length, start: prefix[prefix.length - 1] });
          prefix.push(prefix[prefix.length - 1] + length);
        }
        const total = prefix[prefix.length - 1];
        if (segments.length === 0 || total < 0.05) continue;
        const pointAt = (distance) => {
          const clamped = Math.max(0, Math.min(total, distance));
          let segment = segments[segments.length - 1];
          for (const item of segments) {
            if (clamped <= item.start + item.length) { segment = item; break; }
          }
          const t = segment.length > 0 ? (clamped - segment.start) / segment.length : 0;
          return [segment.a[0] + segment.dx * t, segment.a[1] + segment.dz * t];
        };
        const picketCount = Math.max(1, Math.round(total / spacing));
        if (run.closed) {
          for (let index = 0; index < picketCount; index++) {
            const point = pointAt((index + 0.5) * total / picketCount);
            picketItems.push({ x: point[0], z: point[1] });
          }
        } else {
          for (let index = 0; index <= picketCount; index++) {
            const point = pointAt(index * total / picketCount);
            picketItems.push({ x: point[0], z: point[1] });
          }
        }
        const postArcs = run.closed ? [0] : [0, total];
        for (let index = 0; index < points.length; index++) {
          if (!run.closed && (index === 0 || index === points.length - 1)) continue;
          const previous = points[(index - 1 + points.length) % points.length];
          const current = points[index];
          const next = points[(index + 1) % points.length];
          const vx1 = current[0] - previous[0], vz1 = current[1] - previous[1];
          const vx2 = next[0] - current[0], vz2 = next[1] - current[1];
          const lengths = Math.hypot(vx1, vz1) * Math.hypot(vx2, vz2);
          if (lengths < 1e-8) continue;
          const cosine = Math.max(-1, Math.min(1, (vx1 * vx2 + vz1 * vz2) / lengths));
          if (Math.acos(cosine) > 0.14) postArcs.push(prefix[index]);
        }
        for (let d = run.closed ? 0 : postSpacing; d < total - 0.05; d += postSpacing) postArcs.push(d);
        postArcs.sort((a, b) => a - b);
        const uniqueArcs = [];
        for (const value of postArcs) {
          if (!uniqueArcs.length || value - uniqueArcs[uniqueArcs.length - 1] > 0.04) uniqueArcs.push(value);
        }
        for (const value of uniqueArcs) {
          const point = pointAt(value);
          postItems.push({ x: point[0], z: point[1] });
        }
        for (const segment of segments) {
          for (const railHeight of railHeights) {
            railItems.push({
              x: (segment.a[0] + segment.b[0]) / 2,
              z: (segment.a[1] + segment.b[1]) / 2,
              y: railHeight,
              length: segment.length,
              rotation: Math.atan2(-segment.dz, segment.dx)
            });
          }
        }
      }
      const group = new THREE.Group();
      group.name = 'CourtyardFence';
      if (!picketItems.length && !postItems.length && !railItems.length) return group;
      const unitBox = new THREE.BoxGeometry(1, 1, 1);
      const axis = new THREE.Vector3(0, 1, 0);
      const matrix = new THREE.Matrix4();
      const quaternion = new THREE.Quaternion();
      const position = new THREE.Vector3();
      const scale = new THREE.Vector3();
      const addInstances = (items, material, place) => {
        if (!items.length) return;
        const mesh = new THREE.InstancedMesh(unitBox, material, items.length);
        items.forEach((item, index) => {
          const spec = place(item);
          position.set(spec.x, spec.y, spec.z);
          quaternion.setFromAxisAngle(axis, spec.rotation || 0);
          scale.set(spec.width, spec.height, spec.depth);
          matrix.compose(position, quaternion, scale);
          mesh.setMatrixAt(index, matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        group.add(mesh);
      };
      const picketHeight = picketTop - picketBase;
      addInstances(picketItems, railMat, item => ({
        x: item.x, y: picketBase + picketHeight / 2, z: item.z,
        width: picketWidth, height: picketHeight, depth: picketWidth, rotation: 0
      }));
      addInstances(postItems, postMat, item => ({
        x: item.x, y: (totalHeight + 0.04) / 2, z: item.z,
        width: postWidth, height: totalHeight + 0.04, depth: postWidth, rotation: 0
      }));
      addInstances(railItems, railMat, item => ({
        x: item.x, y: item.y, z: item.z,
        width: item.length, height: railThickness, depth: railThickness * 1.15, rotation: item.rotation
      }));
      return group;
    }

    function applyCourtyardWallAppearance({
      wallObjects, wallSources, sitePoly, toPlan, container, section = false,
      floor = null, railMat, postMat = railMat
    }) {
      const roles = ['Boundary', 'Coping', 'GateCheek', 'GateCap'];
      const objects = roles.flatMap(role => wallObjects[role] || []);
      const topSources = (wallSources.Coping && wallSources.Coping.length)
        ? wallSources.Coping : (wallSources.Boundary || []);
      if (!objects.length || !topSources.length) return null;
      let originalTop = -Infinity;
      for (const group of topSources) {
        for (const point of group.v || []) originalTop = Math.max(originalTop, point[2]);
      }
      if (!Number.isFinite(originalTop) || originalTop <= 0.05) return null;
      const settings = courtyardWallSettings();
      if (settings.form === 'fence') {
        const runs = extractFenceRuns(wallSources.Boundary || [], sitePoly);
        if (runs.length) {
          for (const object of objects) object.visible = false;
          const planRuns = runs.map(run => ({
            points: run.points.map(point => toPlan(point)),
            closed: run.closed
          }));
          const group = buildFenceGroup(planRuns, settings.height, railMat, postMat);
          group.visible = !section || floor === -1;
          container.add(group);
          return group;
        }
      }
      const factor = Math.max(0.15, settings.height / originalTop);
      for (const object of objects) object.scale.y = factor;
      return null;
    }

    function wallSourceTop(wallSources) {
      const topSources = (wallSources?.Coping?.length ? wallSources.Coping : wallSources?.Boundary) || [];
      let top = -Infinity;
      for (const group of topSources) {
        for (const point of group.v || []) {
          if (Array.isArray(point) && point.length >= 3) top = Math.max(top, point[2]);
        }
      }
      return top;
    }

    function fenceMeshGroups(runs, height, context) {
      if (!runs?.length || !context) return [];
      const planRuns = runs.map(run => ({
        points: run.points.map(point => context.toPlan(point)),
        closed: run.closed
      }));
      const material = new THREE.MeshBasicMaterial();
      const group = buildFenceGroup(planRuns, height, material, material);
      const unit = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
      const unitPositions = unit.attributes.position;
      const vertices = [], faces = [];
      const instanceMatrix = new THREE.Matrix4();
      const matrix = new THREE.Matrix4();
      const vertex = new THREE.Vector3();
      group.updateMatrixWorld(true);
      group.traverse(object => {
        if (!object.isInstancedMesh) return;
        for (let index = 0; index < object.count; index++) {
          object.getMatrixAt(index, instanceMatrix);
          matrix.multiplyMatrices(object.matrixWorld, instanceMatrix);
          const base = vertices.length;
          for (let k = 0; k < unitPositions.count; k++) {
            vertex.fromBufferAttribute(unitPositions, k).applyMatrix4(matrix);
            vertices.push(context.mode === 'measured'
              ? [Number(vertex.x.toFixed(4)), Number((-vertex.z).toFixed(4)), Number(vertex.y.toFixed(4))]
              : [Number(vertex.x.toFixed(4)), Number(vertex.z.toFixed(4)), Number(vertex.y.toFixed(4))]);
          }
          for (let triangle = 0; triangle < unitPositions.count / 3; triangle++) {
            const a = base + triangle * 3;
            faces.push(context.mode === 'measured' ? [a, a + 1, a + 2] : [a, a + 2, a + 1]);
          }
        }
      });
      unit.dispose();
      group.traverse(object => { if (object.isMesh) object.geometry?.dispose(); });
      material.dispose();
      return vertices.length ? [{name: 'CourtyardFence', mat: 'wood', v: vertices, f: faces}] : [];
    }

    function collectCourtyardRenderOverride() {
      const context = courtyardRenderContext;
      const settings = courtyardWallSettings();
      if (!context || !Number.isFinite(context.originalTop) || context.originalTop <= 0.05) return null;
      const runs = extractFenceRuns(context.wallSources?.Boundary || [], context.sitePoly);
      if (settings.form === 'fence' && runs.length) {
        const meshes = fenceMeshGroups(runs, settings.height, context);
        if (meshes.length) return {form: 'fence', height_m: settings.height, fence_meshes: meshes};
      }
      return {form: 'wall', height_m: settings.height,
              wall_scale: Number((settings.height / context.originalTop).toFixed(6))};
    }

    function addContactShadowPad(parent, x, z, w, d, opacity = 0.34) {
      const pad = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshBasicMaterial({
          color: 0x0b1017,
          transparent: true,
          opacity,
          depthWrite: false
        })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(x, 0.065, z);
      parent.add(pad);
    }

    function addWindowUnit(parent, x, y, z, w, h, frameMat, glassMat, warmGlowMat, rotY = 0, isLit = false, fancy = false) {
      const winGroup = new THREE.Group();
      winGroup.position.set(x, y, z);
      winGroup.rotation.y = rotY;
      winGroup.userData = { kind: 'window' };

      const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.26), frameMat);
      frame.position.z = -0.18;   // 窗套嵌回墙内，外表面与墙面平齐
      frame.castShadow = true;
      winGroup.add(frame);

      const paneMat = isLit ? warmGlowMat : glassMat;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, h - 0.08, 0.06), paneMat);
      glass.position.z = -0.15;   // 玻璃凹进墙面约 7cm
      winGroup.add(glass);

      if (fancy) {
        // 精细分格：2 竖挺 + 1 横挺（6 格）
        [-0.33, 0.33].forEach((fx) => {
          const mv = new THREE.Mesh(new THREE.BoxGeometry(0.04, h, 0.16), frameMat);
          mv.position.set(w * fx, 0, -0.15);
          winGroup.add(mv);
        });
        [-0.12, 0.12].forEach((fy) => {
          const mh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, 0.16), frameMat);
          mh.position.set(0, h * fy, -0.15);
          winGroup.add(mh);
        });
        // 窗梱（上沿挑出小沿）
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.09, 0.14), frameMat);
        lintel.position.set(0, h / 2 + 0.12, -0.02);
        lintel.castShadow = true;
        winGroup.add(lintel);
        // 窗台线脚（下沿挑出）
        const sillM = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.1, 0.16), frameMat);
        sillM.position.set(0, -h / 2 - 0.12, -0.02);
        sillM.castShadow = true;
        winGroup.add(sillM);
      } else {
        const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, 0.12), frameMat);
        mullionV.position.z = -0.15;
        winGroup.add(mullionV);

        const mullionH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.12), frameMat);
        mullionH.position.set(0, h * 0.18, -0.15);
        winGroup.add(mullionH);
      }

      parent.add(winGroup);
    }

    function addCourtyardTree(parent, x, z, scale = 1) {
      const tree = new THREE.Group();
      tree.position.set(x, 0.06, z);
      tree.scale.setScalar(scale);

      addContactShadowPad(parent, x, z, 2.6 * scale, 2.6 * scale, 0.3);

      // 树干：三段微弯的锥台（有收分、不是一根直棍）
      const barkMat = new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 0.92, bumpMap: wallBumpTex, bumpScale: 0.02 });
      let tx = 0, tz = 0, ty = 0;
      [[0.16, 0.12, 1.05], [0.12, 0.09, 0.95], [0.09, 0.06, 0.85]].forEach(([r0, r1, h], i) => {
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 9), barkMat);
        seg.position.set(tx, ty + h / 2, tz);
        seg.rotation.z = i ? -0.08 : 0.05;
        seg.rotation.x = i ? 0.04 : -0.03;
        seg.castShadow = true;
        tree.add(seg);
        ty += h; tx += 0.07; tz += 0.03;
      });
      // 主枝
      [[0.3, 1.95, 0.35, 0.55, 0.2], [-0.35, 1.85, -0.3, -0.55, -0.2]].forEach(([bx, by, bz, rz, rx]) => {
        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, 0.95, 7), barkMat);
        br.position.set(tx + bx * 0.5, by, tz + bz * 0.5);
        br.rotation.z = rz;
        br.rotation.x = rx;
        br.castShadow = true;
        tree.add(br);
      });
      // 树冠：多团不规则叶团（深/浅两级绿、略扁）
      const leafDark = new THREE.MeshStandardMaterial({ color: 0x3f5c39, roughness: 0.8, bumpMap: groundBumpTex, bumpScale: 0.03 });
      const leafLight = new THREE.MeshStandardMaterial({ color: 0x55734a, roughness: 0.8, bumpMap: groundBumpTex, bumpScale: 0.03 });
      const blobs = [
        [0.0, 2.6, 0.0, 0.92, leafDark], [0.62, 2.4, 0.18, 0.7, leafLight], [-0.6, 2.35, 0.25, 0.68, leafDark],
        [0.2, 2.3, -0.62, 0.64, leafLight], [-0.25, 2.45, -0.35, 0.58, leafDark], [0.35, 3.05, 0.3, 0.53, leafLight],
        [-0.45, 3.0, -0.15, 0.5, leafDark], [0.05, 3.35, -0.1, 0.44, leafLight], [0.75, 2.8, -0.35, 0.4, leafDark],
        [-0.7, 2.75, 0.5, 0.39, leafLight], [0.1, 2.9, 0.55, 0.42, leafDark]
      ];
      for (const [cx, cy, cz, r, mat] of blobs) {
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), mat);
        crown.position.set(cx, cy, cz);
        crown.scale.set(1, 0.82, 1);
        crown.rotation.y = cx * 1.7 + cz * 2.3;
        crown.castShadow = true;
        crown.receiveShadow = true;
        tree.add(crown);
      }

      parent.add(tree);
    }

    function buildFarmhouseScene(autoFrame = false) {
      clearGroup(houseRoot);
      courtyardRenderContext = null;
      const fancyChkState = document.getElementById('fancyChk').checked;

      const floors = Math.max(1, Math.min(12, Number(document.getElementById('bFloors').value) || 1));
      const floorH = Number(document.getElementById('bFloorH').value) || 3.1;
      const W = Number(document.getElementById('bWidth').value) || 11.4;
      const D = Number(document.getElementById('bDepth').value) || 9.6;
      const frontYard = Number(document.getElementById('yardDepth').value) || 7.5;
      const roofType = document.getElementById('roofType').value;
      const showOverlay = document.getElementById('showOverlayChk').checked;
      const warmLightsOn = document.getElementById('warmLightsChk').checked;
      const rule = STYLE_RULES[activeStyleKey] || STYLE_RULES.xinjie;

      document.getElementById('valFloors').textContent = `${floors} 层`;
      document.getElementById('valFloorH').textContent = `${floorH.toFixed(2)} m`;
      document.getElementById('valWidth').textContent = `${W.toFixed(1)} m`;
      document.getElementById('valDepth').textContent = `${D.toFixed(1)} m`;
      document.getElementById('valYard').textContent = `${frontYard.toFixed(1)} m`;
      document.getElementById('infoFloors').textContent = `${floors} 层`;
      document.getElementById('infoSize').textContent = `${W.toFixed(1)}m × ${D.toFixed(1)}m`;
      document.getElementById('infoStyle').textContent = rule.label;

      const wallMat = styleWallMat(rule, fancyChkState);
      const plinthMat = new THREE.MeshStandardMaterial({
        color: rule.plinthColor,
        roughness: 0.88,
        bumpMap: wallBumpTex,
        bumpScale: 0.02
      });
      const roofMat = styleRoofMat(rule, fancyChkState);
      const frameMat = new THREE.MeshStandardMaterial({
        color: rule.trimColor,
        roughness: 0.48,
        metalness: 0.15
      });
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x8ab8e6,
        roughness: 0.08,
        metalness: 0.05,
        reflectivity: 0.95,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08
      });
      const warmGlowMat = new THREE.MeshStandardMaterial({
        color: 0xffdf9e,
        emissive: 0xffb347,
        emissiveIntensity: 1.65,
        roughness: 0.25
      });

      // 周边大环境草地
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(320, 320),
        new THREE.MeshStandardMaterial({
          color: 0x769657,
          roughness: 0.94,
          bumpMap: groundBumpTex,
          bumpScale: 0.03
        })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.02;
      ground.receiveShadow = true;
      houseRoot.add(ground);

      const sideMargin = 2.4;
      const backMargin = 2.0;
      const yardW = W + sideMargin * 2;
      const yardD = D + frontYard + backMargin;
      const houseCenterZ = -(frontYard - backMargin) / 2;

      const yardFloor = new THREE.Mesh(
        new THREE.BoxGeometry(yardW, 0.08, yardD),
        new THREE.MeshStandardMaterial({
          color: rule.pavingColor,
          roughness: 0.88,
          bumpMap: wallBumpTex,
          bumpScale: 0.015
        })
      );
      yardFloor.position.set(0, 0.02, 0);
      yardFloor.receiveShadow = true;
      yardFloor.visible = document.getElementById('showPavingChk').checked;
      houseRoot.add(yardFloor);

      if (overlayTexture && showOverlay) {
        const plane = new THREE.Mesh(
          new THREE.PlaneGeometry(yardW * 0.96, yardD * 0.96),
          new THREE.MeshBasicMaterial({ map: overlayTexture, transparent: true, opacity: 0.65 })
        );
        plane.rotation.x = -Math.PI / 2;
        plane.position.set(0, 0.072, 0);
        houseRoot.add(plane);
      }

      // 建筑主体接地接触阴影垫 + 勒脚 + 各楼层
      addContactShadowPad(houseRoot, 0, houseCenterZ, W + 0.6, D + 0.6, 0.38);

      const plinthH = 0.45;
      const totalBodyH = floors * floorH;
      const totalWallH = plinthH + totalBodyH;

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.16, plinthH, D + 0.16), plinthMat);
      plinth.position.set(0, plinthH / 2, houseCenterZ);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      houseRoot.add(plinth);

      const mainBody = new THREE.Mesh(new THREE.BoxGeometry(W, totalBodyH, D), wallMat);
      mainBody.position.set(0, plinthH + totalBodyH / 2, houseCenterZ);
      mainBody.castShadow = true;
      mainBody.receiveShadow = true;
      houseRoot.add(mainBody);

      const frontZ = houseCenterZ + D / 2;
      const bayOffset = W * 0.31;
      const doorW = 1.6;
      const doorH = Math.min(2.35, floorH * 0.72);

      const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.16), frameMat);
      door.position.set(0, plinthH + doorH / 2, frontZ + 0.02);
      door.castShadow = true;
      houseRoot.add(door);

      const step = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.8, plinthH, 0.9), plinthMat);
      step.position.set(0, plinthH / 2, frontZ + 0.45);
      step.castShadow = true;
      step.receiveShadow = true;
      houseRoot.add(step);

      let winCounter = 0;
      for (let f = 0; f < floors; f++) {
        const floorBaseY = plinthH + f * floorH;
        const belt = new THREE.Mesh(new THREE.BoxGeometry(W + 0.24, 0.14, D + 0.24), plinthMat);
        belt.position.set(0, floorBaseY + floorH, houseCenterZ);
        belt.castShadow = true;
        houseRoot.add(belt);

        const winY = floorBaseY + floorH * 0.52;
        const winH = Math.min(1.55, floorH * 0.46);

        const winSpecs = [
          [-bayOffset, winY, frontZ + 0.02, 1.5, winH, 0],
          [bayOffset, winY, frontZ + 0.02, 1.5, winH, 0],
          ...(f >= 1 ? [[0, winY, frontZ + 0.02, 1.8, winH + 0.1, 0]] : []),
          [-W / 2 - 0.02, winY, houseCenterZ - D * 0.2, 1.1, winH * 0.92, -Math.PI / 2],
          [-W / 2 - 0.02, winY, houseCenterZ + D * 0.2, 1.1, winH * 0.92, -Math.PI / 2],
          [W / 2 + 0.02, winY, houseCenterZ - D * 0.2, 1.1, winH * 0.92, Math.PI / 2],
          [W / 2 + 0.02, winY, houseCenterZ + D * 0.2, 1.1, winH * 0.92, Math.PI / 2]
        ];

        winSpecs.forEach(([wx, wy, wz, ww, wh, ry]) => {
          winCounter++;
          const lit = warmLightsOn && (winCounter % 3 === 0);
          addWindowUnit(houseRoot, wx, wy, wz, ww, wh, frameMat, glassMat, warmGlowMat, ry, lit, fancyChkState);
        });
      }

      // 屋顶生成
      const roofH = (roofType === 'hip' ? Math.min(W,D) : D) / 4;
      const eaveOverhang = 0.65;

      if (roofType === 'gable') {
        const halfD = D / 2 + eaveOverhang;
        const shape = new THREE.Shape();
        shape.moveTo(-halfD, 0);
        shape.lineTo(0, roofH);
        shape.lineTo(halfD, 0);
        shape.lineTo(halfD, -0.18);
        shape.lineTo(0, roofH - 0.18);
        shape.lineTo(-halfD, -0.18);
        shape.closePath();

        // 硬山顶：屋面两端与山墙平齐（不向山墙外挑），即“屋檐在女儿墙/山墙里面”。
        const roofLen = W;
        const extrudeGeo = new THREE.ExtrudeGeometry(shape, { depth: roofLen, bevelEnabled: false });
        extrudeGeo.rotateY(Math.PI / 2);
        const roofMesh = new THREE.Mesh(extrudeGeo, roofMat);
        roofMesh.position.set(-roofLen / 2, totalWallH, houseCenterZ);
        roofMesh.castShadow = true;
        roofMesh.receiveShadow = true;
        houseRoot.add(roofMesh);

        // 屋脊装饰线
        const ridge = new THREE.Mesh(new THREE.BoxGeometry(roofLen + 0.08, 0.16, 0.22), plinthMat);
        ridge.position.set(0, totalWallH + roofH + 0.03, houseCenterZ);
        ridge.castShadow = true;
        houseRoot.add(ridge);

        const gableShape = new THREE.Shape();
        gableShape.moveTo(-D / 2, 0);
        gableShape.lineTo(0, roofH + 0.16);
        gableShape.lineTo(D / 2, 0);
        gableShape.closePath();
        const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: W, bevelEnabled: false });
        gableGeo.rotateY(Math.PI / 2);
        const gableWall = new THREE.Mesh(gableGeo, wallMat);
        gableWall.position.set(-W / 2, totalWallH, houseCenterZ);
        gableWall.castShadow = true;
        houseRoot.add(gableWall);
      } else if (roofType === 'hip') {
        const coneR = Math.max(W, D) * 0.78;
        const hipRoof = new THREE.Mesh(new THREE.ConeGeometry(coneR, roofH + 0.3, 4), roofMat);
        hipRoof.rotation.y = Math.PI / 4;
        hipRoof.scale.set((W + eaveOverhang * 2) / (coneR * 1.41), 1, (D + eaveOverhang * 2) / (coneR * 1.41));
        hipRoof.position.set(0, totalWallH + (roofH + 0.3) / 2 - 0.1, houseCenterZ);
        hipRoof.castShadow = true;
        houseRoot.add(hipRoof);
      } else {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 0.22, D + 0.4), plinthMat);
        slab.position.set(0, totalWallH + 0.11, houseCenterZ);
        slab.castShadow = true;
        slab.receiveShadow = true;
        houseRoot.add(slab);

        const parapetH = 1.20;
        const pThick = 0.24;
        const pFront = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, parapetH, pThick), wallMat);
        pFront.position.set(0, totalWallH + 0.22 + parapetH / 2, houseCenterZ + D / 2 + 0.08);
        pFront.castShadow = true;
        houseRoot.add(pFront);

        const pBack = pFront.clone();
        pBack.position.z = houseCenterZ - D / 2 - 0.08;
        houseRoot.add(pBack);

        const pLeft = new THREE.Mesh(new THREE.BoxGeometry(pThick, parapetH, D + 0.4), wallMat);
        pLeft.position.set(-W / 2 - 0.08, totalWallH + 0.22 + parapetH / 2, houseCenterZ);
        pLeft.castShadow = true;
        houseRoot.add(pLeft);

        const pRight = pLeft.clone();
        pRight.position.x = W / 2 + 0.08;
        houseRoot.add(pRight);
      }

      // 院墙、院门、步道与绿化
      const courtyardWall = courtyardWallSettings();
      const targetWallH = courtyardWall.height;
      const cWallH = Math.max(0.4, targetWallH - 0.14);
      const gateH = Math.max(1.95, targetWallH);
      const cWallThick = 0.26;
      const cWallMat = new THREE.MeshStandardMaterial({
        color: rule.courtyardWallColor,
        roughness: 0.86,
        bumpMap: wallBumpTex,
        bumpScale: 0.015
      });
      const fenceMat = new THREE.MeshStandardMaterial({
        color: rule.woodColor || rule.doorColor || rule.trimColor,
        roughness: 0.58,
        metalness: rule.metalnessTrim ?? 0.08
      });
      const frontWallZ = yardD / 2;
      const backWallZ = -yardD / 2;
      const gateW = 2.4;

      function addWallSeg(wx, wz, lenX, lenZ) {
        addContactShadowPad(houseRoot, wx, wz, lenX + 0.3, lenZ + 0.3, 0.25);

        const wMesh = new THREE.Mesh(new THREE.BoxGeometry(lenX, cWallH, lenZ), cWallMat);
        wMesh.position.set(wx, cWallH / 2, wz);
        wMesh.castShadow = true;
        wMesh.receiveShadow = true;
        houseRoot.add(wMesh);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(lenX + 0.16, 0.14, lenZ + 0.16), roofMat);
        cap.position.set(wx, cWallH + 0.07, wz);
        cap.castShadow = true;
        houseRoot.add(cap);
      }

      const segLen = Math.max(0.8, (yardW - gateW) / 2);
      if (courtyardWall.form === 'fence') {
        const fence = buildFenceGroup([{
          closed: false,
          points: [
            [-gateW / 2, frontWallZ], [-yardW / 2, frontWallZ],
            [-yardW / 2, backWallZ], [yardW / 2, backWallZ],
            [yardW / 2, frontWallZ], [gateW / 2, frontWallZ]
          ]
        }], targetWallH, fenceMat, fenceMat);
        houseRoot.add(fence);
      } else {
        addWallSeg(-yardW / 2, 0, cWallThick, yardD);
        addWallSeg(yardW / 2, 0, cWallThick, yardD);
        addWallSeg(0, backWallZ, yardW + cWallThick, cWallThick);
        addWallSeg(-(gateW / 2 + segLen / 2), frontWallZ, segLen, cWallThick);
        addWallSeg(gateW / 2 + segLen / 2, frontWallZ, segLen, cWallThick);
      }

      const gateRoof = new THREE.Mesh(new THREE.BoxGeometry(gateW + 0.9, 0.24, 0.95), roofMat);
      gateRoof.position.set(0, gateH + 0.55, frontWallZ);
      gateRoof.castShadow = true;
      houseRoot.add(gateRoof);

      [-gateW / 2, gateW / 2].forEach((px) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.36, gateH + 0.5, 0.42), plinthMat);
        pillar.position.set(px, (gateH + 0.5) / 2, frontWallZ);
        pillar.castShadow = true;
        houseRoot.add(pillar);
      });

      const gateDoor = new THREE.Mesh(new THREE.BoxGeometry(gateW - 0.36, gateH + 0.1, 0.08), frameMat);
      gateDoor.position.set(0, (gateH + 0.1) / 2, frontWallZ);
      gateDoor.castShadow = true;
      houseRoot.add(gateDoor);

      const pathLen = frontWallZ - (frontZ + 0.9);
      if (pathLen > 0.2) {
        const pathMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.8, 0.04, pathLen),
          new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, bumpMap: wallBumpTex, bumpScale: 0.015 })
        );
        pathMesh.position.set(0, 0.072, frontZ + 0.9 + pathLen / 2);
        pathMesh.receiveShadow = true;
        houseRoot.add(pathMesh);
      }

      const gardenW = Math.max(1.6, (yardW - gateW) / 2 - 1.0);
      const gardenD = Math.max(1.8, frontYard - 2.2);
      const gardenZ = frontZ + 1.1 + gardenD / 2;
      const grassMat = new THREE.MeshStandardMaterial({
        color: 0x4b7a3d,
        roughness: 0.9,
        bumpMap: groundBumpTex,
        bumpScale: 0.03
      });

      [-1, 1].forEach((dir) => {
        const gx = dir * (gateW / 2 + 0.5 + gardenW / 2);
        addContactShadowPad(houseRoot, gx, gardenZ, gardenW + 0.2, gardenD + 0.2, 0.22);
        const bed = new THREE.Mesh(new THREE.BoxGeometry(gardenW, 0.18, gardenD), grassMat);
        bed.position.set(gx, 0.12, gardenZ);
        bed.castShadow = true;
        bed.receiveShadow = true;
        houseRoot.add(bed);
      });

      addCourtyardTree(houseRoot, -(yardW / 2 - 1.5), frontWallZ - 1.6, 1.05);
      addCourtyardTree(houseRoot, yardW / 2 - 1.6, frontWallZ - 2.0, 0.85);

      const maxSpan = Math.max(yardW, yardD, totalWallH + roofH);
      applyLightingAndPost(totalWallH + roofH, Math.max(yardW, yardD));

      if (autoFrame) {
        controls.target.set(0, Math.min(totalWallH * 0.45, 9), 0);
        camera.position.set(maxSpan * 1.15, Math.max(11, totalWallH * 0.85 + 6), maxSpan * 1.25);
        controls.update();
      }
    }

    // ==== 按图纸解析结果生成真实轮廓的房子与院落 ====
    function applyParsedToControls(parsed) {
      if (!parsed) return;
      if (parsed.floors) document.getElementById('bFloors').value = String(clampNum(Number(parsed.floors), 1, 10));
      if (parsed.floor_height_m) document.getElementById('bFloorH').value = String(clampNum(Number(parsed.floor_height_m), 2.6, 4.5));
      document.getElementById('roofType').value = ['twin','flat_terrace','hip'].includes(parsed.roof)?parsed.roof:'gable';
      document.getElementById('restoreStyle').hidden=!parsed.style_preview;
      document.getElementById('styleScope').textContent=parsed.can_preview?
        '试看会重算屋面、门廊与檐口，保留原户型和门窗。要改变建筑体块、层数或户型，请重新出图后再导入。':
        '这份图纸没有完整的风貌参数，仅可预览材质。新版工作台图集可试看造型。';
    if (parsed.style_key && STYLE_RULES[parsed.style_key]) {
      activeStyleKey = parsed.style_key;
      const styleSelEl = document.getElementById('styleSel');
      if (styleSelEl) styleSelEl.value = activeStyleKey;
    }
      const main = parsed.buildings?.[0];
      if (main && Number.isFinite(Number(main.w_m))) document.getElementById('bWidth').value = String(clampNum(Number(main.w_m), 6, 26));
      if (main && Number.isFinite(Number(main.d_m))) document.getElementById('bDepth').value = String(clampNum(Number(main.d_m), 6, 22));
      const site = parsed.site;
  if (site && Number.isFinite(Number(site.d_m)) && main && Number.isFinite(Number(main.d_m))) {
    document.getElementById('yardDepth').value = String(clampNum(Number(site.d_m) - Number(main.d_m) - 1.5, 3, 18));
  }
  if (!applyCourtyardWallFromProject(activeProjectMeta)) {
    if (parsed.courtyard_wall?.form) {
      setCourtyardWallControls(parsed.courtyard_wall.form, parsed.courtyard_wall.height_m);
    } else {
      applyDefaultCourtyardWall();
    }
  }
  updateCourtyardWallNote();
}

    function normalizeOutline(pts) {
      let area = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        area += a[0] * b[1] - b[0] * a[1];
      }
      return area > 0 ? pts.slice().reverse() : pts;
    }

    // 把解析出的平面数据画成一张「每层室内布局」平面图（房间名 + 墙 + 门窗 + 楼梯），
    // 贴在爆炸图的每层地板顶面：图与 3D 墙体使用同一套模型米制坐标，天然严格对齐。
    function drawFloorPlanCanvas(level, f, kscale = 28.35) {
      const rooms = level.rooms || [];
      const outline = (level.footprint_pt || []).map(p => [p[0] / kscale, p[1] / kscale]);
      const walls = level.wall_segments || [];
      const doors = level.doors || [];
      const wins = level.windows || [];
      const st = level.stairs || null;
      let mnx = Infinity, mny = Infinity, mxx = -Infinity, mxy = -Infinity;
      const add = (x, y) => { if (Number.isFinite(x) && Number.isFinite(y)) { mnx = Math.min(mnx, x); mny = Math.min(mny, y); mxx = Math.max(mxx, x); mxy = Math.max(mxy, y); } };
      outline.forEach(p => add(p[0], p[1]));
      walls.forEach(w => { add(w[0], w[1]); add(w[2], w[3]); });
      rooms.forEach(r => { add(r.x, r.y); add(r.x + r.w, r.y + r.d); });
      if (!Number.isFinite(mnx)) return null;
      const margin = 0.8;
      mnx -= margin; mny -= margin; mxx += margin; mxy += margin;
      const S = 44;
      const W = Math.max(220, Math.round((mxx - mnx) * S));
      const H = Math.max(220, Math.round((mxy - mny) * S));
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const g = cv.getContext('2d');
      const px = (x) => (x - mnx) * S, py = (y) => (y - mny) * S;
      const FONT = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';
      g.fillStyle = '#f6f4ef';
      g.fillRect(0, 0, W, H);
      // 房间底色 + 细边
      rooms.forEach(r => {
        // 交通空间（过道/走廊/客厅/餐厅/楼梯间）单独淡色填底，表示“过道属性”
        g.fillStyle = r.circulation ? '#eeece3' : '#ffffff';
        g.fillRect(px(r.x), py(r.y), r.w * S, r.d * S);
        g.strokeStyle = '#d9d5cb';
        g.lineWidth = 1;
        g.strokeRect(px(r.x), py(r.y), r.w * S, r.d * S);
      });
      // 墙体
      const line = (x1, y1, x2, y2, w, color) => {
        g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'butt';
        g.beginPath(); g.moveTo(px(x1), py(y1)); g.lineTo(px(x2), py(y2)); g.stroke();
      };
      if (level.wall_rings) {
        g.fillStyle='#222';
        for (const rings of level.wall_rings) {
          g.beginPath();
          for (const ring of rings) {
            ring.forEach(([x,y],i)=>i ? g.lineTo(px(x),py(y)) : g.moveTo(px(x),py(y)));
            g.closePath();
          }
          g.fill('evenodd');
        }
      } else {
        outline.forEach((a, i) => { const b = outline[(i + 1) % outline.length]; line(a[0], a[1], b[0], b[1], 5, '#1b1b1b'); });
      walls.forEach(w => line(w[0], w[1], w[2], w[3], 3.1, '#262626'));
      }
      // 洞口所在墙的方向
      const nearestDir = (x, y) => {
        let best = null;
        const all = walls.map(w => [w[0], w[1], w[2], w[3]]);
        outline.forEach((a, i) => { const b = outline[(i + 1) % outline.length]; all.push([a[0], a[1], b[0], b[1]]); });
        for (const w of all) {
          const vx = w[2] - w[0], vy = w[3] - w[1];
          const L2 = vx * vx + vy * vy || 1e-9;
          let t = ((x - w[0]) * vx + (y - w[1]) * vy) / L2;
          t = Math.max(0, Math.min(1, t));
          const d = Math.hypot(x - (w[0] + vx * t), y - (w[1] + vy * t));
          if (!best || d < best.d) { const L = Math.sqrt(L2); best = { d, ux: vx / L, uy: vy / L }; }
        }
        return best;
      };
      const FACE = { n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] };
      // 门：擦墙 + 门扇 + 开启弧
      doors.forEach(d => {
        if (d.mx == null || d.my == null) return;
        const nd = d.at ? (d.at[2]-d.at[0]>d.at[3]-d.at[1] ? {ux:d.hinge==='E'?-1:1,uy:0} : {ux:0,uy:d.hinge==='N'?-1:1}) : nearestDir(d.mx, d.my); if (!nd) return;
        const w = Math.max(0.6, d.w || 0.9);
        g.strokeStyle = '#ffffff'; g.lineWidth = 8;
        g.beginPath(); g.moveTo(px(d.mx - nd.ux * w / 2), py(d.my - nd.uy * w / 2));
        g.lineTo(px(d.mx + nd.ux * w / 2), py(d.my + nd.uy * w / 2)); g.stroke();
        if (d.operation === 'sliding') {
          // 平移门：两扇错开，不画开启弧
          const nx = -nd.uy, ny = nd.ux;
          g.strokeStyle = '#303030'; g.lineWidth = 1.4;
          g.beginPath();
          g.moveTo(px(d.mx - nd.ux * w / 2 + nx * -0.055), py(d.my - nd.uy * w / 2 + ny * -0.055));
          g.lineTo(px(d.mx + 0.08 * nd.ux + nx * -0.055), py(d.my + 0.08 * nd.uy + ny * -0.055));
          g.stroke();
          g.beginPath();
          g.moveTo(px(d.mx - 0.08 * nd.ux + nx * 0.055), py(d.my - 0.08 * nd.uy + ny * 0.055));
          g.lineTo(px(d.mx + nd.ux * w / 2 + nx * 0.055), py(d.my + nd.uy * w / 2 + ny * 0.055));
          g.stroke();
          return;
        }
        const fd = FACE[d.opens?.toLowerCase() || d.face || 's'] || [0, -1];
        const t = d.at ? Math.min(d.at[2]-d.at[0],d.at[3]-d.at[1])/2 : 0;
        const hx = d.mx - nd.ux*w/2 + fd[0]*t, hy = d.my - nd.uy*w/2 + fd[1]*t;
        g.strokeStyle = '#303030'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(px(hx), py(hy)); g.lineTo(px(hx + fd[0] * w), py(hy + fd[1] * w)); g.stroke();
        const a0 = Math.atan2(nd.uy, nd.ux), a1 = Math.atan2(fd[1], fd[0]);
        let da = a1 - a0; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
        g.beginPath(); g.arc(px(hx), py(hy), w * S, a0, a0 + da, da < 0); g.stroke();
      });
      // 窗：擦墙 + 双细线
      wins.forEach(wd => {
        if (wd.mx == null || wd.my == null) return;
        const nd = wd.at ? (wd.at[2]-wd.at[0]>wd.at[3]-wd.at[1] ? {ux:1,uy:0} : {ux:0,uy:1}) : nearestDir(wd.mx, wd.my); if (!nd) return;
        const w = Math.max(0.6, wd.w || 1.5);
        g.strokeStyle = '#ffffff'; g.lineWidth = 8;
        g.beginPath(); g.moveTo(px(wd.mx - nd.ux * w / 2), py(wd.my - nd.uy * w / 2));
        g.lineTo(px(wd.mx + nd.ux * w / 2), py(wd.my + nd.uy * w / 2)); g.stroke();
        const nx2 = -nd.uy, ny2 = nd.ux;
        g.strokeStyle = '#4c6e8a'; g.lineWidth = 1.3;
        for (const off of [-0.045, 0.045]) {
          g.beginPath();
          g.moveTo(px(wd.mx - nd.ux * w / 2 + nx2 * off), py(wd.my - nd.uy * w / 2 + ny2 * off));
          g.lineTo(px(wd.mx + nd.ux * w / 2 + nx2 * off), py(wd.my + nd.uy * w / 2 + ny2 * off));
          g.stroke();
        }
      });
      // 楼梯：梯段 + 踏步线 + 平台 + 上行箭头
      if (st) {
        const fls = st.flights || [];
        const alongX = st.axis === 'x';
        fls.forEach(fl => {
          const [x0, y0, x1, y1] = fl;
          g.strokeStyle = '#3a3a3a'; g.lineWidth = 1.2;
          g.strokeRect(px(x0), py(y0), (x1 - x0) * S, (y1 - y0) * S);
          const run = alongX ? (x1 - x0) : (y1 - y0);
          const nT = Math.max(3, Math.round(run / 0.26));
          for (let k = 1; k < nT; k++) {
            if (alongX) {
              const x = x0 + run * k / nT;
              g.beginPath(); g.moveTo(px(x), py(y0)); g.lineTo(px(x), py(y1)); g.stroke();
            } else {
              const y = y0 + run * k / nT;
              g.beginPath(); g.moveTo(px(x0), py(y)); g.lineTo(px(x1), py(y)); g.stroke();
            }
          }
        });
        if (st.turn) {
          const [tx0, ty0, tx1, ty1] = st.turn;
          g.fillStyle = 'rgba(210,205,195,0.7)';
          g.fillRect(px(tx0), py(ty0), (tx1 - tx0) * S, (ty1 - ty0) * S);
          g.strokeStyle = '#555'; g.lineWidth = 1.2;
          g.strokeRect(px(tx0), py(ty0), (tx1 - tx0) * S, (ty1 - ty0) * S);
        }
        if (fls.length) {
          const [x0, y0, x1, y1] = fls[0];
          const cx0 = (x0 + x1) / 2, cy0 = (y0 + y1) / 2;
          const L = (alongX ? (x1 - x0) : (y1 - y0)) * 0.42;
          const ax = alongX ? cx0 - L : cx0, ay = alongX ? cy0 : cy0 - L;
          const bx2 = alongX ? cx0 + L : cx0, by2 = alongX ? cy0 : cy0 + L;
          g.strokeStyle = '#333'; g.lineWidth = 1.3;
          g.beginPath(); g.moveTo(px(ax), py(ay)); g.lineTo(px(bx2), py(by2)); g.stroke();
          const ang = Math.atan2(by2 - ay, bx2 - ax);
          g.beginPath();
          g.moveTo(px(bx2), py(by2));
          g.lineTo(px(bx2 - 0.18 * Math.cos(ang - 0.5)), py(by2 - 0.18 * Math.sin(ang - 0.5)));
          g.moveTo(px(bx2), py(by2));
          g.lineTo(px(bx2 - 0.18 * Math.cos(ang + 0.5)), py(by2 - 0.18 * Math.sin(ang + 0.5)));
          g.stroke();
          g.fillStyle = '#333';
          g.font = `600 13px ${FONT}`;
          g.textAlign = 'center'; g.textBaseline = 'middle';
          if (!level.wall_rings) g.fillText(st.has_up===false ? '下' : st.has_down ? '上 / 下' : '上', px(alongX ? cx0 : cx0 + 0.32), py(alongX ? cy0 - 0.32 : cy0));
        }
      }
      // The plan is mapped north-up on the slab. Invert glyphs only, not the plan coordinates.
      const label = (text,x,y) => {
        g.save();
        g.translate(x,y);
        if (level.wall_rings) g.scale(1,-1);
        g.fillText(text,0,0);
        g.restore();
      };
      // 房间名
      g.textAlign = 'center'; g.textBaseline = 'middle';
      rooms.forEach(r => {
        if (!r.name) return;
        const fs = Math.max(9, Math.min(15, Math.min(r.w, r.d) * S * .19, r.w*S*.76/r.name.length));
        g.font = `600 ${fs}px ${FONT}`;
        g.fillStyle = '#242424';
        label(r.name, px(r.x + r.w / 2), py(r.y + r.d / 2));
      });
      // 标题与外廓尺寸
      g.textAlign = 'left';
      g.font = `700 15px ${FONT}`;
      g.fillStyle = '#1f1f1f';
      g.fillText(`${f + 1} 层平面图`, 14, 22);
      if (outline.length) {
        const oxs = outline.map(p => p[0]), oys = outline.map(p => p[1]);
        const ow = (Math.max(...oxs) - Math.min(...oxs)).toFixed(1), od = (Math.max(...oys) - Math.min(...oys)).toFixed(1);
        g.font = `500 12px ${FONT}`; g.fillStyle = '#555';
        g.fillText(`${ow} × ${od} m`, 14, H - 10);
      }
      return { cv, minXM: mnx, minYM: mny, maxXM: mxx, maxYM: mxy };
    }

    // One set of XYZ triangles is shared with the Blender/GLB exporter.
    function measuredScene(parsed, rule, autoFrame) {
      courtyardRenderContext = null;
      const m = parsed.measured;
      const el = id => document.getElementById(id);
      el('overlayLabel').textContent='用地红线';
      const layer = el('modelLayer').value;
      const floor = Number(layer);
      const section = layer !== 'all';
      const exploded = !section && el('explodedChk').checked;
      const gap = exploded ? Number(el('explodeGap').value) : 0;
      const dim = el('dimensionChk').checked;
      const opacity = Number(el('explodeOpacity').value) / 100;
      const fancy = el('fancyChk').checked;
      const [ox,oy] = m.origin;
      const parent = new THREE.Group();
      parent.rotation.y = THREE.MathUtils.degToRad(m.angle);
      houseRoot.add(parent);
      const finish = (color, roughness=.82) => new THREE.MeshStandardMaterial({color, roughness});
      const mats = {
        wall: styleWallMat(rule,fancy), court: finish(rule.courtyardWallColor),
        glass: new THREE.MeshPhysicalMaterial({color:0x90acb3, transparent:true, opacity:.42,
          roughness:.12, depthWrite:false, metalness:.18, side:THREE.DoubleSide}),
        frame: finish(rule.trimColor,.42), wood:finish(rule.doorColor || 0x594031,.5),
        trim:finish(0x494b4c), brass:finish(0xbb9959,.35), roof:styleRoofMat(rule,fancy),
        stone:finish(rule.stoneColor ?? 0xcec6ba), tile:finish(0x26272a), pave:finish(0x989b9b),
        grass:finish(0x84936b), leaf:finish(0x385338), sage:finish(0x73845d)
      };
      if (el('warmLightsChk').checked) {
        mats.glass.emissive.setHex(0xffd188);
        mats.glass.emissiveIntensity = .11;
      }
      const fades = {};
      const bound = new THREE.Box3();
      const modelBounds = new THREE.Box3();
      const wallObjects = { Boundary: [], Coping: [], GateCheek: [], GateCap: [] };
      const wallSources = { Boundary: [], Coping: [], GateCheek: [], GateCap: [] };
      for (const g of m.meshes) {
        if (['TimberScreen','NeoEave'].includes(g.name) && !['xinzhongshi','suzhou','xinjie','zhedong'].includes(activeStyleKey)) continue;
        const geom = new THREE.BufferGeometry();
        const positions = [], uv = [];
        for (const [x,y,z] of g.v) {
          positions.push(x,z,-y);
          uv.push((x + z*.25)/3,(y+z)/3);
        }
        geom.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
        geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
        geom.setIndex(g.f.flat());
        const flat = geom.toNonIndexed();
        geom.dispose();
        flat.computeVertexNormals();
        flat.computeBoundingBox();
        const faded = g.level >= 0 && (exploded || dim) &&
          !['Step','Riser','Landing','Nosing','Flight','Post','Rail','Slab'].includes(g.name);
        const base = mats[g.mat];
        const mat = faded ? (fades[g.mat] ||= Object.assign(base.clone(),
          {transparent:true, opacity:Math.min(base.opacity,opacity), depthWrite:false})) : base;
        const obj = new THREE.Mesh(flat,mat);
        obj.name = g.name;
        obj.position.y = Math.max(0,g.level)*gap;
        obj.castShadow = obj.receiveShadow = true;
        const incoming = section && floor>0 && g.level===floor-1 &&
          ['Landing','Riser','Step','Nosing','Flight','Post','Rail','Guard'].includes(g.name);
        obj.visible = !section || (g.level===floor && g.name!=='Ceiling') || incoming;
        if (['Garden','Drive','Pedestrian','Patio','Joints','Bay','Edging'].includes(g.name)) obj.visible &&= el('showPavingChk').checked;
        if (g.name==='Furniture') obj.visible &&= el('showFurniture').checked;
        if (g.level === 0 && g.name === 'Slab') modelBounds.copy(flat.boundingBox);
        if (wallObjects[g.name]) {
          wallObjects[g.name].push(obj);
          wallSources[g.name].push(g);
        }
        if (/^(Door|Window)\d+$/.test(g.name)) {
          // Actual frame extents, not a copy of the expected PDF values.
          const c=flat.boundingBox.getCenter(new THREE.Vector3()), d=flat.boundingBox.getSize(new THREE.Vector3());
          const data = {mx:c.x+ox,my:oy-c.z,w:Math.max(d.x,d.z)};
          obj.userData = g.name.startsWith('Door') ? {level:g.level,kind:'door',door:data}
                                                 : {level:g.level,kind:'window',...data};
        }
        obj.userData.auditFloor=g.level;
        obj.userData.displayGap=obj.position.y;
        if (obj.visible && !incoming) bound.union(flat.boundingBox.clone().translate(obj.position));
        parent.add(obj);
        if (el('showPlansChk').checked && g.name==='Slab' && obj.visible) {
          const info=drawFloorPlanCanvas(parsed.levels[g.level],g.level,parsed.k_pt_per_m);
          if (!info) continue;
          const texture=new THREE.CanvasTexture(info.cv);
          texture.colorSpace=THREE.SRGBColorSpace;
          const texCoords=[];
          for (const [x,y] of g.v) texCoords.push((x+ox-info.minXM)/(info.maxXM-info.minXM),
                                                1-(y+oy-info.minYM)/(info.maxYM-info.minYM));
          const surface=new THREE.BufferGeometry();
          surface.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
          surface.setAttribute('uv',new THREE.Float32BufferAttribute(texCoords,2));
          const z=parsed.levels[g.level].elevation;
          surface.setIndex(g.f.filter(f => f.every(i => Math.abs(g.v[i][2]-z)<.00001)).flat());
          const decal=new THREE.Mesh(surface,new THREE.MeshBasicMaterial({map:texture,side:THREE.FrontSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
          decal.name='FloorPlan';
          decal.userData.level=g.level;
          decal.position.y=obj.position.y+.003;
          decal.userData.disposeMap=true;
          parent.add(decal);
        }
      }
      const wallSite = (parsed.site?.outline_pt || []).map(([x, y]) => [
        x / parsed.k_pt_per_m - ox,
        y / parsed.k_pt_per_m - oy
      ]);
      courtyardRenderContext = {
        mode: 'measured', wallSources, sitePoly: wallSite,
        toPlan: point => [point[0], -point[1]],
        originalTop: wallSourceTop(wallSources)
      };
      applyCourtyardWallAppearance({
        wallObjects, wallSources, sitePoly: wallSite,
        toPlan: point => [point[0], -point[1]],
        container: parent, section, floor,
        railMat: mats.wood, postMat: mats.wood
      });
      if (!section || floor===-1) {
        for (const [x,y,s] of m.trees) addCourtyardTree(parent,x,-y,s);
        const terrain=new THREE.Mesh(new THREE.PlaneGeometry(360,360),finish(0x717f63));
        terrain.rotation.x=-Math.PI/2;
        terrain.position.y=-.061;
        terrain.receiveShadow=true;
        houseRoot.add(terrain);
      }
      if (el('showOverlayChk').checked && (!section || floor===-1)) {
        // A scanned title block has no registration. Overlay only the surveyed ring.
        const pts=parsed.site.outline_pt.map(([x,y])=>new THREE.Vector3(x/parsed.k_pt_per_m-ox,.012,oy-y/parsed.k_pt_per_m));
        parent.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({color:0xe43f36,depthTest:false})));
      }
      const centre=modelBounds.getCenter(new THREE.Vector3()), size=modelBounds.getSize(new THREE.Vector3());
      if (dim) {
        const mainB = parsed.buildings?.[0];
        const begin=houseRoot.children.length;
        addDimensions(centre.x,centre.z,mainB?.w_m || size.x,mainB?.d_m || size.z,
                      m.eave,parsed.floor_height_m,m.floors,parsed.levels.map(l=>l.d_m));
        for (const child of houseRoot.children.slice(begin)) parent.add(child);
        addPdfDetailedDimensions(parsed, m, parent, {section, floor, gap, centre, size,
          allFloors: el('dimensionAllFloorsChk').checked});
      } else {
        setDimensionNote(DIMENSION_NOTE_DEFAULT);
        hideDimensionDetails();
      }
      const span=bound.getSize(new THREE.Vector3());
      const total=m.eave+gap*m.floors+Math.max(0,(m.ridge||0)-m.eave);
      applyLightingAndPost(total,m.site_span);
      if (autoFrame && !bound.isEmpty()) {
        const focus=bound.getCenter(new THREE.Vector3()).applyQuaternion(parent.quaternion);
        if (!section) focus.y *= .78;
        const radius=Math.max(span.x,span.z,span.y,5);
        controls.target.copy(focus);
        const offset = section ? new THREE.Vector3(.06,1.77,.37) : new THREE.Vector3(.94,.97,1.32);
        camera.position.copy(focus).addScaledVector(offset,radius*Math.max(1,1.5/camera.aspect));
        controls.update();
      }
      el('valExplode').textContent=el('explodeGap').value+' m';
      el('valOpacity').textContent=el('explodeOpacity').value+'%';
      el('valFloorH').textContent=parsed.floor_height_m.toFixed(2)+' m';
      el('infoFloors').textContent=el('valFloors').textContent=m.floors+' 层';
      const a=m.stats;
      el('modelStats').textContent = (a.furniture ? a.furniture+' 件家具 · ' : '') + a.doors+' 门 · '+a.windows+' 窗 · '+a.risers+' 级楼梯 · '+a.voids+
        ' 处梯洞 · '+a.gates+' 处院墙开口 · '+a.trees+' 株乔木。'+m.warnings.join('。');
      roomOverlay.bind(parsed,parent,gap);
    }

    function buildFromParsed(autoFrame = false) {
      clearGroup(houseRoot);
      courtyardRenderContext = null;
      const parsed = parsedData;
      if (!parsed) return;
      const k = parsed.k_pt_per_m || 28.35;
      const floors = Math.max(1, Math.min(12, Number(document.getElementById('bFloors').value) || (parsed.floors || 3)));
      const floorH = Number(document.getElementById('bFloorH').value) || 3.0;
      const roofType = document.getElementById('roofType').value;
      const showOverlay = document.getElementById('showOverlayChk').checked;
      const warmLightsOn = document.getElementById('warmLightsChk').checked;
      const rule = STYLE_RULES[activeStyleKey] || STYLE_RULES.xinjie;

      document.getElementById('valFloors').textContent = `${floors} 层`;
      document.getElementById('valFloorH').textContent = `${floorH.toFixed(2)} m`;
      document.getElementById('infoFloors').textContent = `${floors} 层`;
      document.getElementById('infoStyle').textContent = rule.label;
      const mainInfo = parsed.buildings?.[0];
      if (mainInfo && Number.isFinite(Number(mainInfo.w_m))) {
        document.getElementById('valWidth').textContent = `${Number(mainInfo.w_m).toFixed(1)} m`;
        document.getElementById('valDepth').textContent = `${Number(mainInfo.d_m).toFixed(1)} m`;
        document.getElementById('infoSize').textContent = `${Number(mainInfo.w_m).toFixed(1)}m × ${Number(mainInfo.d_m).toFixed(1)}m`;
      }
      if (parsed.site) document.getElementById('valYard').textContent = `${parsed.site.d_m.toFixed(1)} m`;

      if (parsed.measured) return measuredScene(parsed, rule, autoFrame);
      document.getElementById('overlayLabel').textContent='整页参考底图 · 未配准';

      // 世界坐标：site 中心为原点，PDF pt → 米
      let cx = 0, cy = 0;
      const sitePts = parsed.site?.outline_pt || [];
      if (sitePts.length) {
        const xs = sitePts.map(p => p[0]), ys = sitePts.map(p => p[1]);
        cx = (Math.min(...xs) + Math.max(...xs)) / 2;
        cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      } else if (parsed.buildings?.length) {
        cx = (parsed.buildings[0].bbox_pt[0] + parsed.buildings[0].bbox_pt[2]) / 2;
        cy = (parsed.buildings[0].bbox_pt[1] + parsed.buildings[0].bbox_pt[3]) / 2;
      }
      const X = (px) => (px - cx) / k;
      const Z = (py) => (py - cy) / k;
      const toPts = (list) => normalizeOutline(list.map(p => [X(p[0]), Z(p[1])]));
      const pointInPoly = (x, z, poly) => {
        let inside = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
          const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
          if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) inside = !inside;
        }
        return inside;
      };
      const distToPoly = (x, z, poly) => {
        let best = 1e9;
        for (let i = 0; i < poly.length; i++) {
          const a = poly[i], b = poly[(i + 1) % poly.length];
          const vx = b[0] - a[0], vz = b[1] - a[1];
          const L2 = vx * vx + vz * vz || 1e-9;
          let t = ((x - a[0]) * vx + (z - a[1]) * vz) / L2;
          t = Math.max(0, Math.min(1, t));
          best = Math.min(best, Math.hypot(x - (a[0] + vx * t), z - (a[1] + vz * t)));
        }
        return best;
      };

      const fancyM = document.getElementById('fancyChk').checked;
      const wallMat = styleWallMat(rule, fancyM);
      const plinthMat = new THREE.MeshStandardMaterial({ color: rule.plinthColor, roughness: 0.88, bumpMap: wallBumpTex, bumpScale: 0.02 });
      const roofMat = styleRoofMat(rule, fancyM);
      const NEO = !!rule.neo;
      const frameMat = new THREE.MeshStandardMaterial({ color: rule.trimColor, roughness: NEO ? 0.42 : 0.48, metalness: rule.metalnessTrim ?? 0.15 });
      const doorMat = new THREE.MeshStandardMaterial({ color: rule.doorColor || rule.trimColor, roughness: 0.55, metalness: 0.06 });
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xb08a4f, metalness: 0.85, roughness: 0.3 });
      const capMat = new THREE.MeshStandardMaterial({ color: 0x3d4045, roughness: 0.5, metalness: 0.2 });
      const glassMat = NEO
        ? new THREE.MeshPhysicalMaterial({ color: 0x9fb8c1, roughness: 0.05, metalness: 0.0, reflectivity: 0.18,
            transparent: true, opacity: 0.55, clearcoat: 1.0, clearcoatRoughness: 0.05 })
        : new THREE.MeshPhysicalMaterial({ color: 0x8ab8e6, roughness: 0.08, metalness: 0.05, reflectivity: 0.95, clearcoat: 1.0, clearcoatRoughness: 0.08 });
      const warmGlowMat = new THREE.MeshStandardMaterial({ color: 0xffdf9e, emissive: 0xffb347, emissiveIntensity: 1.65, roughness: 0.25 });
      const cWallMat = new THREE.MeshStandardMaterial({ color: rule.courtyardWallColor, roughness: 0.86, bumpMap: wallBumpTex, bumpScale: 0.015 });

      // 大环境草地
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 320),
        new THREE.MeshStandardMaterial({ color: 0x7c8a70, roughness: 0.94, bumpMap: groundBumpTex, bumpScale: 0.03 }));
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.02;
      ground.receiveShadow = true;
      houseRoot.add(ground);

      let maxSpan = 24;

      // 院落地坪 + 院墙
      if (sitePts.length >= 3) {
        const pts = toPts(sitePts);
        const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
        const floorMesh = new THREE.Mesh(new THREE.ShapeGeometry(shape),
          new THREE.MeshStandardMaterial({ color: rule.pavingColor, roughness: 0.88, bumpMap: wallBumpTex, bumpScale: 0.015 }));
        floorMesh.rotation.x = -Math.PI / 2;
        floorMesh.position.y = -.012;
        floorMesh.visible = document.getElementById('showPavingChk').checked;
        floorMesh.receiveShadow = true;
        houseRoot.add(floorMesh);

        if (overlayTexture && showOverlay) {
          const plane = new THREE.Mesh(new THREE.ShapeGeometry(shape),
            new THREE.MeshBasicMaterial({ map: overlayTexture, transparent: true, opacity: 0.6 }));
          plane.rotation.x = -Math.PI / 2;
          plane.position.y = -.006;
          houseRoot.add(plane);
        }

        // Geometry-only PDF coordinates have Y down; reverse triangle winding.
        const wallObjects = { Boundary: [], Coping: [], GateCheek: [], GateCap: [] };
        const wallSources = { Boundary: [], Coping: [], GateCheek: [], GateCap: [] };
        for (const g of parsed.fence || []) {
          const geo=new THREE.BufferGeometry();
          geo.setAttribute('position',new THREE.Float32BufferAttribute(g.v.flatMap(([x,y,z])=>[x,z,y]),3));
          geo.setIndex(g.f.flatMap(([a,b,c])=>[a,c,b]));
          const solid=geo.toNonIndexed();
          solid.computeVertexNormals();
          const part=new THREE.Mesh(solid,g.mat==='frame'?capMat:cWallMat);
          part.name = g.name;
          part.castShadow=part.receiveShadow=true;
          houseRoot.add(part);
          if (wallObjects[g.name]) {
            wallObjects[g.name].push(part);
            wallSources[g.name].push(g);
          }
          geo.dispose();
        }
        const wallSitePoly = sitePts.map(([px, py]) => [X(px), Z(py)]);
        courtyardRenderContext = {
          mode: 'fallback', wallSources, sitePoly: wallSitePoly,
          toPlan: point => [point[0], point[1]],
          originalTop: wallSourceTop(wallSources)
        };
        applyCourtyardWallAppearance({
          wallObjects, wallSources,
          sitePoly: wallSitePoly,
          toPlan: point => [point[0], point[1]],
          container: houseRoot, section: false, floor: null,
          railMat: doorMat, postMat: doorMat
        });
        maxSpan=Math.max(maxSpan,parsed.site.w_m+6,parsed.site.d_m+6);
      }

      // 建筑体块（按层生成，支持爆炸图与精细门窗）
      const buildings = parsed.buildings || [];
      let mainTotalH = 9;
      const exploded = document.getElementById('explodedChk').checked;
      const opPct = Number(document.getElementById('explodeOpacity')?.value || 25);
      const opExplode = Math.max(0.06, Math.min(0.95, opPct / 100));
      const opDim = Math.max(0.06, Math.min(0.85, opPct / 100 * 0.6));
      const valOpacityEl = document.getElementById('valOpacity');
      if (valOpacityEl) valOpacityEl.textContent = opPct + '%';
      const dimensionMode = document.getElementById('dimensionChk').checked;
      // 爆炸/半透明模式：门窗（含框、玻璃、五金、窗台）与墙壳一样淡化，避免挡住内部户型
      const fadeX = exploded || dimensionMode;
      const fadeOpacity = exploded ? opExplode : opDim;
      const fadeMat = (m) => {
        if (!fadeX) return m;
        const c = m.clone();
        c.transparent = true;
        c.opacity = fadeOpacity;
        c.depthWrite = false;
        return c;
      };
      const frameMatX = fadeMat(frameMat);
      const doorMatX = fadeMat(doorMat);
      const brassMatX = fadeMat(brassMat);
      const glassMatX = fadeMat(glassMat);
      const warmGlowMatX = fadeMat(warmGlowMat);
      const explodeGap = Number(document.getElementById('explodeGap').value) || 2.5;
      const fancy = document.getElementById('fancyChk').checked;
      document.getElementById('valExplode').textContent = explodeGap.toFixed(1) + ' m';
      const slabMat = new THREE.MeshStandardMaterial({ color: 0xb9c0c9, roughness: 0.9 });
      buildings.forEach((b, idx) => {
        // 建筑轮廓：总平面建筑外轮廓（外扩墙厚）
        const basePts = (b.outline_pt && b.outline_pt.length >= 3)
          ? toPts(b.outline_pt)
          : normalizeOutline([[X(b.bbox_pt[0]), Z(b.bbox_pt[1])], [X(b.bbox_pt[2]), Z(b.bbox_pt[1])],
                              [X(b.bbox_pt[2]), Z(b.bbox_pt[3])], [X(b.bbox_pt[0]), Z(b.bbox_pt[3])]]);
        const bFloors = idx === 0 ? floors : Math.max(1, Math.min(3, Number(b.floors) || 1));
        const totalH = bFloors * floorH + (exploded ? (bFloors - 1) * explodeGap : 0);
        if (idx === 0) mainTotalH = totalH;

        const xs0 = basePts.map(p => p[0]), zs0 = basePts.map(p => p[1]);
        const minX0 = Math.min(...xs0), maxX0 = Math.max(...xs0);
        const minZ0 = Math.min(...zs0), maxZ0 = Math.max(...zs0);
        const wallW = maxX0 - minX0, wallD = maxZ0 - minZ0;
        const cxB = (minX0 + maxX0) / 2, czB = (minZ0 + maxZ0) / 2;

        // 按层生成：外墙 + 楼板 + 隔墙 + 门窗（主楼每层轮廓用解析的 footprint）
        for (let f = 0; f < bFloors; f++) {
          const lvl = idx === 0 ? (parsed.levels || [])[f] : null;
          const pts = (lvl && lvl.footprint_pt && lvl.footprint_pt.length >= 3) ? toPts(lvl.footprint_pt) : basePts;
          const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
          const yBase = exploded ? f * (floorH + explodeGap) : f * floorH;
          const shellGeo = new THREE.ExtrudeGeometry(shape, { depth: floorH, bevelEnabled: false });
          // ExtrudeGeometry group 0 caps both ends. Use only its vertical shell.
          const sides = shellGeo.groups.find(g => g.materialIndex === 1);
          if (sides) shellGeo.setDrawRange(sides.start, sides.count);
          shellGeo.rotateX(-Math.PI / 2);
          const shellMatUse = (exploded || dimensionMode) ? wallMat.clone() : wallMat;
          if (exploded || dimensionMode) {
            shellMatUse.transparent = true;
            shellMatUse.opacity = exploded ? opExplode : opDim;
            shellMatUse.depthWrite = false;
          }
          const shell = new THREE.Mesh(shellGeo, shellMatUse);
          shell.position.y = yBase;
          shell.castShadow = true;
          shell.receiveShadow = true;
          houseRoot.add(shell);
          const slabMatUse = (exploded || dimensionMode) ? slabMat.clone() : slabMat;
          if (exploded || dimensionMode) {
            slabMatUse.transparent = true;
            slabMatUse.opacity = exploded ? Math.min(0.92, opExplode + 0.18) : Math.min(0.7, opDim + 0.15);
            slabMatUse.depthWrite = false;
          }
          const slab = new THREE.Mesh(new THREE.ShapeGeometry(shape), slabMatUse);
          slab.rotation.x = -Math.PI / 2;
          slab.position.y = yBase;
          slab.name='Slab';
          slab.receiveShadow = true;
          houseRoot.add(slab);
          // 爆炸图：把本层室内布局平面图贴在地板顶面（与 3D 墙体/门窗共用同一份模型坐标）
          if (document.getElementById('showPlansChk').checked && lvl) {
            const planInfo = drawFloorPlanCanvas(lvl, f, k);
            if (planInfo) {
              const planTex = new THREE.CanvasTexture(planInfo.cv);
              if ('colorSpace' in planTex && THREE.SRGBColorSpace) planTex.colorSpace = THREE.SRGBColorSpace;
              planTex.anisotropy = (renderer.capabilities && renderer.capabilities.getMaxAnisotropy) ? renderer.capabilities.getMaxAnisotropy() : 4;
              const planMat = new THREE.MeshBasicMaterial({
                map: planTex, transparent: true, opacity: 0.96, depthWrite: false,
                polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.FrontSide,
              });
              const pw = planInfo.maxXM - planInfo.minXM, pd = planInfo.maxYM - planInfo.minYM;
              const clip = new THREE.ShapeGeometry(shape);
              const {position,uv}=clip.attributes;
              for(let i=0;i<position.count;i++) uv.setXY(i,
                (position.getX(i)+cx/k-planInfo.minXM)/pw,
                1-(-position.getY(i)+cy/k-planInfo.minYM)/pd);
              const planMesh = new THREE.Mesh(clip, planMat);
              planMesh.name='FloorPlan';
              planMesh.userData={level:f,disposeMap:true};
              planMesh.rotation.x = -Math.PI / 2;
              planMesh.position.y = yBase + .003;
              planMesh.renderOrder = 6;
              houseRoot.add(planMesh);
            }
          }
          // Legacy stepped plans. Draw only exposed lower-floor edges, never the inset upper facade.
          if (idx===0 && f>0 && parsed.levels?.[f-1]?.footprint_pt?.length>=3) {
            const lower=toPts(parsed.levels[f-1].footprint_pt);
            const deck=new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(lower.map(([x,z])=>new THREE.Vector2(x,-z)))),slabMatUse);
            deck.rotation.x=-Math.PI/2;deck.position.y=yBase-.004;
            houseRoot.add(deck);
            lower.forEach(([x,z],i)=>{
              const [u,v]=lower[(i+1)%lower.length], len=Math.hypot(u-x,v-z);
              if(len<.3) return;
              const slices=Math.ceil(len/.08);
              let start=null;
              for(let s=0;s<=slices;s++){
                const t=(s+.5)/slices, a=x+t*(u-x),b=z+t*(v-z);
                const open=s<slices&&!pointInPoly(a,b,pts)&&distToPoly(a,b,pts)>.15;
                if(open && start===null) start=s;
                if(!open && start!==null){
                  const mid=(start+s)/2/slices;
                  let dx=-(v-z)/len*.10,dz=(u-x)/len*.10;
                  const mx=x+(u-x)*mid,mz=z+(v-z)*mid;
                  if(!pointInPoly(mx+dx,mz+dz,lower)){dx=-dx;dz=-dz;}
                  const wall=new THREE.Mesh(new THREE.BoxGeometry((s-start)*len/slices,1.2,.2),wallMat);
                  wall.name='TerraceWall';wall.position.set(mx+dx,yBase+.6,mz+dz);
                  wall.rotation.y=-Math.atan2(v-z,u-x);
                  houseRoot.add(wall);start=null;
                }
              }
            });
          }
          if (fancyM) {
            // 勒脚（墙底一圈略突出的深色条）与腰线（层顶挑出细条）
            const trimPts = pts;
            for (let ti = 0; ti < trimPts.length; ti++) {
              const a = trimPts[ti], b = trimPts[(ti + 1) % trimPts.length];
              const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
              if (len < 0.5) continue;
              const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
              const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
              const plinthStrip = new THREE.Mesh(new THREE.BoxGeometry(len + 0.08, 0.45, 0.34), plinthMat);
              plinthStrip.position.set(mx, yBase + 0.225, mz);
              plinthStrip.rotation.y = -ang;
              plinthStrip.castShadow = true;
              houseRoot.add(plinthStrip);
              const beltStrip = new THREE.Mesh(new THREE.BoxGeometry(len + 0.06, 0.12, 0.34), plinthMat);
              beltStrip.position.set(mx, yBase + floorH - 0.06, mz);
              beltStrip.rotation.y = -ang;
              beltStrip.castShadow = true;
              houseRoot.add(beltStrip);
            }
          }

          const pxs = pts.map(p => p[0]), pzs = pts.map(p => p[1]);
          const minX = Math.min(...pxs), maxX = Math.max(...pxs);
          const minZ = Math.min(...pzs), maxZ = Math.max(...pzs);
          const wallWf = maxX - minX, wallDf = maxZ - minZ;
          const frontZ = minZ;

          const doorCenters = [];
          const WX = (m) => m - cx / k;
          const WZ = (m) => m - cy / k;
          const faceDir = (face) => face === 'n' ? [0, 1] : face === 's' ? [0, -1] : face === 'e' ? [1, 0] : [-1, 0];
          // 外立面门窗：外墙壳按外表面建模，洞口（墙心线坐标）需外移到壳面，避免被墙埋住
          const SHELL_OUT = 0.16;
          const outlineSegPts = pts;
          const distToOutline = (x, z) => {
            let best = 1e9;
            for (let i = 0; i < outlineSegPts.length; i++) {
              const a = outlineSegPts[i], b = outlineSegPts[(i + 1) % outlineSegPts.length];
              const vx = b[0] - a[0], vz = b[1] - a[1];
              const L2 = vx * vx + vz * vz || 1e-9;
              let t = ((x - a[0]) * vx + (z - a[1]) * vz) / L2;
              t = Math.max(0, Math.min(1, t));
              best = Math.min(best, Math.hypot(x - (a[0] + vx * t), z - (a[1] + vz * t)));
            }
            return best;
          };
          const lvlDoors = (lvl && lvl.doors) || [];
          const lvlWins = (lvl && lvl.windows) || [];

          // 1) 先收集门中心（隔墙按门中心切门洞，保证连续且留洞）
          const doorList = lvlDoors.length ? lvlDoors
            : (f === 0 && idx === 0 ? [{ rx: 0.5, rz: 0.5, face: 's', w: 0.9, head: 2.1 }] : []);
          const doorsPlaced = [];
          doorList.forEach((d) => {
            // mx/my 为方案模型米制坐标；rx/rz 为图纸相对坐标（0~1，北=maxZ）
            const dx = (d.mx != null) ? WX(d.mx) : (minX + d.rx * wallWf);
            const dz = (d.my != null) ? WZ(d.my) : (maxZ - d.rz * wallDf);
            const doorW = Math.min(1.3, Math.max(0.5, d.w || 0.9));
            const doorH = Math.min(2.6, Math.max(1.9, d.head || 2.1));
            doorsPlaced.push({ d, dx, dz, doorW, doorH });
            doorCenters.push({ x: dx, z: dz, w: doorW, head: doorH });
          });

          // 2) 隔墙：模型墙表中心线（绝对米制坐标），完整连续、位置精确
          // 隔墙双源：方案模型墙表（米制）或图纸相对坐标（0~1）→ 统一世界坐标
          let wallSegsWorld = [];
          if (lvl && lvl.wall_segments && lvl.wall_segments.length) {
            for (const [x1, y1, x2, y2] of lvl.wall_segments) {
              wallSegsWorld.push([WX(x1), WZ(y1), WX(x2), WZ(y2)]);
            }
          } else if (lvl && lvl.walls_rel && lvl.walls_rel.length) {
            for (const [rx1, rz1, rx2, rz2] of lvl.walls_rel) {
              wallSegsWorld.push([minX + rx1 * wallWf, maxZ - rz1 * wallDf,
                                  minX + rx2 * wallWf, maxZ - rz2 * wallDf]);
            }
          }
          // 共线相邻段合并（≤8cm 缺口），保证本该连续的墙连续
          const merged = [];
          for (const seg of wallSegsWorld) {
            const h = Math.abs(seg[1] - seg[3]) < 0.05;
            const c = h ? (seg[1] + seg[3]) / 2 : (seg[0] + seg[2]) / 2;
            const a = h ? Math.min(seg[0], seg[2]) : Math.min(seg[1], seg[3]);
            const b = h ? Math.max(seg[0], seg[2]) : Math.max(seg[1], seg[3]);
            let done = false;
            for (const m of merged) {
              const mh = Math.abs(m[1] - m[3]) < 0.05;
              if (mh !== h) continue;
              const mc = mh ? (m[1] + m[3]) / 2 : (m[0] + m[2]) / 2;
              if (Math.abs(mc - c) > 0.06) continue;
              const ma = mh ? Math.min(m[0], m[2]) : Math.min(m[1], m[3]);
              const mb = mh ? Math.max(m[0], m[2]) : Math.max(m[1], m[3]);
              if (a <= mb + 0.08 && b >= ma - 0.08) {
                const na = Math.min(ma, a), nb = Math.max(mb, b);
                if (mh) { m[0] = na; m[2] = nb; } else { m[1] = na; m[3] = nb; }
                done = true;
                break;
              }
            }
            if (!done) merged.push(seg.slice());
          }
          for (const seg of merged) {
            const [sx1, sz1, sx2, sz2] = seg;
            const len = Math.hypot(sx2 - sx1, sz2 - sz1);
            if (len < 0.5) continue;
            const angle = Math.atan2(sz2 - sz1, sx2 - sx1);
            const ux = (sx2 - sx1) / len, uz = (sz2 - sz1) / len;
            const cuts = [];
            for (const dc of doorCenters) {
              const t = (dc.x - sx1) * ux + (dc.z - sz1) * uz;
              if (t < 0.02 * len || t > 0.98 * len) continue;
              const px = sx1 + ux * t, pz = sz1 + uz * t;
              if (Math.hypot(dc.x - px, dc.z - pz) < 0.18) cuts.push([t, dc.w || 0.9, dc.head || 2.1]);
            }
            cuts.sort((a, b) => a[0] - b[0]);
            const segs = [];
            let prev = 0;
            for (const [t, dw] of cuts) {
              const a = Math.max(prev, t - dw * 0.5);
              if (a > prev) segs.push([prev, a]);
              prev = Math.min(len, t + dw * 0.5);
            }
            if (prev < len) segs.push([prev, len]);
            for (const [a, b] of segs) {
              const segLen = b - a;
              if (segLen < 0.25) continue;
              const mx = sx1 + ux * (a + b) / 2, mz = sz1 + uz * (a + b) / 2;
              const wm = new THREE.Mesh(new THREE.BoxGeometry(segLen, floorH, 0.2), wallMat);
              wm.position.set(mx, yBase + floorH / 2, mz);
              wm.rotation.y = -angle;
              wm.userData = { kind: 'wall', level: f };
              wm.castShadow = true;
              wm.receiveShadow = true;
              houseRoot.add(wm);
            }
            // 门洞过梁：门洞上方补墙（墙在门上连续）
            for (const [t, dw, dh] of cuts) {
              const overTop = Math.max(0.4, Math.min(floorH - 0.1, dh || 2.1));
              const mx = sx1 + ux * t, mz = sz1 + uz * t;
              if (floorH - overTop < 0.05) continue;
              const lintel = new THREE.Mesh(new THREE.BoxGeometry(dw, floorH - overTop, 0.2), wallMat);
              lintel.position.set(mx, yBase + (overTop + floorH) / 2, mz);
              lintel.rotation.y = -angle;
              lintel.castShadow = true;
              lintel.receiveShadow = true;
              houseRoot.add(lintel);
            }
          }

          // 3) 门：每层都画，贴墙不凸出
          doorsPlaced.forEach(({ d, dx, dz, doorW, doorH }) => {
            const dir = faceDir(d.face || 's');
            const rotY = Math.atan2(dir[0], dir[1]);
            let gx = dx, gz = dz;
            if (distToOutline(dx, dz) < 0.4) { gx += dir[0] * SHELL_OUT; gz += dir[1] * SHELL_OUT; }
            const doorGroup = new THREE.Group();
            doorGroup.position.set(gx, yBase + 0.02, gz);
            doorGroup.rotation.y = rotY;
            doorGroup.userData = { kind: 'door', level: f, door: { mx: d.mx, my: d.my, face: d.face, w: doorW } };
            // 门框：左右门套 + 上槛（中空成洞，不再用整块封板，避免薄墙被看成门）
            const jambW = 0.07;
            const jambGeo = new THREE.BoxGeometry(jambW, doorH, 0.12);
            for (const sx of [-1, 1]) {
              const jamb = new THREE.Mesh(jambGeo, frameMatX);
              jamb.position.set(sx * (doorW / 2 - jambW / 2 + 0.005), doorH / 2, 0.005);
              jamb.castShadow = true;
              doorGroup.add(jamb);
            }
            const head = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.07, 0.12), frameMatX);
            head.position.set(0, doorH - 0.035, 0.005);
            head.castShadow = true;
            doorGroup.add(head);
            // 门扇：退入框内的薄板（略窄于洞口，保留两侧门套可见）
            const panel = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.16, doorH - 0.1, 0.035), doorMatX);
            panel.position.set(0, doorH / 2 - 0.04, 0.012);
            panel.castShadow = true;
            doorGroup.add(panel);
            if (fancy || NEO) {
              const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8), NEO ? brassMatX : frameMatX);
              handle.rotation.x = Math.PI / 2;
              handle.position.set(doorW / 2 - 0.12, doorH * 0.52, 0.1);
              doorGroup.add(handle);
            }
            houseRoot.add(doorGroup);
          });

          // 4) 窗：绝对位置 + 真实 sill/head，薄框薄玻璃贴墙（外凸 ≤ 2.5 cm）
          const usedWin = new Set();
          let winCounter = 0;
          const winList = lvlWins.length ? lvlWins
            : (f === 0 && idx === 0 ? [
                { rx: 0.31, rz: 0.5, face: 'n', w: 1.5 }, { rx: 0.69, rz: 0.5, face: 'n', w: 1.5 },
                { rx: 0.31, rz: 0.5, face: 's', w: 1.5 }, { rx: 0.69, rz: 0.5, face: 's', w: 1.5 },
              ] : []);
          winList.forEach((ws) => {
            const key = Math.round((ws.mx != null ? ws.mx : ws.rx) * 100) + ',' + Math.round((ws.my != null ? ws.my : ws.rz) * 100);
            if (usedWin.has(key)) return;
            usedWin.add(key);
            const wx2 = (ws.mx != null) ? WX(ws.mx) : (minX + ws.rx * wallWf);
            const wz2 = (ws.my != null) ? WZ(ws.my) : (maxZ - ws.rz * wallDf);
            const winW = Math.min(4.0, Math.max(0.6, ws.w || 1.5));
            const sill = Math.min(Math.max(ws.sill || 0.9, 0.2), floorH - 1.0);
            const head = Math.min(Math.max(ws.head || 2.1, sill + 0.5), floorH - 0.15);
            const winH = head - sill;
            const dir = faceDir(ws.face || 's');
            const rotY = Math.atan2(dir[0], dir[1]);
            let gx = wx2, gz = wz2;
            if (distToOutline(wx2, wz2) < 0.4) { gx += dir[0] * SHELL_OUT; gz += dir[1] * SHELL_OUT; }
            const winGroup = new THREE.Group();
            winGroup.position.set(gx, yBase + (sill + head) / 2, gz);
            winGroup.rotation.y = rotY;
            winGroup.userData = { kind: 'window', level: f, w: winW, mx: ws.mx ?? null, my: ws.my ?? null };
            const frame = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.1, winH + 0.1, 0.04), frameMatX);
            frame.position.set(0, 0, 0.012);
            frame.castShadow = true;
            winGroup.add(frame);
            const paneMat = (warmLightsOn && winCounter++ % 4 === 0) ? warmGlowMatX : glassMatX;
            const glass = new THREE.Mesh(new THREE.BoxGeometry(winW - 0.07, winH - 0.07, 0.02), paneMat);
            glass.position.set(0, 0, 0.024);
            winGroup.add(glass);
            const mv = new THREE.Mesh(new THREE.BoxGeometry(0.04, winH, 0.022), frameMatX);
            mv.position.set(0, 0, 0.025);
            winGroup.add(mv);
            if (!NEO) {
              const mh = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.04, 0.022), frameMatX);
              mh.position.set(0, winH * 0.22, 0.025);
              winGroup.add(mh);
            }
            const sillM = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.16, 0.06, 0.05), frameMatX);
            sillM.position.set(0, -winH / 2 - 0.03, 0.012);
            sillM.castShadow = true;
            winGroup.add(sillM);
            if (sill < 0.9 - 1e-6) {
              // 低窗台/落地窗：室内侧 1.10m 防护栏杆（与场景网格、立面栏杆线一致）
              const guardTop = 1.10 - (sill + head) / 2;
              const guardRail = new THREE.Mesh(new THREE.BoxGeometry(winW - 0.02, 0.04, 0.05), frameMatX);
              guardRail.position.set(0, guardTop, 0.055);
              guardRail.castShadow = true;
              winGroup.add(guardRail);
              [-0.36, -0.12, 0.12, 0.36].forEach((fx) => {
                const post = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1.10, 0.035), frameMatX);
                post.position.set(winW * fx, guardTop - 0.55, 0.055);
                winGroup.add(post);
              });
            }
            houseRoot.add(winGroup);
          });

          // 5) 楼梯：按真实梯段矩形逐级建模（踏步板 + 踢面），中间平台；无梯段时单跑踏步
          const stair = (lvl && lvl.stairs) || null;
          if (stair && stair.steps >= 3) {
            const scx = (stair.mx != null) ? WX(stair.mx) : (minX + stair.rx * wallWf);
            const scz = (stair.my != null) ? WZ(stair.my) : (maxZ - stair.rz * wallDf);
            const alongZ = stair.orient === 'v';
            const stairMat = plinthMat;
            const steps = Math.max(4, Math.min(18, Math.round(stair.steps || 10)));
            const totalRise = Math.min(floorH + 0.02, 0.165 * steps);
            const stepRise = totalRise / steps;
            const flights = stair.flights || null;
            if (flights && flights.length) {
              const alongX = stair.axis === 'x';
              const nFlights = flights.length;
              flights.forEach((fl, fi) => {
                const [fx0, fy0, fx1, fy1] = fl;
                const run = alongX ? (fx1 - fx0) : (fy1 - fy0);
                const lane = alongX ? (fy1 - fy0) : (fx1 - fx0);
                if (run < 0.25) return;
                const midAlong = alongX ? (fx0 + fx1) / 2 : (fy0 + fy1) / 2;
                const midAcross = alongX ? (fy0 + fy1) / 2 : (fx0 + fx1) / 2;
                // 上行方向：偶数梯段朝向平台、奇数梯段离开平台
                let dir = 1;
                if (stair.turn) {
                  const [tx0, ty0, tx1, ty1] = stair.turn;
                  const tAlong = alongX ? (tx0 + tx1) / 2 : (ty0 + ty1) / 2;
                  const toward = tAlong >= midAlong ? 1 : -1;
                  dir = (fi % 2 === 0) ? toward : -toward;
                }
                const nSteps = Math.max(2, Math.round(steps / nFlights));
                const stepRun = run / nSteps;
                const hStart = yBase + totalRise * (fi / nFlights);
                for (let k = 0; k < nSteps; k++) {
                  const off = (dir > 0 ? (k + 0.5) : (nSteps - 0.5 - k)) * stepRun - run / 2;
                  const alongM = midAlong + off;
                  const yTop = hStart + (k + 1) * stepRise;
                  const sxT = alongX ? stepRun + 0.02 : Math.max(0.5, lane);
                  const szT = alongX ? Math.max(0.5, lane) : stepRun + 0.02;
                  const tread = new THREE.Mesh(new THREE.BoxGeometry(sxT, 0.055, szT), stairMat);
                  tread.position.set(WX(alongX ? alongM : midAcross), yTop, WZ(alongX ? midAcross : alongM));
                  tread.castShadow = true;
                  tread.receiveShadow = true;
                  houseRoot.add(tread);
                  const edgeAlong = alongM - dir * stepRun / 2;
                  const sxR = alongX ? 0.035 : Math.max(0.5, lane);
                  const szR = alongX ? Math.max(0.5, lane) : 0.035;
                  const riser = new THREE.Mesh(new THREE.BoxGeometry(sxR, stepRise + 0.02, szR), stairMat);
                  riser.position.set(WX(alongX ? edgeAlong : midAcross), yTop - stepRise / 2 - 0.01, WZ(alongX ? midAcross : edgeAlong));
                  riser.castShadow = true;
                  houseRoot.add(riser);
                }
              });
              if (stair.turn) {
                const [tx0, ty0, tx1, ty1] = stair.turn;
                const landingY = yBase + totalRise / nFlights;   // 两跑楼梯：中间平台在半层处
                const plat = new THREE.Mesh(new THREE.BoxGeometry(
                  Math.abs(WX(tx1) - WX(tx0)), 0.14, Math.abs(WZ(ty1) - WZ(ty0))), stairMat);
                plat.position.set(WX((tx0 + tx1) / 2), landingY - 0.07, WZ((ty0 + ty1) / 2));
                plat.castShadow = true;
                plat.receiveShadow = true;
                houseRoot.add(plat);
              }
            } else {
              const alongX = !alongZ;
              const sw = Math.min(2.6, Math.max(0.8, stair.width_m || 1.0));
              const run = steps * 0.26;
              const stepRun = run / steps;
              for (let k = 0; k < steps; k++) {
                const alongM = -run / 2 + (k + 0.5) * stepRun;
                const yTop = yBase + (k + 1) * stepRise;
                const sxT = alongX ? stepRun + 0.02 : sw;
                const szT = alongX ? sw : stepRun + 0.02;
                const tread = new THREE.Mesh(new THREE.BoxGeometry(sxT, 0.055, szT), stairMat);
                tread.position.set(scx + (alongX ? alongM : 0), yTop, scz + (alongX ? 0 : alongM));
                tread.castShadow = true;
                tread.receiveShadow = true;
                houseRoot.add(tread);
              }
            }
          }
        }

        if (idx > 0) {
          // 附楼（主楼+附楼）：一层体量 + 简化门窗 + 同风格屋顶
          const annY = floorH * 0.52, annH = Math.min(1.4, floorH * 0.42);
          const nW = Math.max(1, Math.min(3, Math.floor(wallW / 2.8)));
          const span = Math.max(1.6, (wallW - 1.4) / Math.max(1, nW));
          for (let i = 0; i < nW; i++) {
            const wx = cxB + (i - (nW - 1) / 2) * span;
            addWindowUnit(houseRoot, wx, annY, czB + wallD / 2 + 0.02, 1.0, annH, frameMat, glassMat, warmGlowMat, 0, false, fancyM);
          }
          addWindowUnit(houseRoot, cxB - wallW / 2 - 0.02, annY, czB, 0.9, annH, frameMat, glassMat, warmGlowMat, -Math.PI / 2, false, fancyM);
          const aEave = 0.4, aRoofH = Math.max(0.8, Math.min(2.0, Math.min(wallW, wallD) * 0.24));
          if (roofType === 'gable') {
            const aShape = new THREE.Shape();
            const aHalf = wallD / 2 + aEave;
            aShape.moveTo(-aHalf, 0); aShape.lineTo(0, aRoofH); aShape.lineTo(aHalf, 0);
            aShape.lineTo(aHalf, -0.14); aShape.lineTo(0, aRoofH - 0.14); aShape.lineTo(-aHalf, -0.14);
            aShape.closePath();
            const aGeo = new THREE.ExtrudeGeometry(aShape, { depth: wallW, bevelEnabled: false });
            aGeo.rotateY(Math.PI / 2);
            const aMesh = new THREE.Mesh(aGeo, roofMat);
            aMesh.position.set(cxB - wallW / 2, totalH, czB);
            aMesh.castShadow = true; aMesh.receiveShadow = true;
            houseRoot.add(aMesh);
            const aG = new THREE.Shape();
            aG.moveTo(-wallD / 2, 0); aG.lineTo(0, aRoofH + 0.12); aG.lineTo(wallD / 2, 0); aG.closePath();
            const aGGeo = new THREE.ExtrudeGeometry(aG, { depth: wallW, bevelEnabled: false });
            aGGeo.rotateY(Math.PI / 2);
            const aGW = new THREE.Mesh(aGGeo, wallMat);
            aGW.position.set(cxB - wallW / 2, totalH, czB);
            houseRoot.add(aGW);
          } else if (roofType === 'hip') {
            const aCone = Math.max(wallW, wallD) * 0.78;
            const aHip = new THREE.Mesh(new THREE.ConeGeometry(aCone, aRoofH + 0.2, 4), roofMat);
            aHip.rotation.y = Math.PI / 4;
            aHip.scale.set((wallW + aEave * 2) / (aCone * 1.41), 1, (wallD + aEave * 2) / (aCone * 1.41));
            aHip.position.set(cxB, totalH + (aRoofH + 0.2) / 2 - 0.05, czB);
            aHip.castShadow = true;
            houseRoot.add(aHip);
          } else {
            const aSlab = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.3, 0.2, wallD + 0.3), plinthMat);
            aSlab.position.set(cxB, totalH + 0.1, czB);
            aSlab.castShadow = true;
            houseRoot.add(aSlab);
          }
        }

        // 屋顶范围：露台（顶层屋面下不盖顶）→ 屋面只盖封闭房间；
        // 露台所在 y 带内其余封闭小房间（如家政储藏）用小平屋面收顶。
        let roofW = wallW, roofD = wallD, roofCX = cxB, roofCZ = czB;
        let roofExtras = [];
        const lvList = parsed.levels || [];
        if (floors === lvList.length && lvList.length) {
          const topRooms = lvList[lvList.length - 1].rooms || [];
          const roomsW = topRooms.map(r => ({
            name: r.name || '', use: r.use || '',
            x0: r.x - cx / k, z0: r.y - cy / k,
            x1: r.x + (r.w || 0) - cx / k, z1: r.y + (r.d || 0) - cy / k,
          }));
          const open = roomsW.filter(r => /露台/.test(r.name) || (r.use === 'terrace' && !/阳台/.test(r.name)));
          if (open.length) {
            const bands = open.map(r => [Math.min(r.z0, r.z1), Math.max(r.z0, r.z1)]);
            const enclosed = roomsW.filter(r => !open.includes(r));
            const main = enclosed.filter(r => !bands.some(([a, b]) => Math.min(b, r.z1) - Math.max(a, r.z0) > 0.45 * (r.z1 - r.z0)));
            if (main.length) {
              roofW = Math.max(...main.map(r => r.x1)) - Math.min(...main.map(r => r.x0));
              roofD = Math.max(...main.map(r => r.z1)) - Math.min(...main.map(r => r.z0));
              roofCX = (Math.min(...main.map(r => r.x0)) + Math.max(...main.map(r => r.x1))) / 2;
              roofCZ = (Math.min(...main.map(r => r.z0)) + Math.max(...main.map(r => r.z1))) / 2;
              roofExtras = enclosed.filter(r => !main.includes(r));
            }
          }
        }

        // 屋顶（仅主楼），高度跟随爆炸总高
        if (idx === 0) {
          const parsedRidge = Number(parsed.ridge_m), parsedEave = Number(parsed.eave_m);
          const span = roofType==='hip' ? Math.min(roofW,roofD) : roofD;
          const roofH = Math.min(span/3,Math.max(span/5,parsedRidge>parsedEave ? parsedRidge-parsedEave : span/4));
          const eave = 0.65;
          // 爆炸图：屋顶与顶层再拉开一个爆炸间距
          const roofBase = totalH + (exploded ? explodeGap : 0);
          if (roofType === 'gable') {
            const shape2 = new THREE.Shape();
            const half = roofD / 2 + eave;
            shape2.moveTo(-half, 0);
            shape2.lineTo(0, roofH);
            shape2.lineTo(half, 0);
            shape2.lineTo(half, -0.18);
            shape2.lineTo(0, roofH - 0.18);
            shape2.lineTo(-half, -0.18);
            shape2.closePath();
            // 硬山顶：屋面两端与山墙平齐，不向山墙外挑（悬山才两端出挑）
            const roofLen = roofW;
            const roofGeo = new THREE.ExtrudeGeometry(shape2, { depth: roofLen, bevelEnabled: false });
            roofGeo.rotateY(Math.PI / 2);
            const roofMatUse = exploded ? roofMat.clone() : roofMat;
            if (exploded) {
              roofMatUse.transparent = true;
              roofMatUse.opacity = opExplode;
              roofMatUse.depthWrite = false;
            }
            const roofMesh = new THREE.Mesh(roofGeo, roofMatUse);
            roofMesh.position.set(roofCX - roofLen / 2, roofBase, roofCZ);
            roofMesh.castShadow = true;
            roofMesh.receiveShadow = true;
            houseRoot.add(roofMesh);
            const ridge = new THREE.Mesh(new THREE.BoxGeometry(roofLen + 0.08, NEO ? 0.10 : 0.16, NEO ? 0.16 : 0.22), plinthMat);
            ridge.position.set(roofCX, roofBase + roofH + 0.03, roofCZ);
            ridge.castShadow = true;
            houseRoot.add(ridge);
            if (NEO) {
              // 新中式：檐口深色薄封檐板（细收边，替代厚重檐口线脚）
              const halfD = roofD / 2 + eave;
              for (const s of [-1, 1]) {
                const fascia = new THREE.Mesh(new THREE.BoxGeometry(roofLen, 0.10, 0.08), frameMat);
                fascia.position.set(roofCX, roofBase - 0.02, roofCZ + s * halfD);
                fascia.castShadow = true;
                houseRoot.add(fascia);
              }
            }
            // 山墙（硬山：山墙略高出屋面形成女儿墙，屋檐收在山墙里面）
            const gableShape = new THREE.Shape();
            gableShape.moveTo(-(roofD / 2 + 0.04), 0);
            gableShape.lineTo(0, roofH + 0.18);
            gableShape.lineTo(roofD / 2 + 0.04, 0);
            gableShape.closePath();
            const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: roofW, bevelEnabled: false });
            gableGeo.rotateY(Math.PI / 2);
            const gableWall = new THREE.Mesh(gableGeo, wallMat);
            gableWall.position.set(roofCX - roofW / 2, roofBase, roofCZ);
            gableWall.castShadow = true;
            gableWall.receiveShadow = true;
            houseRoot.add(gableWall);
            if (fancyM) {
              // 檐口线脚（屋顶下沿一圈挑出）
              const eaveTrim = [
                [roofCX, roofCZ - roofD / 2 - 0.02, roofW + 0.1, 0],
                [roofCX, roofCZ + roofD / 2 + 0.02, roofW + 0.1, 0],
                [roofCX - roofW / 2 - 0.02, roofCZ, 0.1, 1],
                [roofCX + roofW / 2 + 0.02, roofCZ, 0.1, 1]
              ];
              eaveTrim.forEach(([ex, ez, elen, ori]) => {
                const trim = new THREE.Mesh(new THREE.BoxGeometry(ori === 0 ? elen : 0.14, 0.14, ori === 0 ? 0.14 : wallD + 0.1), plinthMat);
                trim.position.set(ex, roofBase - 0.07, ez);
                trim.castShadow = true;
                houseRoot.add(trim);
              });
            }
          } else if (roofType === 'hip') {
            const coneR = Math.max(roofW, roofD) * 0.78;
            const hip = new THREE.Mesh(new THREE.ConeGeometry(coneR, roofH + 0.3, 4), roofMat);
            hip.rotation.y = Math.PI / 4;
            hip.scale.set((roofW + eave * 2) / (coneR * 1.41), 1, (roofD + eave * 2) / (coneR * 1.41));
            hip.position.set(roofCX, roofBase + (roofH + 0.3) / 2 - 0.1, roofCZ);
            hip.castShadow = true;
            houseRoot.add(hip);
          } else {
            const slabTop = new THREE.Mesh(new THREE.BoxGeometry(roofW + 0.4, 0.22, roofD + 0.4), plinthMat);
            slabTop.position.set(roofCX, roofBase + 0.11, roofCZ);
            slabTop.castShadow = true;
            slabTop.receiveShadow = true;
            houseRoot.add(slabTop);
          }
          // 露台带内仍封闭的小房间（如家政储藏）：小平屋面收顶，露台上方保持无顶
          roofExtras.forEach(r => {
            const w2 = Math.max(0.2, r.x1 - r.x0), d2 = Math.max(0.2, r.z1 - r.z0);
            const slab = new THREE.Mesh(new THREE.BoxGeometry(w2 + 0.12, 0.18, d2 + 0.12), roofMat);
            slab.position.set((r.x0 + r.x1) / 2, roofBase + 0.09, (r.z0 + r.z1) / 2);
            slab.castShadow = true;
            slab.receiveShadow = true;
            houseRoot.add(slab);
          });
        }
        addContactShadowPad(houseRoot, cxB, czB, wallW + 0.6, wallD + 0.6, 0.38);
      });

      // 半透明模式的尺寸标注
      // Unregistered external plans have no verified planting zones or pedestrian routes.
      if (dimensionMode) {
        const mainB = parsed.buildings?.[0];
        if (mainB) {
          const dimFloors = (parsed.levels || []).map(l => l.d_m);
          addDimensions(mainB.w_m / 2, 0, mainB.w_m, mainB.d_m, mainTotalH, floorH, floors,
                        dimFloors.length ? dimFloors : [mainB.d_m]);
        }
        setDimensionNote('当前载入图纸未解析出逐层房间级详细尺寸，仅显示建筑总尺寸。');
        hideDimensionDetails();
      } else {
        setDimensionNote(DIMENSION_NOTE_DEFAULT);
        hideDimensionDetails();
      }

      maxSpan = Math.max(maxSpan, mainTotalH + 4);
      applyLightingAndPost(mainTotalH + 2.6, maxSpan);

      if (autoFrame) {
        controls.target.set(0, Math.min(mainTotalH * 0.45, 9), 0);
        camera.position.set(maxSpan * 1.1, Math.max(11, mainTotalH * 0.85 + 6), maxSpan * 1.2);
        controls.update();
      }
    }

    function setCanvasAsOverlayTexture(canvas) {
      if (parsedData?.measured) {
        document.getElementById('statusBar').textContent='使用各层坐标绘制平面图，整页扫描图没有配准信息。';
        return;
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      overlayTexture = tex;
      if (parsedData) buildFromParsed(false);
      else buildFarmhouseScene(false);
    }

    // 把项目风貌文字映射到三套 3D 风格
    function mapStyle(text) {
      if (!text) { activeStyleKey = 'xinzhongshi'; return; }
      if (/闽南|红砖厝|红砖|燕尾脊|燕尾|泉州|晋江|厦门|漳州|梧林|蔡氏/.test(text)) activeStyleKey = 'minnan';
      else if (/徽派|徽州|马头墙|西递|宏村|皖南|安徽/.test(text)) activeStyleKey = 'huizhou';
      else if (/苏式|苏派|苏州|园林|江南园林|吴门|新苏式/.test(text)) activeStyleKey = 'suzhou';
      else if (/欧式|欧陆|欧洲|法式|英式|古典欧|罗马柱/.test(text)) activeStyleKey = 'european';
      else if (/浙东|浙派|青砖/.test(text)) activeStyleKey = 'zhedong';
      else if (/新中式|新东方|中式|禅意|东方/.test(text)) activeStyleKey = 'xinzhongshi';
      else if (/真石漆|现代|简约|极简|工业/.test(text)) activeStyleKey = 'modern';
      else if (/新街|粉墙|黛瓦|江南|白墙/.test(text)) activeStyleKey = 'xinjie';
      else activeStyleKey = 'xinzhongshi';
    }

    function clampNum(v, lo, hi) {
      return Math.max(lo, Math.min(hi, v));
    }

    function extractParamsFromPdfText(fullText) {
      const floorMatch = fullText.match(/(\d+)\s*层/);
      if (floorMatch) {
        const f = Math.max(1, Math.min(10, parseInt(floorMatch[1], 10)));
        document.getElementById('bFloors').value = String(f);
      }

      const widthMatch = fullText.match(/(?:面宽|开间|总宽|建筑宽)[^\d]{0,6}(\d+(?:\.\d+)?)\s*m/i);
      if (widthMatch) {
        const w = Math.max(6, Math.min(26, parseFloat(widthMatch[1])));
        document.getElementById('bWidth').value = String(w);
      }

      const depthMatch = fullText.match(/(?:进深|总深|建筑深)[^\d]{0,6}(\d+(?:\.\d+)?)\s*m/i);
      if (depthMatch) {
        const d = Math.max(6, Math.min(22, parseFloat(depthMatch[1])));
        document.getElementById('bDepth').value = String(d);
      }

      const yardMatch = fullText.match(/(?:院落|前院|庭院|退距)[^\d]{0,6}(\d+(?:\.\d+)?)\s*m/i);
      if (yardMatch) {
        const y = Math.max(3, Math.min(18, parseFloat(yardMatch[1])));
        document.getElementById('yardDepth').value = String(y);
      }

      mapStyle(fullText);
      // A roof terrace does not imply that all enclosed rooms have a flat roof.
      if (/四坡|等坡多坡/.test(fullText)) document.getElementById('roofType').value = 'hip';
      else if (/双坡|坡屋顶|坡屋面/.test(fullText)) document.getElementById('roofType').value = 'gable';
      else if (/平屋顶|平屋面|平顶/.test(fullText)) document.getElementById('roofType').value = 'flat_terrace';
    }

    // 读取当前方案参数（sessionStorage 里方案页保存的 SCHEME_INPUT）
    function readProjectParams() {
      let raw = null;
      try { raw = sessionStorage.getItem('farmhouse-scheme-input'); } catch (_e) {}
      if (!raw) return null;
      let input = null;
      try { input = JSON.parse(raw); } catch (_e) { return null; }
      const project = input?.project;
      if (!project) return null;
      activeProjectMeta = project;
      if (!applyCourtyardWallFromProject(project)) applyDefaultCourtyardWall();

      const positive = v => Number.isFinite(Number(v)) && Number(v)>0;
      if (positive(project.floors)) {
        document.getElementById('bFloors').value = String(clampNum(Number(project.floors), 1, 10));
      }
      if (positive(project.footprint_width_m)) {
        document.getElementById('bWidth').value = String(clampNum(Number(project.footprint_width_m), 6, 26));
      }
      if (positive(project.footprint_depth_m)) {
        document.getElementById('bDepth').value = String(clampNum(Number(project.footprint_depth_m), 6, 22));
      }
      const landD = Number(project.land_depth_m);
      const fpD = Number(project.footprint_depth_m);
      if (positive(landD) && positive(fpD) && landD > fpD) {
        document.getElementById('yardDepth').value = String(clampNum((landD - fpD) / 2 + 2, 3, 18));
      }
      mapStyle(project.style || '');
      document.getElementById('styleSel').value=activeStyleKey;
      const flat=project.roof_form==='flat' || (project.roof_form!=='pitched' && activeStyleKey==='modern' && !positive(project.ridge_m));
      document.getElementById('roofType').value=flat?'flat_terrace':(/四坡/.test(project.style||'')?'hip':'gable');
      updateCourtyardWallNote();
      return project;
    }

    // 从 URL ?generated=<review_id> 取本版方案编号与图纸地址
    function generatedReviewId() {
      // 独立版不连接方案页 / 审图页，忽略旧版 ?generated= 参数。
      return null;
    }
    function generatedPdfUrl() {
      const reviewId = generatedReviewId();
      return reviewId ? (window.FARMHOUSE_API || '') + '/scheme-drawings/' + reviewId + '/drawings/concept-drawings.pdf' : null;
    }

    // 用后端方案元数据（层数/面宽/进深/风貌）填参数，做到「导入 PDF 直接生成」
    function applyMeta(meta) {
      if (!meta) return;
      if (Number.isFinite(Number(meta.floors))) {
        document.getElementById('bFloors').value = String(clampNum(Number(meta.floors), 1, 10));
      }
      if (Number.isFinite(Number(meta.width))) {
        document.getElementById('bWidth').value = String(clampNum(Number(meta.width), 6, 26));
      }
      if (Number.isFinite(Number(meta.depth))) {
        document.getElementById('bDepth').value = String(clampNum(Number(meta.depth), 6, 22));
      }
      const landD = Number(meta.land_depth_m);
      const depth = Number(meta.depth);
  if (Number.isFinite(landD) && Number.isFinite(depth) && landD > depth) {
    document.getElementById('yardDepth').value = String(clampNum((landD - depth) / 2 + 2, 3, 18));
  }
  mapStyle(meta.style || '');
  if (!applyCourtyardWallFromProject(activeProjectMeta)
      && (meta.courtyard_wall_form === 'wall' || meta.courtyard_wall_form === 'fence')
      && Number.isFinite(Number(meta.courtyard_wall_height_m))) {
    setCourtyardWallControls(meta.courtyard_wall_form, meta.courtyard_wall_height_m);
  }
  updateCourtyardWallNote();
}

    async function processPdf(arrayBuffer, fileName, file) {
      document.getElementById('infoFile').textContent = fileName || '方案图纸';
      document.getElementById('pdfBadge').textContent = '正在解析 PDF...';

      if (!window.pdfjsLib) {
        alert('pdf.js 未加载成功，请检查网络连接后刷新重试。');
        document.getElementById('pdfBadge').textContent = 'PDF 解析库加载失败';
        return;
      }

      file ||= new File([arrayBuffer], fileName+'.pdf', {type:'application/pdf'});
      selectedFile = file;
      document.getElementById('auditBtn').disabled=true;
      document.getElementById('fileLabel').textContent=fileName;
      parsedData = null;
      clearGroup(houseRoot);
      const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      document.getElementById('infoPages').textContent = `${pdf.numPages} 页`;

      const container = document.getElementById('pdfPagesContainer');
      container.innerHTML = '';

      let combinedText = '';
      let firstCanvas = null;

      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const viewport = page.getViewport({ scale: 1.25 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        await page.render({ canvasContext: ctx, viewport }).promise;

        const textContent = await page.getTextContent();
        combinedText += ' ' + textContent.items.map((it) => it.str).join(' ');

        if (!firstCanvas) firstCanvas = canvas;

        const card = document.createElement('div');
        card.className = 'pdf-page-card';
        card.appendChild(canvas);

        const caption = document.createElement('div');
        caption.className = 'pdf-page-caption';
        caption.innerHTML = `<span>第 ${p} 页</span>`;
        const btn = document.createElement('button');
        btn.className = 'mini-btn';
        btn.type = 'button';
        btn.textContent = '设为底图';
        btn.addEventListener('click', () => setCanvasAsOverlayTexture(canvas));
        caption.appendChild(btn);
        card.appendChild(caption);
        container.appendChild(card);
      }

      if (firstCanvas) {
        overlayTexture?.dispose();
        overlayTexture = new THREE.CanvasTexture(firstCanvas);
        overlayTexture.colorSpace = THREE.SRGBColorSpace;
      }

      document.getElementById('pdfBadge').textContent = '正在核对图集几何…';
      const form = new FormData();
      form.append('file',file);
      try {
        const res = await fetch((window.FARMHOUSE_API || '')+'/api/3d/parse',{method:'POST', body:form});
        const parsed = await res.json();
        if (selectedFile !== file) return;
        if (!res.ok || !parsed.buildings?.length) throw new Error(parsed.error || '未识别建筑轮廓');
        parsedData=parsed;
        document.getElementById('auditBtn').disabled=false;
        pdfCourtyardWall = parsed.courtyard_wall || null;
        updateCourtyardWallNote();
        applyParsedToControls(parsed);
        const measured = parsed.measured;
        const select=document.getElementById('modelLayer');
        document.getElementById('modelControls').hidden=!measured;
        select.replaceChildren(new Option('整院与建筑','all'),new Option('仅看庭院','-1'),
          ...parsed.levels.map((_,i)=>new Option((i+1)+' 层 · 室内俯视',String(i))));
        for (const id of ['bFloors','bFloorH','bWidth','bDepth','yardDepth','roofType','readProjectBtn']) {
          document.getElementById(id).disabled=!!measured;
        }
        buildFromParsed(true);
        document.getElementById('pdfBadge').textContent=measured?.exact ? (parsed.page_binding ? '图页匹配 · 尺寸随图锁定' : '旧版内嵌模型 · 图页待核') : '旧图或外部图 · 几何待复核';
        document.getElementById('statusBar').textContent=[fileName,parsed.floors+' 层',
          parsed.roof==='twin'?'双联坡顶':parsed.roof==='gable'?'双坡顶':parsed.roof==='hip'?'等坡多坡顶':'平顶',
          measured?.exact?'围墙按地界内收 · 庭院为方案建议':'红线、门墙与楼梯待核'].join(' · ');
      } catch (e) {
        if (selectedFile !== file) return;
        parsedData=null;
        document.getElementById('auditBtn').disabled=true;
        pdfCourtyardWall=null;
        courtyardRenderContext=null;
        updateCourtyardWallNote();
        clearGroup(houseRoot);
        document.getElementById('modelControls').hidden=true;
        document.getElementById('pdfBadge').textContent='未能按图重建';
        document.getElementById('statusBar').textContent=e.message;
        console.warn(e.message);
      }
    }

    function locateFromParams(args) {
      const frame=args.get('frame'),floor=Number(args.get('floor'));
      if (parsedData?.measured?.exact && /^(Door|Window)\d+$/.test(frame)
          && Number.isInteger(floor) && floor>=0 && floor<parsedData.levels.length) locateFrame(floor,frame);
    }

    function receiveReviewedFile(args) {
      const id=args.get('review');
      if(!/^[a-f0-9-]{36}$/.test(id)) return;
      clearGroup(houseRoot);
      const badge=document.getElementById('pdfBadge');
      badge.textContent='正在接收审图页的原图…';
      const channel=new BroadcastChannel('farmhouse-review-'+id);
      const timeout=setTimeout(()=>{
        channel.close();
        if (!selectedFile) badge.textContent='未收到原图，请返回审图页重新定位或手动导入';
      },25000);
      channel.onmessage=async event=>{
        if (!(event.data instanceof File)) return;
        clearTimeout(timeout);
        channel.close();
        if (selectedFile) return;
        try {
          const file=event.data;
          const bytes=await file.arrayBuffer();
          if (selectedFile) return;
          await processPdf(bytes,file.name,file);
          if (selectedFile===file) locateFromParams(args);
        } catch {
          badge.textContent='读取审图文件失败，请重新导入';
        }
      };
      channel.postMessage('ready');
    }

    async function loadGeneratedPdf() {
      const reviewId = generatedReviewId();
      const url = generatedPdfUrl();
      if (!reviewId || !url) {
        alert('没有可读取的本版方案。请先在「方案」页生成图纸，再点「查看 3D 效果图」进入；或直接手动导入 PDF。');
        return;
      }
      generatedPdfActive = false;
      pdfCourtyardWall = null;
      updateCourtyardWallNote();
      document.getElementById('pdfBadge').textContent = '正在读取本版方案…';
      // 先拿方案元数据填参数，再载入图纸 PDF 作底图，实现「导入即直接生成」
      try {
        const metaRes = await fetch((window.FARMHOUSE_API || '') + '/api/scheme/meta/' + reviewId);
        if (metaRes.ok) {
          const meta = await metaRes.json();
          if (meta && !meta.error) applyMeta(meta);
        }
      } catch (_e) {}
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const buf = await res.arrayBuffer();
        await processPdf(buf, '本版方案图纸');
        generatedPdfActive = !!parsedData;
        updateCourtyardWallNote();
        locateFromParams(new URLSearchParams(location.search));
      } catch (err) {
        generatedPdfActive = false;
        updateCourtyardWallNote();
        document.getElementById('pdfBadge').textContent = '读取本版方案图纸失败';
        alert('读取本版方案图纸失败：' + (err?.message || err));
      }
    }

    async function syncCourtyardScheme() {
      if (!canSyncCourtyardToScheme()) {
        setCourtyardSyncStatus('当前没有可写回的本版方案；请从方案页重新生成并进入 3D。', true);
        return;
      }
      const button = document.getElementById('syncCourtyardWall');
      const previousText = button?.textContent || '保存院墙参数并重新出图（同步 PDF / 审图）';
      const settings = courtyardWallSettings();
      if (!persistCourtyardWallSettings()) {
        setCourtyardSyncStatus('当前页面无法写入方案参数，请检查浏览器存储。', true);
        return;
      }
      const input = sessionSchemeInput();
      if (button) {
        button.disabled = true;
        button.textContent = '正在重新出图并同步 PDF / 审图…';
      }
      setCourtyardSyncStatus('');
      try {
        const response = await fetch((window.FARMHOUSE_API || '') + '/api/scheme/build', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            project: input.project,
            drawing: input.drawing,
            geometry: input.result.geometry,
            optimize: true,
            candidate_id: input.candidate_id
          })
        });
        const data = await response.json();
        if (!response.ok || !data.review_id) throw new Error(data.error || '重新出图失败。');
        const url = new URL(window.location.href);
        url.searchParams.set('generated', data.review_id);
        history.replaceState(null, '', url.toString());
        await loadGeneratedPdf();
        setCourtyardSyncStatus(`院墙参数已保存并重新出图（审图记录 ${data.review_id.slice(0, 8)}…）。`);
        const statusBar = document.getElementById('statusBar');
        if (statusBar) statusBar.textContent = `院墙参数已保存；PDF 与审图记录已按 ${wallFormLabel(settings.form)} ${settings.height.toFixed(2)} m 重新生成。`;
      } catch (error) {
        setCourtyardSyncStatus(error.message || '重新出图失败。', true);
      } finally {
        if (button) {
          button.disabled = false;
          button.textContent = previousText;
        }
        updateCourtyardWallNote();
      }
    }

    document.getElementById('pdfFileInput').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      window.planLinks?.bind(null);
      selectedFile = file;
      document.getElementById('auditBtn').disabled=true;
      parsedData=null;
      generatedPdfActive = false;
      pdfCourtyardWall = null;
      updateCourtyardWallNote();
      document.getElementById('modelControls').hidden=true;
      clearGroup(houseRoot);
      document.getElementById('fileLabel').textContent = '已选择：' + file.name;
      document.getElementById('pdfBadge').textContent = '已选好 PDF，点「生成 3D 效果图」';
    });

    document.getElementById('generateBtn').addEventListener('click', async () => {
      const file = selectedFile;
      if (!file) {
        alert('请先选择一份方案 PDF。');
        return;
      }
      const btn = document.getElementById('generateBtn');
      btn.disabled = true;
      btn.textContent = '正在解析图纸并生成…';
      try {
        generatedPdfActive = false;
        pdfCourtyardWall = null;
        const arrayBuffer = await file.arrayBuffer();
        await processPdf(arrayBuffer, file.name, file);
      } catch (err) {
        document.getElementById('pdfBadge').textContent='图纸读取失败';
        document.getElementById('statusBar').textContent=err.message;
      } finally {
        btn.disabled = false;
        btn.textContent = '生成 3D 效果图';
      }
    });

    document.getElementById('readProjectBtn').addEventListener('click', () => {
      const project = readProjectParams();
      if (project) {
        buildFarmhouseScene(true);
        document.getElementById('statusBar').textContent = `已读取当前方案：${project.style || '未填风貌'} · ${project.floors || '-'} 层`;
      } else {
        alert('没有可读取的当前方案参数。请先在「工作台」录入并到「方案」页生成，再回到本页。');
      }
    });

    ['bFloors', 'bFloorH', 'bWidth', 'bDepth', 'yardDepth', 'roofType', 'showOverlayChk', 'warmLightsChk'].forEach((id) => {
      document.getElementById(id).addEventListener('input', () => { if (parsedData) buildFromParsed(false); else buildFarmhouseScene(false); });
      document.getElementById(id).addEventListener('change', () => { if (parsedData) buildFromParsed(false); else buildFarmhouseScene(false); });
    });

    ['sunElev', 'sunAzim', 'exposureSlider', 'bloomSlider'].forEach((id) => {
      document.getElementById(id).addEventListener('input', () => applyLightingAndPost());
    });

    // 爆炸/半透明模式切换时自动重新构图，让整叠楼层（或剖切后的室内）进入画面
    ['showPlansChk','showPavingChk'].forEach(id=>document.getElementById(id).addEventListener('change',()=>{
      if (parsedData) buildFromParsed(false); else buildFarmhouseScene(false);
    }));
    ['modelLayer','showFurniture','explodedChk', 'explodeGap', 'dimensionChk', 'dimensionAllFloorsChk'].forEach((id) => {
      document.getElementById(id).addEventListener('change', () => { if (parsedData) buildFromParsed(true); else buildFarmhouseScene(true); });
    });
    document.getElementById('explodeOpacity').addEventListener('change', () => {
      if (parsedData) buildFromParsed(false); else buildFarmhouseScene(false);
    });

    // 建筑风格自选：下拉直接切换；描述框自动匹配（用户想要什么风格都能落到最近的预置风格）
    const rebuildScene = () => { if (parsedData) buildFromParsed(false); else buildFarmhouseScene(false); };
    const courtyardFormEl = document.getElementById('courtyardForm');
    const courtyardHeightEl = document.getElementById('courtyardHeight');
    if (courtyardHeightEl) {
      let courtyardRebuildPending = false;
      courtyardHeightEl.addEventListener('input', () => {
        updateCourtyardWallNote();
        if (!courtyardRebuildPending) {
          courtyardRebuildPending = true;
          requestAnimationFrame(() => {
            courtyardRebuildPending = false;
            rebuildScene();
          });
        }
      });
      courtyardHeightEl.addEventListener('change', () => {
        persistCourtyardWallSettings();
        updateCourtyardWallNote();
        rebuildScene();
      });
    }
    if (courtyardFormEl) {
      courtyardFormEl.addEventListener('change', () => {
        persistCourtyardWallSettings();
        updateCourtyardWallNote();
        rebuildScene();
      });
    }
    document.getElementById('applyLocalWallPreset')?.addEventListener('click', () => {
      if (courtyardFormEl) courtyardFormEl.value = 'fence';
      if (courtyardHeightEl) courtyardHeightEl.value = '0.9';
      persistCourtyardWallSettings();
      updateCourtyardWallNote();
      rebuildScene();
    });
    document.getElementById('syncCourtyardWall')?.addEventListener('click', syncCourtyardScheme);
    const styleSel = document.getElementById('styleSel');
    let styleRequest=0;
    async function previewStyle(key) {
      const file=selectedFile, previous=parsedData, ticket=++styleRequest;
      if (!previous?.can_preview || !file) {
        activeStyleKey=key;
        rebuildScene();
        return;
      }
      const badge=document.getElementById('pdfBadge');
      const status=document.getElementById('statusBar');
      const form=new FormData();
      form.append('file',file);
      form.append('preview_style',key);
      badge.textContent='正在按图纸重算风貌…';
      const current=()=>ticket===styleRequest && file===selectedFile && parsedData===previous;
      try {
        const response=await fetch((window.FARMHOUSE_API || '')+'/api/3d/parse',{method:'POST',body:form});
        const next=await response.json();
        if (!current()) return;
        if(!response.ok || !next.measured?.exact || next.style_key!==key)
          throw new Error(next.error || '未获得可核对的试看模型');
        parsedData=next;
        applyParsedToControls(next);
        updateCourtyardWallNote();
        rebuildScene();
        badge.textContent=next.style_preview?'风貌试看 · 原图未改':'图页匹配 · 尺寸随图锁定';
        status.textContent=(next.style_preview?'风貌试看 · ':'原图 · ')+styleSel.selectedOptions[0].textContent+' · '+next.preview_note;
      } catch (err) {
        if(ticket!==styleRequest || file!==selectedFile) return;
        parsedData=previous;
        applyParsedToControls(previous);
        updateCourtyardWallNote();
        rebuildScene();
        badge.textContent=previous.style_preview?'已保留上一次试看':'已保留原图风貌';
        status.textContent='切换未完成。'+err.message;
      }
    }
    document.getElementById('restoreStyle').addEventListener('click',()=>{
      if (parsedData?.original_style) {
        document.getElementById('styleHint').value='';
        previewStyle(parsedData.original_style);
      }
    });
    if (styleSel) {
      styleSel.value = activeStyleKey;
      styleSel.addEventListener('change', (e) => {
        const hint = document.getElementById('styleHint');
        if (hint) hint.value = '';
        previewStyle(e.target.value);
      });
    }
    const styleHint = document.getElementById('styleHint');
    if (styleHint) {
      styleHint.addEventListener('change', (e) => {
        const text = e.target.value.trim();
        if (!text) return;
        const before=activeStyleKey;
        mapStyle(text);
        const wanted=activeStyleKey;
        activeStyleKey=before;
        if (styleSel) styleSel.value = wanted;
        previewStyle(wanted);
      });
    }

    document.getElementById('fancyChk').addEventListener('change', (e) => {
      setFancyRender(e.target.checked);
      if (parsedData) buildFromParsed(false);
      else buildFarmhouseScene(false);
    });

    document.getElementById('exportPngBtn').addEventListener('click', () => {
      composer.render();
      const link = document.createElement('a');
      link.download = `农房3D庭院_高级光影_${document.getElementById('bFloors').value}层_${Date.now()}.png`;
      link.href = roomOverlay.snapshot(renderer.domElement);
      link.click();
    });

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      composer.setSize(window.innerWidth, window.innerHeight);
      bloomPass.resolution.set(window.innerWidth, window.innerHeight);
      if (ssaoPass) ssaoPass.setSize(window.innerWidth, window.innerHeight);
    });

    // 进入页面：先读当前方案参数，若带本版图纸则自动载入
    readProjectParams();
    buildFarmhouseScene(true);
    updateCourtyardWallNote();
    if (generatedReviewId()) { clearGroup(houseRoot); loadGeneratedPdf(); }
    else if (location.hash) receiveReviewedFile(new URLSearchParams(location.hash.slice(1)));

    // ==== 半透明尺寸模式 ====
    function makeTextSprite(text, color = '#e2e8f0') {
      const canvas = document.createElement('canvas');
      const probe = canvas.getContext('2d');
      probe.font = 'bold 44px system-ui, sans-serif';
      const tw = Math.ceil(probe.measureText(text).width) + 28;
      canvas.width = tw;
      canvas.height = 68;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'rgba(10, 14, 20, 0.78)';
      ctx.fillRect(0, 0, tw, 68);
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.fillStyle = color;
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 14, 36);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false }));
      sprite.scale.set(tw / 60, 68 / 60, 1);
      sprite.userData.disposeMap = true;
      return sprite;
    }
    function addDimLine(x1, z1, x2, z2, y, color = 0x7dd3fc) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(x1, y, z1), new THREE.Vector3(x2, y, z2)]);
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, depthTest: false }));
      houseRoot.add(line);
      const tickGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(x1, y - 0.25, z1), new THREE.Vector3(x1, y + 0.25, z1),
        new THREE.Vector3(x2, y - 0.25, z2), new THREE.Vector3(x2, y + 0.25, z2)]);
      const ticks = new THREE.LineSegments(tickGeo, new THREE.LineBasicMaterial({ color, depthTest: false }));
      houseRoot.add(ticks);
    }
    function addDimensions(bx, bz, bw, bd, totalH, floorH, floorsCount, dimFloors) {
      const y0 = 0.3;
      const sz = bz + bd / 2 + 1.6;
      addDimLine(bx - bw / 2, sz, bx + bw / 2, sz, y0);
      const wl = makeTextSprite(bw.toFixed(2) + ' m', '#93c5fd');
      wl.position.set(bx, y0 + 0.55, sz);
      houseRoot.add(wl);
      const sx = bx - bw / 2 - 1.6;
      addDimLine(sx, bz - bd / 2, sx, bz + bd / 2, y0);
      const dl = makeTextSprite(bd.toFixed(2) + ' m', '#93c5fd');
      dl.position.set(sx, y0 + 0.55, bz);
      houseRoot.add(dl);
      const ex = bx + bw / 2 + 1.6;
      const vertGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(ex, y0, bz - bd / 2), new THREE.Vector3(ex, totalH, bz - bd / 2)]);
      houseRoot.add(new THREE.Line(vertGeo, new THREE.LineBasicMaterial({ color: 0x7dd3fc, depthTest: false })));
      const hl = makeTextSprite(totalH.toFixed(2) + ' m · ' + floorsCount + '层', '#93c5fd');
      hl.position.set(ex, totalH / 2, bz - bd / 2);
      houseRoot.add(hl);
      const depths = new Set(dimFloors.map(d => Math.round(d * 100)));
      if (depths.size > 1) {
        for (let f = 0; f < dimFloors.length; f++) {
          const d = dimFloors[f];
          const z0 = f * floorH;
          const label = makeTextSprite('L' + (f + 1) + ' ' + d.toFixed(2) + 'm', '#a5b4fc');
          label.position.set(bx + bw / 2 + 0.9, z0 + floorH / 2, bz + bd / 2);
          houseRoot.add(label);
        }
      }
    }

    const DIMENSION_NOTE_DEFAULT = '显示门窗洞口、标高与楼梯尺寸。逐房长宽和面积请用上方开关。';
    function setDimensionNote(text) {
      const note = document.getElementById('dimensionNote');
      if (note) note.textContent = text;
    }
    function hideDimensionDetails() {
      const panel = document.getElementById('dimensionDetails');
      if (panel) panel.hidden = true;
    }
    function setDimensionDetails(parsed) {
      const panel = document.getElementById('dimensionDetails');
      const body = document.getElementById('dimensionDetailsBody');
      if (!panel || !body) return;
      body.replaceChildren();
      const levels = parsed?.levels || [];
      if (!levels.length) {
        hideDimensionDetails();
        return;
      }
      const append = (parent, tag, text, className) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        parent.append(node);
        return node;
      };
      for (let index = 0; index < levels.length; index++) {
        const level = levels[index];
        const elevation = Number.isFinite(Number(level.elevation)) ? Number(level.elevation)
          : index * Number(parsed.floor_height_m || 0);
        const height = Number.isFinite(Number(level.height)) ? Number(level.height)
          : Number(parsed.floor_height_m || 0);
        const floor = append(body, 'div', undefined, 'dim-floor');
        const head = append(floor, 'div', undefined, 'dim-floor-head');
        append(head, 'span', `${index + 1}层`);
        append(head, 'span', `${elevationText(elevation)} · 层高 ${dimensionNumber(height, 3)}m`);
        const addList = (title, rows) => {
          if (!rows.length) return;
          const group = append(floor, 'div', undefined, 'dim-group');
          append(group, 'div', title, 'dim-group-title');
          const list = append(group, 'ul', undefined, 'dim-list');
          for (const row of rows) append(list, 'li', row);
        };
        const rooms = (parsed.room_schedule?.[index] || []).map(room =>
          room.id+' '+room.name+' '+(room.kind==='pending'?'待复核':
          (room.kind==='chord'?'局部截线 ':'')+room.width_mm+' × '+room.depth_mm+' mm · '+room.area_m2+' m²'));
        addList('房间净尺寸', rooms.length?rooms:['缺少可核对的房间数据']);
        const doorRows = new Map(), windowRows = new Map();
        for (const door of level.doors || []) {
          const w = Number(door.w), head = Number(door.head) || 2.1, sill = Number(door.sill) || 0;
          if (!Number.isFinite(w) || w <= 0) continue;
          const type = door.operation === 'sliding' && door.glazed ? '玻门'
            : door.operation === 'sliding' ? '移门' : '门';
          const label = `${type} ${dimensionNumber(w)}×${dimensionNumber(head - sill)}m`;
          doorRows.set(label, (doorRows.get(label) || 0) + 1);
        }
        for (const window_ of level.windows || []) {
          const w = Number(window_.w), head = Number(window_.head) || 2.1, sill = Number(window_.sill) || 0;
          if (!Number.isFinite(w) || w <= 0) continue;
          const label = `窗 ${dimensionNumber(w)}×${dimensionNumber(head - sill)}m`
            + (sill > .001 ? ` · 窗台 ${dimensionNumber(sill)}m` : '');
          windowRows.set(label, (windowRows.get(label) || 0) + 1);
        }
        const rows = map => [...map].map(([label, count]) => `${label}${count > 1 ? ` × ${count}` : ''}`);
        addList('门窗洞口', [...rows(doorRows), ...rows(windowRows)]);
        const stair = level.stairs;
        if (stair) {
          const risers = Number(stair.risers || stair.steps || 0);
          const flightWidth = Number(stair.net_flight_width_m || stair.width_m || 0);
          const tread = Number(stair.tread || 0);
          const rise = Number(stair.rise || 0);
          const flightCount = (stair.flights || []).length;
          const parts = [];
          if (flightCount) parts.push(`${flightCount}跑`);
          if (risers) parts.push(`${risers}级`);
          if (flightWidth) parts.push(`梯宽${dimensionNumber(flightWidth)}m`);
          if (tread) parts.push(`踏${dimensionNumber(tread)}m`);
          if (rise) parts.push(`级高${dimensionNumber(rise, 3)}m`);
          if (parts.length) addList('楼梯关键尺寸', [parts.join(' · ')]);
        }
      }
      const roof = [];
      if (Number.isFinite(Number(parsed.eave_m))) roof.push(`檐口 ${dimensionNumber(parsed.eave_m, 3)}m`);
      if (Number.isFinite(Number(parsed.ridge_m))) roof.push(`屋脊 ${dimensionNumber(parsed.ridge_m, 3)}m`);
      append(body, 'div', roof.length ? roof.join(' · ') : '', 'dim-foot');
      append(body, 'div', '尺寸来自当前图集嵌入模型，与图纸同源；施工以批准图纸为准。', 'dim-foot');
      const wasHidden = panel.hidden;
      panel.hidden = false;
      if (wasHidden) panel.open = true;
    }
    function dimensionNumber(value, digits = 2) {
      const number = Number(value);
      return Number.isFinite(number) ? number.toFixed(digits) : '—';
    }
    function elevationText(value) {
      const number = Number(value);
      if (!Number.isFinite(number) || Math.abs(number) < .0005) return '±0.000';
      return number.toFixed(3);
    }
    function makeDetailSprite(lines, color, options = {}) {
      const rows = (Array.isArray(lines) ? lines : [lines]).map(String);
      const fontPx = options.fontPx || 24;
      const padX = options.padX || 9;
      const padY = options.padY || 6;
      const lineHeight = Math.ceil(fontPx * 1.28);
      const font = `600 ${fontPx}px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif`;
      const canvas = document.createElement('canvas');
      const measure = canvas.getContext('2d');
      measure.font = font;
      const textWidth = Math.max(1, ...rows.map(row => measure.measureText(row).width));
      canvas.width = Math.ceil(textWidth + padX * 2 + (options.accent ? 4 : 0));
      canvas.height = lineHeight * rows.length + padY * 2;
      const g = canvas.getContext('2d');
      g.fillStyle = options.bg || 'rgba(8, 14, 24, .84)';
      g.fillRect(0, 0, canvas.width, canvas.height);
      if (options.accent) {
        g.fillStyle = options.accent;
        g.fillRect(0, 0, 3, canvas.height);
      }
      g.font = font;
      g.textBaseline = 'middle';
      g.fillStyle = color || '#e2e8f0';
      rows.forEach((row, index) => g.fillText(row, padX + (options.accent ? 4 : 0),
                                              padY + lineHeight * (index + .5)));
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearFilter;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: texture, transparent: true, depthTest: options.depthTest !== false,
        depthWrite: false
      }));
      const divisor = options.divisor || 95;
      sprite.scale.set(canvas.width / divisor, canvas.height / divisor, 1);
      sprite.userData.disposeMap = true;
      return sprite;
    }
    function addPdfDetailedDimensions(parsed, m, parent, view) {
      const levels = parsed.levels || [];
      setDimensionDetails(parsed);
      const origin = m.origin;
      if (!Array.isArray(origin) || !levels.length) {
        setDimensionNote('当前图纸未解析出逐层详细尺寸，仅显示总尺寸。');
        hideDimensionDetails();
        return;
      }
      const [ox, oy] = origin;
      const { section, floor, gap = 0, centre, size, allFloors = false } = view;
      const group = new THREE.Group();
      group.name = 'PDFDetailedDimensions';
      parent.add(group);
      const add = (lines, color, x, y, z, options = {}) => {
        if (![x, y, z].every(Number.isFinite)) return null;
        const sprite = makeDetailSprite(lines, color, options);
        sprite.position.set(x, y, z);
        group.add(sprite);
        return sprite;
      };
      let floorsShown = 0, openingsShown = 0, stairsShown = 0;
      for (let index = 0; index < levels.length; index++) {
        if (section) {
          if (floor < 0 || index !== floor) continue;
        } else if (!allFloors) {
          continue;
        }
        const level = levels[index];
        const elevation = Number.isFinite(Number(level.elevation)) ? Number(level.elevation)
          : index * Number(parsed.floor_height_m || 0);
        const height = Number.isFinite(Number(level.height)) ? Number(level.height)
          : Number(parsed.floor_height_m || 0);
        const shift = Math.max(0, index) * gap;
        const baseY = elevation + shift;
        floorsShown += 1;
        if (centre && size) {
          add([`${index + 1}层 ${elevationText(elevation)}`, `层高 ${dimensionNumber(height, 3)}m`],
              '#fecaca', centre.x - size.x / 2 - 2.35, baseY + .28, centre.z + size.z / 2 - .35,
              {accent: '#f87171', fontPx: 21, divisor: 115});
        }
        for (const door of level.doors || []) {
          if (!Number.isFinite(Number(door.mx)) || !Number.isFinite(Number(door.my))) continue;
          const sill = Number(door.sill) || 0;
          const head = Number(door.head) || 2.1;
          const type = door.operation === 'sliding' && door.glazed ? '玻门' : door.operation === 'sliding' ? '移门' : '门';
          add(`${type} ${dimensionNumber(door.w)}×${dimensionNumber(head - sill)}m`,
              '#fde68a', Number(door.mx) - ox, baseY + Math.max(sill, 0) + (head - sill) * .55,
              oy - Number(door.my),
              {accent: '#f59e0b', fontPx: 18, padX: 7, padY: 4, divisor: 128});
          openingsShown += 1;
        }
        for (const window_ of level.windows || []) {
          if (!Number.isFinite(Number(window_.mx)) || !Number.isFinite(Number(window_.my))) continue;
          const sill = Number(window_.sill) || 0;
          const head = Number(window_.head) || 2.1;
          add(`窗 ${dimensionNumber(window_.w)}×${dimensionNumber(head - sill)}m`,
              '#93c5fd', Number(window_.mx) - ox, baseY + sill + (head - sill) * .55,
              oy - Number(window_.my),
              {accent: '#38bdf8', fontPx: 18, padX: 7, padY: 4, divisor: 128});
          openingsShown += 1;
        }
        const stair = level.stairs;
        if (stair && Number.isFinite(Number(stair.mx)) && Number.isFinite(Number(stair.my))) {
          const risers = Number(stair.risers || stair.steps || 0);
          const flightWidth = Number(stair.net_flight_width_m || stair.width_m || 0);
          const tread = Number(stair.tread || 0);
          const rise = Number(stair.rise || 0);
          const lines = [`楼梯 ${risers}级 · 梯宽${dimensionNumber(flightWidth)}m`];
          if (tread || rise) lines.push(`踏${dimensionNumber(tread)}m · 级高${dimensionNumber(rise, 3)}m`);
          add(lines, '#f0abfc', Number(stair.mx) - ox, baseY + 1.65, oy - Number(stair.my),
              {accent: '#d946ef', fontPx: 21, divisor: 115});
          stairsShown += 1;
        }
      }
      if (floorsShown || openingsShown || stairsShown) {
        setDimensionNote(`已叠加当前图集详细尺寸：${floorsShown} 层 · ${openingsShown} 个门窗洞口`
          + `${stairsShown ? ` · ${stairsShown} 处楼梯` : ''}（尺寸来自图纸嵌入模型；左侧清单含全部楼层）`);
      } else if (!section && !allFloors) {
        setDimensionNote(`当前图集含 ${levels.length} 层详细尺寸清单；整院空间标注未开启。`
          + '选择单层或勾选“整院时叠加全部楼层标注”可在 3D 中查看。');
      } else if (section && floor < 0) {
        setDimensionNote('庭院视图只显示总尺寸；选择楼层可查看该层详细标注，左侧清单仍含全部楼层。');
      } else {
        setDimensionNote('当前载入图纸未解析出逐层房间级详细尺寸，仅显示总尺寸。');
      }
    }

    // ==== AI 渲染（Blender Cycles 无头渲染照片级效果图）====
    function collectScene() {
      const p = parsedData;
      if (!p) return null;
      if (p.measured) return {
        model:{measured:document.getElementById('showFurniture').checked ? p.measured :
          {...p.measured,meshes:p.measured.meshes.filter(g=>g.name!=='Furniture')},style:activeStyleKey},
        style:activeStyleKey,courtyard:collectCourtyardRenderOverride(),
        cam:{azim:36,elev:29,dist:Math.max(20,p.measured.site_span*1.82,2.2*(p.measured.ridge||p.measured.eave))}
      };
      const k = p.k_pt_per_m || 28.35;
      let cx = 0, cy = 0;
      if (p.site && p.site.outline_pt && p.site.outline_pt.length) {
        const xs = p.site.outline_pt.map(q => q[0]), ys = p.site.outline_pt.map(q => q[1]);
        cx = (Math.min(...xs) + Math.max(...xs)) / 2;
        cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      } else if (p.buildings && p.buildings.length) {
        cx = (p.buildings[0].bbox_pt[0] + p.buildings[0].bbox_pt[2]) / 2;
        cy = (p.buildings[0].bbox_pt[1] + p.buildings[0].bbox_pt[3]) / 2;
      }
      const X = (v) => Math.round(((v - cx) / k) * 1000) / 1000;
      const Z = (v) => Math.round(((v - cy) / k) * 1000) / 1000;
      const cxm = cx / k, cym = cy / k;
      const MX = (v) => Math.round((v - cxm) * 1000) / 1000;
      const MZ = (v) => Math.round((v - cym) * 1000) / 1000;
      const r2 = (v) => Math.round(v * 1000) / 1000;
      // 真实模型（世界坐标 · 米）：墙中心线、门窗（位置/宽/台高/顶高）、楼梯、红线院落
      const model = {
        floor_h: Number(document.getElementById('bFloorH').value) || 3.0,
        roof: document.getElementById('roofType').value,
        style: activeStyleKey,
        eave_m: Number(p.eave_m) || null,
        ridge_m: Number(p.ridge_m) || null,
        levels: (p.levels || []).map((lv) => ({
          walls: (lv.wall_segments || []).map(w => [MX(w[0]), MZ(w[1]), MX(w[2]), MZ(w[3])]),
          outline: (lv.footprint_pt || []).map(pt => [X(pt[0]), Z(pt[1])]),
          doors: (lv.doors || []).filter(d => d.mx != null && d.my != null)
            .map(d => ({ x: MX(d.mx), y: MZ(d.my), w: r2(d.w || 0.9), head: r2(d.head || 2.1), face: d.face || null,
                         operation: d.operation || 'swing', glazed: !!d.glazed })),
          windows: (lv.windows || []).filter(d => d.mx != null && d.my != null)
            .map(d => ({ x: MX(d.mx), y: MZ(d.my), w: r2(d.w || 1.5),
                         sill: r2(d.sill || 0.9), head: r2(d.head || 2.1), face: d.face || null })),
          stairs: lv.stairs && lv.stairs.flights
            ? { axis: lv.stairs.axis || (lv.stairs.orient === 'v' ? 'y' : 'x'),
                flights: lv.stairs.flights.map(f => [MX(f[0]), MZ(f[1]), MX(f[2]), MZ(f[3])]),
                turn: (lv.stairs.turn || [0, 0, 0, 0]).map((v, i) => (i % 2 === 0 ? MX(v) : MZ(v))),
                steps: lv.stairs.steps || 10 }
            : null,
        })),
        site: (p.site?.outline_pt || []).map(pt => [X(pt[0]), Z(pt[1])]),
        fence:p.fence || [],
        footprint: (p.levels?.[0]?.footprint_pt || []).map(pt => [X(pt[0]), Z(pt[1])]),
        roof_plan: (() => {
          const lv = (p.levels || [])[(p.levels || []).length - 1];
          const rooms = (lv && lv.rooms) || [];
          const roomsW = rooms.map(r => ({ name: r.name || '', use: r.use || '',
            x0: MX(r.x), z0: MZ(r.y), x1: MX(r.x + (r.w || 0)), z1: MZ(r.y + (r.d || 0)) }));
          const open = roomsW.filter(r => /露台/.test(r.name) || (r.use === 'terrace' && !/阳台/.test(r.name)));
          if (!open.length) return null;
          const bands = open.map(r => [Math.min(r.z0, r.z1), Math.max(r.z0, r.z1)]);
          const enclosed = roomsW.filter(r => !open.includes(r));
          const main = enclosed.filter(r => !bands.some(([a, b]) => Math.min(b, r.z1) - Math.max(a, r.z0) > 0.45 * (r.z1 - r.z0)));
          if (!main.length) return null;
          return {
            main: [Math.min(...main.map(r => r.x0)), Math.min(...main.map(r => r.z0)),
                   Math.max(...main.map(r => r.x1)), Math.max(...main.map(r => r.z1))],
            extras: enclosed.filter(r => !main.includes(r)).map(r => [r.x0, r.z0, r.x1, r.z1]),
          };
        })(),
        annexes: (p.buildings || []).slice(1).map(b => ({
          outline: (b.outline_pt || []).map(pt => [X(pt[0]), Z(pt[1])]),
          floors: Math.max(1, Number(b.floors) || 1),
        })).filter(a => a.outline.length >= 3),
      };
      return {
        floors: Number(document.getElementById('bFloors').value) || p.floors || 2,
        floor_h: Number(document.getElementById('bFloorH').value) || 3.0,
        w: p.buildings?.[0]?.w_m || 10,
        d: p.buildings?.[0]?.d_m || 10,
        eave_m: Number(p.eave_m) || null,
        ridge_m: Number(p.ridge_m) || null,
        roof: document.getElementById('roofType').value,
        style: activeStyleKey,
        yard_w: p.site?.w_m || 20,
        yard_d: p.site?.d_m || 28,
        levels: (p.levels || []).map(l => ({ d: l.d_m })),
        cam: {
          azim: 40,
          elev: 12,
          dist: Math.max(28, Math.round((p.site?.d_m || 28) * 1.6))
        },
        courtyard: collectCourtyardRenderOverride(),
        model,
      };
    }

    // Check actual, non-indexed triangles in floor-local model space. An intact
    // frame can otherwise conceal a filled opening or a slab over the stairwell.
    function cutsSolid(obj, region) {
      const pos=obj.geometry.getAttribute('position');
      const tri=new THREE.Triangle();
      const gap=obj.userData.displayGap;
      const read=(v,i)=>{
        v.fromBufferAttribute(pos,i).applyMatrix4(obj.matrix);
        v.y-=gap;
      };
      for(let i=0;i<pos.count;i+=3) {
        read(tri.a,i); read(tri.b,i+1); read(tri.c,i+2);
        if(region.intersectsTriangle(tri)) return true;
      }
      return false;
    }

    function collectMeshModel() {
      if (!parsedData?.measured?.exact) return null;
      const [ox, oy] = parsedData.measured.origin;
      const levels = [], solids = [];
      let roof;
      houseRoot.traverse(obj => {
        const i = obj.userData.auditFloor;
        if (!Number.isInteger(i) || i < 0 || !obj.geometry) return;
        const name = obj.name;
        if (!/^(Slab|Wall|Step|Roof|RoofSlab|(?:Door|Window)\d+)$/.test(name)) return;
        // Measure local geometry, removing only the presentation gap between floors.
        obj.geometry.computeBoundingBox();
        obj.updateMatrix();
        const b = obj.geometry.boundingBox.clone().applyMatrix4(obj.matrix);
        const gap = obj.userData.displayGap;
        const bounds = [b.min.x+ox,oy-b.max.z,b.min.y-gap,b.max.x+ox,oy-b.min.z,b.max.y-gap]
          .map(v => Number(v.toFixed(5)));
        if (name==='Roof' || name==='RoofSlab') { roof={name,bounds}; return; }
        const lv = levels[i] ||= {frames:[]};
        if (name==='Slab' || name==='Wall') {
          lv[name.toLowerCase()] = bounds;
          (solids[i] ||= {})[name]=obj;
        }
        else if (name==='Step') lv.steps = true;
        else lv.frames.push({frame:name,bounds});
      });
      const region=([x,y,u,v],lo,hi)=>new THREE.Box3(
        new THREE.Vector3(x-ox,lo,oy-v),new THREE.Vector3(u-ox,hi,oy-y));
      for (const [i,source] of solids.entries()) {
        const plan=parsedData.levels[i];
        if (!plan || !source) continue;
        const {Wall,Slab}=source;
        const lv=levels[i], z=plan.elevation;
        if (Wall) {
          lv.blocked=[];
          for (const op of [...plan.doors,...plan.windows]) {
            const [x,y,u,v]=op.at;
            // Clear the jambs, sill and lintel by 2 mm. Include both wall faces.
            const a=(u-x > v-y) ? .002 : -.002, b=-a;
            const opening=region([x+a,y+b,u-a,v-b],z+op.sill+.002,z+op.head-.002);
            if (cutsSolid(Wall,opening)) lv.blocked.push(op.frame);
          }
        }
        if (Slab && plan.stairs?.has_down && plan.stairs.void) {
          const [x,y,u,v]=plan.stairs.void;
          lv.voidBlocked=cutsSolid(Slab,region([x+.002,y+.002,u-.002,v-.002],lv.slab[2]-.002,z+.002));
        }
      }
      return {source:'webgl-local-v1', style_key:activeStyleKey, levels:Array.from(levels,x=>x||{frames:[]}),
        courtyard:courtyardWallSettings(),roof};
    }


    function locateFrame(level, name) {
      clearAuditBox();
      const layer = document.getElementById('modelLayer');
      layer.value = String(level);
      layer.dispatchEvent(new Event('change'));
      let target;
      houseRoot.traverse(o => {
        if (o.userData.auditFloor===level && o.name===name) target=o;
      });
      if (!target) return;
      auditBox = new THREE.BoxHelper(target,0xff6927);
      auditBox.material.depthTest=false;
      auditBox.material.transparent=true;
      auditBox.renderOrder=200;
      scene.add(auditBox);
      document.getElementById('auditOverlay').hidden=true;
      document.getElementById('statusBar').textContent=(level+1)+' 层 · 橙色框标出所选构件，切换楼层清除';
    }
    function clearAuditBox(){
      if(!auditBox) return;
      document.getElementById('statusBar').textContent='左键旋转 · 右键平移 · 滚轮缩放';
      scene.remove(auditBox);
      auditBox.geometry.dispose();
      auditBox.material.dispose();
      auditBox=null;
    }
    async function submitRenderOnce(scene) {
      const res = await fetch((window.FARMHOUSE_API || '') + '/api/3d/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(scene)
      });
      const start = await res.json();
      if (!start.job_id) throw new Error(start.error || '提交失败');
      for (;;) {
        await new Promise(r => setTimeout(r, 2000));
        const st = await (await fetch((window.FARMHOUSE_API || '') + '/api/3d/render/status/' + start.job_id)).json();
        if (st.status === 'done') return st;
        if (st.status === 'failed') throw new Error(st.error || '渲染失败');
      }
    }

    function applyRenderPreset(scene) {
      const sel = document.getElementById('renderAngle');
      if (sel && sel.value) {
        const [azim, elev, dist] = sel.value.split(',').map(Number);
        scene.cam = { azim: Number.isFinite(azim) ? azim : 40, elev: elev || 12, dist: dist || scene.cam.dist };
      }
      return scene;
    }

    async function aiRender() {
      const base = collectScene();
      if (!base) {
        alert('请先导入方案 PDF 并生成 3D 场景。');
        return;
      }      const btn = document.getElementById('aiRenderBtn');
      const overlay = document.getElementById('renderOverlay');
      const status = document.getElementById('renderStatus');
      btn.disabled = true;
      btn.textContent = 'AI 渲染中（约 1 分钟）…';
      overlay.hidden = false;
      document.getElementById('renderImg').removeAttribute('src');
      document.getElementById('renderGrid').style.display = 'none';
      status.textContent = 'Blender Cycles 渲染中，请稍候（约 1 分钟）…';
      let glbAnchor = document.getElementById('renderGlbLink');
      if (!glbAnchor) {
        glbAnchor = document.createElement('a');
        glbAnchor.id = 'renderGlbLink';
        glbAnchor.style.cssText = 'margin-left:12px;color:#7dd3fc;';
        status.after(glbAnchor);
      }
      glbAnchor.removeAttribute('href');
      glbAnchor.textContent = '';
      try {
        const st = await submitRenderOnce(applyRenderPreset({ ...base }));
        const img = document.getElementById('renderImg');
        img.src = (window.FARMHOUSE_API || '') + st.url;
        document.getElementById('renderDownload').href = (window.FARMHOUSE_API || '') + st.url;
        status.textContent = st.glb_url ? '渲染完成，可下载高清图与 GLB 模型。' : '渲染完成，可下载高清图。';
        if (st.glb_url) {
          glbAnchor.href = (window.FARMHOUSE_API || '') + st.glb_url;
          glbAnchor.textContent = '下载 GLB 模型';
        }
      } catch (e) {
        status.textContent = '渲染失败：' + (e?.message || e);
      }
      btn.disabled = false;
      btn.textContent = 'AI 渲染效果图（Blender Cycles）';
    }

    const RENDER_PRESETS = [
      { label: '东南主视角', azim: 40, elev: 12, dist: 0 },
      { label: '鸟瞰', azim: 40, elev: 38, dist: 0 },
      { label: '正南立面', azim: 0, elev: 6, dist: 0 },
      { label: '西侧人视', azim: -90, elev: 10, dist: 0 }
    ];

    async function multiRender() {
      const base = collectScene();
      if (!base) {
        alert('请先导入方案 PDF 并生成 3D 场景。');
        return;
      }
      const btn = document.getElementById('multiRenderBtn');
      const overlay = document.getElementById('renderOverlay');
      const status = document.getElementById('renderStatus');
      const grid = document.getElementById('renderGrid');
      btn.disabled = true;
      overlay.hidden = false;
      document.getElementById('renderImg').removeAttribute('src');
      document.getElementById('renderDownload').removeAttribute('href');
      grid.style.display = 'grid';
      grid.innerHTML = '';
      status.textContent = '一键多角度渲染：排队中…';
      try {
        for (let i = 0; i < RENDER_PRESETS.length; i++) {
          const p = RENDER_PRESETS[i];
          const scene = { ...base, cam: { azim: p.azim, elev: p.elev, dist: p.dist || base.cam.dist } };
          status.textContent = `渲染 ${i + 1}/${RENDER_PRESETS.length}（${p.label}）…`;
          const st = await submitRenderOnce(scene);
          const cell = document.createElement('div');
          cell.style.cssText = 'text-align:center;background:#101823;border-radius:8px;padding:6px;';
          const img = document.createElement('img');
          img.src = (window.FARMHOUSE_API || '') + st.url;
          img.style.cssText = 'width:100%;border-radius:6px;display:block;';
          cell.appendChild(img);
          const cap = document.createElement('div');
          cap.style.cssText = 'margin-top:4px;font-size:11px;color:#93c5fd;';
          const dl = document.createElement('a');
          dl.href = (window.FARMHOUSE_API || '') + st.url;
          dl.download = `农房AI渲染_${p.label}.png`;
          dl.textContent = `下载 ${p.label}`;
          cap.appendChild(dl);
          if (st.glb_url) {
            const gl = document.createElement('a');
            gl.href = (window.FARMHOUSE_API || '') + st.glb_url;
            gl.textContent = ' · GLB';
            gl.style.cssText = 'margin-left:6px;';
            cap.appendChild(gl);
          }
          cell.appendChild(cap);
          grid.appendChild(cell);
        }
        status.textContent = '多角度渲染完成。';
      } catch (e) {
        status.textContent = '渲染失败：' + (e?.message || e);
      }
      btn.disabled = false;
    }

    document.getElementById('aiRenderBtn').addEventListener('click', aiRender);
    const multiBtn = document.getElementById('multiRenderBtn');
    if (multiBtn) multiBtn.addEventListener('click', multiRender);
    document.getElementById('renderClose').addEventListener('click', () => {
      document.getElementById('renderOverlay').hidden = true;
    });

    // ==== 图纸对照审核 ====
    async function runAudit() {
      const file = selectedFile;
      if (!file || !parsedData) {
        alert('请先选择方案 PDF 并完成 3D 生成。');
        return;
      }
      const el=id=>document.getElementById(id);
      const overlay=el('auditOverlay'), status=el('auditStatus'), table=el('auditTable');
      overlay.hidden=false;
      el('auditClose').focus();
      el('auditSummary').textContent='正在读取模型实际尺寸…';
      table.replaceChildren();
      status.textContent='';
      el('auditBtn').disabled=true;
      el('auditDiffOnly').checked=false;
      try {
        const form = new FormData();
        form.append('file',file);
        const mesh=collectMeshModel();
        if (mesh) form.append('model3d',JSON.stringify(mesh));
        const res=await fetch((window.FARMHOUSE_API||'')+'/api/3d/audit',{method:'POST',body:form});
        const data=await res.json();
        if(file!==selectedFile){overlay.hidden=true;return;}
        if (!res.ok || !data.checks) throw Error(data.error||'未返回审核记录');
        el('auditSummary').textContent=data.summary;
        const draw=()=>{
          table.replaceChildren();
          const tbl=document.createElement('table');
          const head=tbl.createTHead().insertRow();
          for (const h of ['核对项目','图纸值','模型值','最大差值','结论与定位']) {
            const th=document.createElement('th'); th.textContent=h; head.append(th);
          }
          const body=tbl.createTBody();
          for (const c of data.checks) {
            if (el('auditDiffOnly').checked && c.ok===true) continue;
            const tr=body.insertRow();
            tr.dataset.state=c.ok===null?'pending':c.ok?'match':'different';
            for(const v of [c.item,c.drawing,c.ref,c.diff_m==null?'—':Number((c.diff_m*1000).toFixed(2))+' mm'])
              tr.insertCell().textContent=v==null||v===''?'—':String(v);
            const cell=tr.insertCell();
            cell.textContent=[c.ok===null?'待核':c.ok?'一致':'差异',c.note].filter(Boolean).join(' · ');
            if(c.frame && mesh?.levels[c.level]?.frames.some(o=>o.frame===c.frame)){
              const button=document.createElement('button');
              button.type='button';button.textContent='定位';
              button.onclick=()=>locateFrame(c.level,c.frame);
              cell.append(button);
            }
          }
          if(body.rows.length) table.append(tbl);
          else table.textContent='当前筛选范围内没有待核项或差异。';
        };
        el('auditDiffOnly').onchange=draw;
        draw();
        status.textContent=data.scope+' 门窗值依次为中心坐标、宽度、底标高与顶标高，单位 m。';
      } catch(e){
        el('auditSummary').textContent='审核未完成';
        status.textContent=e.message;
      } finally {el('auditBtn').disabled=!parsedData;}
    }
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!document.getElementById('auditOverlay').hidden) document.getElementById('auditClose').click();
    });
    document.getElementById('auditBtn').addEventListener('click', runAudit);
    document.getElementById('auditClose').addEventListener('click', () => {
      document.getElementById('auditOverlay').hidden = true;
    });

    // 两侧面板收起/展开（右上角 +/−）
    const panelToggle = document.getElementById('panelToggle');
    if (panelToggle) {
      panelToggle.addEventListener('click', () => {
        const hidden = document.body.classList.toggle('panels-hidden');
        panelToggle.textContent = hidden ? '+' : '−';
        panelToggle.title = hidden ? '展开两侧面板' : '收起两侧面板';
      });
    }

    // 调试钩子（供浏览器协议验收）
    window.__3ddebug = {
      get roomLabels() { return roomOverlay.boxes; },
      get scene() { return scene; },
      get houseRoot() { return houseRoot; },
      get composer() { return composer; },
      get parsedData() { return parsedData; },
      get camera() { return camera; },
      get controls() { return controls; },
    };

    (function animate() {
      requestAnimationFrame(animate);
      controls.update();
      composer.render();
      roomOverlay.draw();
    })();
