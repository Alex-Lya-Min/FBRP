"use strict";
// Banner Generator 2.3 Studio — local layout engine. Optional AI framing: one small request per master with the user's own key,
// the answer is the scene geometry only; every format is still computed locally.
// Author: Алексей Лямин (Alex Lyamin) · https://alexlyamin.framer.website/ru-home

// backdrop — what the master keeps behind everything (its own gradient or image fill, gradient layers) when the
// picture is a separate block or absent; it is not a role and is built by the plugin.

// text: column for the date/headline/body stack; ctaInStack puts the button under the text, otherwise it uses the cta box.

// Typographic proportions measured on the master: sizes relative to the headline and gaps in headline units.

// AI framing of a picture: what must stay visible (subject), what is enough when space is tight (core),
// how to align a tall object, and for each class of proportions whether the whole subject or only its core is kept.
// hash ties the answer to the analysed picture, so a cached answer is reused and never applied to another image.

// Extra masters for other proportions, with the panel's analysis of their background.

function isDesign(n) {
  return ['FRAME', 'GROUP', 'COMPONENT', 'INSTANCE', 'TEXT', 'RECTANGLE', 'ELLIPSE', 'VECTOR', 'BOOLEAN_OPERATION', 'POLYGON', 'STAR', 'LINE'].includes(n.type);
}
function isMaster(n) {
  return ['FRAME', 'GROUP', 'COMPONENT', 'INSTANCE'].includes(n.type) || n.type === 'RECTANGLE' && imagePaint(n);
}
function messageText(error) {
  const m = error === null || error === void 0 ? void 0 : error.message;
  return typeof m === 'string' ? m : String(error);
}
function record(x) {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}
// Advertising platforms (checked 14.10.2026 against the platforms' help pages; see README for sources).
// sizes — files the platform accepts; maxKB — file weight limit; safeTop/safeBottom — share of height kept free of
// logo, text and button; textShare — maximum share of the image covered by text.

const PLATFORMS = [{
  id: 'yd-rsya',
  name: 'Яндекс Директ · графические объявления (РСЯ)',
  slug: 'yandex-rsya',
  format: 'jpg',
  maxKB: 512,
  sizes: [[480, 800], [600, 500], [600, 1000], [600, 1200], [640, 100], [640, 200], [640, 960], [672, 560], [960, 640], [1456, 180], [1940, 500]],
  note: 'Креативы в 2 раза больше блоков 240×400, 300×250, 300×500, 300×600, 320×50, 320×100, 320×480, 336×280, 480×320, 728×90, 970×250. JPG/PNG/GIF, до 512 КБ.'
}, {
  id: 'yd-image',
  name: 'Яндекс Директ · изображения для объявлений',
  slug: 'yandex-image',
  format: 'jpg',
  maxKB: 10240,
  sizes: [[1080, 1080], [1440, 1080], [1080, 1440], [1920, 1080]],
  note: '1:1, 4:3 и 3:4 — от 450 до 5000 px; 16:9 — от 1080×607. JPG/PNG, до 10 МБ. Если картинка одна — 4:3.'
}, {
  id: 'vk',
  name: 'VK Реклама · универсальное объявление',
  slug: 'vk',
  format: 'jpg',
  maxKB: 5120,
  safeTop: .1,
  textShare: .2,
  sizes: [[1080, 1080], [1080, 1350], [1080, 607]],
  note: '1:1 (от 600×600), 4:5 1080×1350, 16:9 1080×607. JPG/PNG, до 5 МБ. Текст — не больше 20% площади, верхние 10% без важных элементов.'
}, {
  id: 'vk-240',
  name: 'VK Реклама · баннер 240×400',
  slug: 'vk-banner',
  format: 'jpg',
  maxKB: 60,
  safeTop: .1,
  sizes: [[240, 400]],
  note: 'JPG/PNG, до 60 КБ, без рамок по краям, верхние 10% без важных элементов.'
}, {
  id: 'dzen',
  name: 'Дзен · продвижение канала (через VK Рекламу)',
  slug: 'dzen',
  format: 'jpg',
  maxKB: 5120,
  sizes: [[1200, 1600]],
  note: '1200×1600, PNG/JPG. Не сплошной чёрный или белый фон.'
}, {
  id: 'tg',
  name: 'Telegram Ads · изображение',
  slug: 'telegram',
  format: 'jpg',
  maxKB: 5120,
  sizes: [[1280, 720]],
  note: '16:9, от 640 px по ширине, JPG/PNG, до 5 МБ. Картинки включаются для кабинета по запросу.'
}, {
  id: 'own',
  name: 'Свои площадки (сайт, рассылки, события)',
  slug: 'own',
  format: 'png',
  maxKB: null,
  sizes: [[1080, 1080], [1200, 1200], [1200, 628], [1080, 607], [1500, 1125], [1080, 1920], [1080, 1350], [900, 1524], [940, 1524], [1000, 1500], [300, 250], [336, 280], [240, 400], [300, 600], [160, 600], [728, 90], [970, 90], [970, 250], [468, 60], [320, 100], [1456, 180], [1280, 256], [1706, 184], [1080, 450], [2832, 600]],
  note: 'Прежний набор из 25 размеров. PNG без ограничения веса.'
}];
const PRESETS = PLATFORMS.find(p => p.id === 'own').sizes;
// Combined requirements of the chosen platforms that use this exact size.
function platformRules(ids, w, h) {
  const used = PLATFORMS.filter(p => (ids || []).includes(p.id) && p.sizes.some(s => s[0] === w && s[1] === h));
  const share = used.map(p => p.textShare).filter(v => typeof v === 'number');
  return {
    used,
    safeTop: Math.max(0, ...used.map(p => p.safeTop || 0)),
    safeBottom: Math.max(0, ...used.map(p => p.safeBottom || 0)),
    textShare: share.length ? Math.min(...share) : null
  };
}
const ROLE_KEYS = ['logo', 'headline', 'date', 'body', 'cta', 'mark', 'visual'];
const ROLE_NAMES = {
  mark: 'Маркировка',
  logo: 'Логотип',
  headline: 'Заголовок',
  date: 'Дата / надпись',
  body: 'Дополнительный текст',
  cta: 'Кнопка',
  visual: 'Изображение'
};
const DATA_NS = 'BannerGenerator23',
  PREVIOUS_NS = 'BannerAdaptLocalV1',
  BUILD = '2.3.0-alpha.1';
const AUTHOR_URL = 'https://alexlyamin.framer.website/ru-home';
let masterId = '',
  busy = false,
  cancelled = false;
const cloneData = value => JSON.parse(JSON.stringify(value));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function descendants(node, limit = 800) {
  // A layer that a clipping frame cuts off completely is not shown, so it is not part of the banner.

  const cut = (n, c) => {
    const b = 'clipsContent' in n && n.clipsContent && 'absoluteBoundingBox' in n ? n.absoluteBoundingBox : null;
    return b ? [Math.max(c ? c[0] : -Infinity, b.x), Math.max(c ? c[1] : -Infinity, b.y), Math.min(c ? c[2] : Infinity, b.x + b.width), Math.min(c ? c[3] : Infinity, b.y + b.height)] : c;
  };
  const result = [],
    root = cut(node, null),
    pending = 'children' in node && node.type !== 'DOCUMENT' ? [...node.children].reverse().map(c => [c, root]) : [];
  while (pending.length) {
    const [n, clip] = pending.pop();
    if (!n.visible) continue;
    const b = n.absoluteBoundingBox,
      out = !!clip && !!b && (b.x >= clip[2] - .5 || b.y >= clip[3] - .5 || b.x + b.width <= clip[0] + .5 || b.y + b.height <= clip[1] + .5);
    if (!out && isDesign(n)) result.push(n);
    if (result.length > limit) throw new Error('В мастере больше ' + limit + ' слоёв. Выберите отдельный баннер.');
    if ('children' in n) {
      if (out && 'clipsContent' in n && n.clipsContent) continue;
      const c = cut(n, clip);
      pending.push(...[...n.children].reverse().map(k => [k, c]));
    }
  }
  return result;
}
// Entirely outside the master's frame (the master clips it away).
function offMaster(n, master) {
  const a = n.absoluteBoundingBox,
    b = master.absoluteBoundingBox;
  if (!a || !b || master.type === 'GROUP' || 'clipsContent' in master && !master.clipsContent) return false;
  return a.x >= b.x + b.width - .5 || a.y >= b.y + b.height - .5 || a.x + a.width <= b.x + .5 || a.y + a.height <= b.y + .5;
}
function isInside(node, ancestor) {
  let p = node;
  while (p) {
    if (p.id === ancestor.id) return true;
    p = p.parent;
  }
  return false;
}
function imagePaint(n) {
  return 'fills' in n && Array.isArray(n.fills) && n.fills.some(p => p.visible !== false && p.type === 'IMAGE');
}
// Background detection uses the selected image's coverage of the master, not its name.
function coversMaster(source, master) {
  const a = source.absoluteBoundingBox,
    b = master.absoluteBoundingBox;
  if (!a || !b) return false;
  const t = Math.max(1, Math.min(b.width, b.height) * .015);
  return a.x <= b.x + t && a.y <= b.y + t && a.x + a.width >= b.x + b.width - t && a.y + a.height >= b.y + b.height - t;
}
// A picture is a background when it covers the master: an image or gradient layer, or a group/frame with an image inside.
// "Fill the banner" (imageFit = fill) always treats the picture as a background scaled over the whole format.
function hasImage(n) {
  return imagePaint(n) || descendants(n, 400).some(imagePaint);
}
function gradientPaint(n) {
  return 'fills' in n && Array.isArray(n.fills) && n.fills.some(p => {
    var _p$opacity;
    return p.visible !== false && ((_p$opacity = p.opacity) !== null && _p$opacity !== void 0 ? _p$opacity : 1) > .01 && p.type.startsWith('GRADIENT');
  });
}
// A main component is copied as an instance, so the results never contain new main components.
function copyOf(n) {
  return n.type === 'COMPONENT' ? n.createInstance() : n.clone();
}
function backgroundMode(source, master, mode = 'auto', fit = 'auto') {
  if (source.id === master.id && imagePaint(master)) return true;
  if (['fill', 'width', 'height'].includes(fit) && mode !== 'block') return true;
  return mode === 'background' || mode !== 'block' && (hasImage(source) || gradientPaint(source)) && coversMaster(source, master);
}
// Picture scaling: fill — cover the area, cropping the edges; width / height — scale proportionally to the banner's
// width or height (the other side is cropped, or the gap is filled); extend — fit the object and fill the rest;
// auto — extend on flat edges or where needed to protect the subject.
const FITS = ['fill', 'extend', 'width', 'height'];
function extendOn(o) {
  return o.imageFit === 'fill' ? false : o.imageFit && o.imageFit !== 'auto' ? true : o.extend !== false && !!o.edge;
}
// Colour of the free space: the picture's edge colour, or the "Resize background" colour when the designer chose it.
function edgeHex(o) {
  if (o.fillColor === 'custom') return o.background;
  if (o.edge) return o.edge;
  if (o.isBackground && canProtect(o) && o.tint && o.shade) return luminance(rgb(o.background)) > .32 ? o.tint : o.shade;
  return o.background;
}
function relativeToMaster(source, master) {
  const a = master.absoluteTransform,
    b = source.absoluteTransform;
  const det = a[0][0] * a[1][1] - a[0][1] * a[1][0];
  if (Math.abs(det) < 1e-8) throw new Error('Некорректная трансформация мастера.');
  const ia = a[1][1] / det,
    ib = -a[0][1] / det,
    ic = -a[1][0] / det,
    id = a[0][0] / det;
  const dx = b[0][2] - a[0][2],
    dy = b[1][2] - a[1][2];
  return [[ia * b[0][0] + ib * b[1][0], ia * b[0][1] + ib * b[1][1], ia * dx + ib * dy], [ic * b[0][0] + id * b[1][0], ic * b[0][1] + id * b[1][1], ic * dx + id * dy]];
}
function masterBackground(asset, source, master, stage) {
  // Preserve the master's existing crop, including images larger than the frame.
  if (!coversMaster(source, master)) return asset;
  const frame = figma.createFrame();
  stage.appendChild(frame);
  frame.name = 'Фон · кадр мастера';
  frame.resize(master.width, master.height);
  frame.fills = [];
  frame.clipsContent = true;
  frame.appendChild(asset);
  resetPosition(asset);
  asset.relativeTransform = relativeToMaster(source, master);
  return frame;
}
function subtreeHas(n, ids) {
  if (ids.has(n.id)) return true;
  return 'children' in n && n.children.some(c => subtreeHas(c, ids));
}
// Remove from a clone the nodes whose originals are listed, walking original and clone in parallel.
function pruneClone(orig, clone, remove) {
  if (!('children' in orig) || !('children' in clone)) return;
  const a = [...orig.children],
    b = [...clone.children];
  for (let i = 0; i < a.length; i++) {
    const o = a[i];
    let c = b[i];
    if (!c) continue;
    if (remove.has(o.id)) {
      c.remove();
      continue;
    }
    if (subtreeHas(o, remove)) {
      if (c.type === 'INSTANCE') c = c.detachInstance();
      pruneClone(o, c, remove);
    }
  }
}
// The whole background scene of the master: image, overlays, glows and decor — everything except text and the
// foreground roles. A logo's glow belongs to the logo and leaves the scene with it.
function sceneBackground(master, stage, sources) {
  const remove = new Set();
  for (const k of ROLE_KEYS) {
    const s = sources[k];
    if (!s || k === 'visual') continue;
    remove.add(s.id);
    if (k === 'cta') for (const b of ctaBacking(s, master)) remove.add(b.id);
  }
  for (const t of descendants(master, 3000)) if (t.type === 'TEXT') remove.add(t.id);
  return sceneWithout(master, stage, remove);
}
// A copy of the master in a master-sized clipping frame, without the listed layers.
function sceneWithout(master, stage, remove) {
  const wrap = figma.createFrame();
  stage.appendChild(wrap);
  wrap.name = 'Фон · сцена мастера';
  wrap.resize(master.width, master.height);
  wrap.fills = [];
  wrap.clipsContent = true;
  let copy = master.type === 'COMPONENT' ? master.createInstance() : master.clone();
  wrap.appendChild(copy);
  if (copy.type === 'INSTANCE' && subtreeHas(master, remove)) copy = copy.detachInstance();
  resetPosition(copy);
  copy.x = 0;
  copy.y = 0;
  if ('rotation' in copy) copy.rotation = 0;
  pruneClone(master, copy, remove);
  copy.name = 'Сцена';
  if ('setSharedPluginData' in copy) {
    copy.setSharedPluginData(DATA_NS, 'settings', '');
    copy.setSharedPluginData(DATA_NS, 'batch', '');
    copy.setSharedPluginData(DATA_NS, 'trial', '');
  }
  return wrap;
}
// The part of a layer the master actually shows: cut by the master's bounds and by clipping frames above the layer.
// null — the layer is fully visible (or not visible at all).
function visibleRect(source, master) {
  const a = source.absoluteBoundingBox;
  if (!a) return null;
  let x0 = a.x,
    y0 = a.y,
    x1 = a.x + a.width,
    y1 = a.y + a.height;
  for (let p = source.parent; p; p = p.parent) {
    const top = p.id === master.id;
    if (top ? p.type !== 'GROUP' : 'clipsContent' in p && p.clipsContent) {
      const b = 'absoluteBoundingBox' in p ? p.absoluteBoundingBox : null;
      if (b) {
        x0 = Math.max(x0, b.x);
        y0 = Math.max(y0, b.y);
        x1 = Math.min(x1, b.x + b.width);
        y1 = Math.min(y1, b.y + b.height);
      }
    }
    if (top) break;
  }
  if (x1 - x0 < 1 || y1 - y0 < 1) return null;
  return x0 > a.x + 1 || y0 > a.y + 1 || x1 < a.x + a.width - 1 || y1 < a.y + a.height - 1 ? {
    x: x0,
    y: y0,
    width: x1 - x0,
    height: y1 - y0
  } : null;
}
// A copy of a partly hidden picture, cropped to what the master shows; null when nothing is hidden.
function clippedCopy(source, master, stage) {
  const r = visibleRect(source, master);
  if (!r) return null;
  const frame = figma.createFrame();
  stage.appendChild(frame);
  frame.name = 'Изображение · видимая часть';
  frame.fills = [];
  frame.clipsContent = true;
  frame.resize(r.width, r.height);
  const n = copyOf(source),
    m = cloneData(source.absoluteTransform);
  frame.appendChild(n);
  resetPosition(n);
  m[0][2] -= r.x;
  m[1][2] -= r.y;
  n.relativeTransform = m;
  return frame;
}
// Button geometry: a box around its label that is still a button and not a whole content block.
function buttonSized(b, t, master) {
  return b.width <= Math.max(t.width * 5, t.width + t.height * 8) && b.height <= t.height * 5 && b.width * b.height <= master.width * master.height * .25;
}
const holds = (b, t) => b.x <= t.x + 2 && b.y <= t.y + 2 && b.x + b.width >= t.x + t.width - 2 && b.y + b.height >= t.y + t.height - 2;
// The layer that is the whole button for a label: the outermost group, frame or instance around it that holds
// no other text and is button-sized. The label itself when it is not wrapped.
function buttonContainer(text, master) {
  const t = text.absoluteBoundingBox;
  let best = text;
  if (!t) return best;
  for (let p = text.parent; p && p.id !== master.id && isMaster(p); p = p.parent) {
    const b = p.absoluteBoundingBox;
    if (!b || !buttonSized(b, t, master) || descendants(p).filter(n => n.type === 'TEXT').length !== 1) break;
    best = p;
  }
  return best;
}
// A button drawn as shapes with a separate label over them, not grouped: the button-sized shapes right behind the label.
function ctaBacking(text, master) {
  const par = text.parent,
    t = text.absoluteBoundingBox;
  if (text.type !== 'TEXT' || !par || !('children' in par) || !t) return [];
  const out = [];
  for (const n of par.children) {
    if (n.id === text.id) break;
    if (!n.visible || !isDesign(n) || n.type === 'TEXT' || 'children' in n || !paintVisible(n)) continue;
    const b = n.absoluteBoundingBox;
    if (b && holds(b, t) && buttonSized(b, t, master)) out.push(n);
  }
  return out;
}
// A label looks like a button when its container is painted (own fill or stroke, or a shape behind the label),
// or when a loose shape sits right behind it.
function buttonLike(text, master) {
  const c = buttonContainer(text, master),
    t = text.absoluteBoundingBox;
  if (!t) return false;
  if (c === text) return ctaBacking(text, master).length > 0;
  return paintVisible(c) || descendants(c).some(n => {
    const b = n.absoluteBoundingBox;
    return n.type !== 'TEXT' && paintVisible(n) && !!b && holds(b, t);
  });
}
// The master's own backdrop for layouts where the picture is a separate block or absent: the master's gradient or
// image fill and gradient layers covering it. null for a plain colour — then "Resize background" is used as before.
const BACKDROP = 'Фон мастера';
function masterBackdrop(master, stage, sources) {
  const fills = 'fills' in master && Array.isArray(master.fills) ? master.fills : [],
    own = fills.some(p => {
      var _p$opacity2;
      return p.visible !== false && ((_p$opacity2 = p.opacity) !== null && _p$opacity2 !== void 0 ? _p$opacity2 : 1) > .01 && p.type !== 'SOLID';
    });
  const roleNodes = ROLE_KEYS.map(k => sources[k]).filter(n => !!n);
  const layers = descendants(master, 3000).filter(n => !('children' in n) && n.type !== 'TEXT' && gradientPaint(n) && coversMaster(n, master) && !roleNodes.some(r => isInside(n, r)));
  if (!own && !layers.length) return null;
  const frame = figma.createFrame();
  stage.appendChild(frame);
  frame.name = BACKDROP;
  frame.resize(master.width, master.height);
  frame.clipsContent = true;
  frame.fills = cloneData(fills);
  for (const l of layers) {
    const n = l.clone();
    frame.appendChild(n);
    resetPosition(n);
    n.relativeTransform = relativeToMaster(l, master);
  }
  return frame;
}
// Bounds of nodes relative to the master, 0–1; used to learn where the master keeps its text relative to the picture.
function unionBox(list, master) {
  const mb = master.absoluteBoundingBox,
    bs = list.map(n => n === null || n === void 0 ? void 0 : n.absoluteBoundingBox).filter(b => !!b);
  if (!mb || !bs.length) return null;
  const x0 = Math.min(...bs.map(b => b.x)),
    y0 = Math.min(...bs.map(b => b.y)),
    x1 = Math.max(...bs.map(b => b.x + b.width)),
    y1 = Math.max(...bs.map(b => b.y + b.height));
  return {
    x: (x0 - mb.x) / mb.width,
    y: (y0 - mb.y) / mb.height,
    w: (x1 - x0) / mb.width,
    h: (y1 - y0) / mb.height
  };
}
function textLuminance(n) {
  if (!n) return null;
  const t = n.type === 'TEXT' ? n : descendants(n).find(x => x.type === 'TEXT');
  if (!t || !('fills' in t) || !Array.isArray(t.fills)) return null;
  const f = t.fills.find(p => p.type === 'SOLID' && p.visible !== false);
  return f ? luminance(f.color) : null;
}
function masterMetrics(sources, assets, master) {
  const H = sources.headline ? sizeOf(sources.headline) : 0,
    ref = H || Math.max(12, master.height * .04);
  const box = n => (n === null || n === void 0 ? void 0 : n.absoluteBoundingBox) || null;
  const gap = (a, b, fallback = .35) => {
    const x = box(a),
      y = box(b);
    if (!x || !y) return fallback;
    const g = y.y - (x.y + x.height);
    return g >= 0 && g < ref * 3 ? g / ref : fallback;
  };
  // The text stack keeps the master's order (a footnote under the button stays under it) and the master's gaps.
  const fallbackGap = {
    date: .3,
    headline: .3,
    body: .35,
    cta: .55
  };
  // Only what stands in one column with the headline is ordered by height. An element beside it (a button at the
  // right of a strip) is not above or below anything: it takes its usual place in the stack.
  const present = ['date', 'headline', 'body', 'cta'].filter(r => sources[r] && box(sources[r])),
    hb = box(sources.headline);
  const inColumn = r => {
    const b = box(sources[r]);
    return !hb || Math.min(b.x + b.width, hb.x + hb.width) - Math.max(b.x, hb.x) > 0;
  };
  const order = present.filter(inColumn).sort((p, q) => box(sources[p]).y - box(sources[q]).y);
  for (const r of present.filter(r => !inColumn(r))) {
    if (r === 'date') order.unshift(r);else if (r === 'body') order.splice(order.indexOf('headline') + 1, 0, r);else order.push(r);
  }
  const stack = order.map((role, i) => ({
    role,
    gap: i ? gap(sources[order[i - 1]], sources[role], fallbackGap[role]) : 0
  }));
  return {
    head: ref,
    date: sources.date ? sizeOf(sources.date) || ref * .55 : ref * .55,
    body: sources.body ? sizeOf(sources.body) || ref * .6 : ref * .6,
    cta: assets.cta ? assets.cta.height : sources.cta ? sources.cta.height : ref * 1.4,
    logoH: assets.logo ? assets.logo.height / ref : 0,
    gapDate: gap(sources.date, sources.headline, .3),
    gapBody: gap(sources.headline, sources.body, .35),
    gapCta: gap(sources.body || sources.headline, sources.cta, .55),
    mw: master.width,
    mh: master.height,
    headEm: sources.headline ? sources.headline.width / ref : 0,
    textBox: unionBox([sources.date, sources.headline, sources.body, sources.cta], master),
    visualBox: (() => {
      const v = sources.visual && visibleRect(sources.visual, master),
        mb = master.absoluteBoundingBox;
      return v && mb ? {
        x: (v.x - mb.x) / mb.width,
        y: (v.y - mb.y) / mb.height,
        w: v.width / mb.width,
        h: v.height / mb.height
      } : unionBox([sources.visual], master);
    })(),
    textLum: textLuminance(sources.headline),
    stack
  };
}
function paintVisible(n) {
  return 'fills' in n && Array.isArray(n.fills) && n.fills.some(p => {
    var _p$opacity3;
    return p.visible !== false && ((_p$opacity3 = p.opacity) !== null && _p$opacity3 !== void 0 ? _p$opacity3 : 1) > .01;
  }) || 'strokes' in n && n.strokes.some(p => p.visible !== false);
}
function hexColor(n) {
  return '#' + [n.r, n.g, n.b].map(v => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
}
function rgb(hex) {
  if (!/^#[\da-f]{6}$/i.test(hex)) throw new Error('Укажите цвет в формате #112233.');
  return {
    r: parseInt(hex.slice(1, 3), 16) / 255,
    g: parseInt(hex.slice(3, 5), 16) / 255,
    b: parseInt(hex.slice(5, 7), 16) / 255
  };
}
// A logo with a product name beside it in one small wrapper is one lockup: the wrapper is the logo.
function logoLockup(logo, master) {
  const w = logo.parent;
  if (!w || w.id === master.id || !isMaster(w)) return null;
  const inner = descendants(w);
  return w.height <= logo.height * 2.2 && w.width * w.height <= master.width * master.height * .1 && inner.filter(n => n.type === 'TEXT').length <= 2 && !inner.some(imagePaint) ? w : null;
}
function analyze(master) {
  const nodes = descendants(master),
    texts = nodes.filter(n => n.type === 'TEXT');
  // Button: a layer named as one, else a short label with a call to action, else any short label on a painted
  // plate. The whole button is the outermost wrapper around the label that holds no other text.
  const area = master.width * master.height,
    DATE = /\b\d{1,2}[–—-]\d{1,2}|октября|ноября|декабря|января|февраля|марта|апреля|июня|июля|августа|сентября|\d{2}\.\d{2}/i;
  const short = n => {
    const c = n.characters.trim();
    return c.length > 0 && c.length <= 32 && !c.includes('\n');
  };
  const named = nodes.find(n => n.type !== 'TEXT' && /\b(cta|btn|button)|кнопк/i.test(n.name) && n.width * n.height <= area * .35);
  const words = texts.filter(n => short(n) && /регистр|подробнее|купить|заказать|узнать|перейти|участвовать|получить|смотреть|попробовать|заявк|записаться|начать|скачать|выбрать|оформить|забронировать|присоединиться|подключить|register|learn more|read more|sign up|buy|shop now|get |try |join|book|download|subscribe|start/i.test(n.characters));
  const fontOf = n => typeof n.fontSize === 'number' ? n.fontSize : 20,
    biggest = Math.max(0, ...texts.map(fontOf));
  const renamed = texts.find(n => /^(cta|btn|button|кнопка)/i.test(n.name) && n.name.trim() !== n.characters.trim());
  const ctaText = named ? undefined : renamed || words.find(n => buttonLike(n, master)) || texts.find(n => short(n) && !DATE.test(n.characters) && /[a-zа-яё]{3}/i.test(n.characters) && buttonLike(n, master)) || words.find(n => texts.length > 1 && fontOf(n) < biggest);
  const cta = named || ctaText && buttonContainer(ctaText, master);
  const namedLogo = nodes.find(n => /logo|логотип/i.test(n.name) && n.width * n.height <= area * .35 && n !== cta);
  const mark = texts.find(n => /^(?:0|6|12|14|16|18|21)\s*\+$/.test(n.characters.trim()) && (!cta || !isInside(n, cta))) || nodes.find(n => /^(?:disclaimer|маркировка|возраст|age limit|age rating)$/i.test(n.name.trim()) && n !== cta && n !== namedLogo);
  const freeTexts = texts.filter(n => (!mark || !isInside(n, mark)) && (!cta || !isInside(n, cta)) && (!namedLogo || !isInside(n, namedLogo)));
  let date = freeTexts.find(n => DATE.test(n.characters));
  const headline = freeTexts.filter(n => n !== date).sort((a, b) => {
    const sz = n => typeof n.fontSize === 'number' ? n.fontSize : 20;
    return sz(b) - sz(a) || b.width * b.height - a.width * a.height;
  })[0];
  const independent = (a, b) => !b || !isInside(a, b) && !isInside(b, a);
  const usable = n => [cta, namedLogo, headline, date, mark].every(x => independent(n, x));
  const images = nodes.filter(n => imagePaint(n) && usable(n)).sort((a, b) => b.width * b.height - a.width * a.height);
  let visual = nodes.find(n => usable(n) && /^(hero|visual|key visual|имидж|иллюстрация)/i.test(n.name));
  // A picture assembled from several layers (image, masks, fades) in one wrapper is taken with the wrapper:
  // the outermost one that holds no text, button or logo.
  if (!visual && images[0]) {
    visual = images[0];
    for (let p = visual.parent; p && p.id !== master.id && isMaster(p); p = p.parent) {
      if (descendants(p, 400).some(n => n.type === 'TEXT') || cta && isInside(cta, p) || namedLogo && isInside(namedLogo, p)) break;
      visual = p;
    }
  }
  let logo = namedLogo;
  if (!logo) logo = nodes.find(n => n.parent === master && ['FRAME', 'GROUP'].includes(n.type) && independent(n, cta) && independent(n, visual) && descendants(n).some(x => x.type === 'VECTOR') && !descendants(n).some(x => x.type === 'TEXT' || imagePaint(x)));
  // A logo left as a bare vector on the master: a small flat mark near the top or the bottom edge.
  if (!logo) logo = nodes.find(n => ['VECTOR', 'BOOLEAN_OPERATION'].includes(n.type) && independent(n, mark) && !n.isMask && n.width <= master.width * .48 && n.height <= master.height * .22 && independent(n, cta) && independent(n, visual) && paintVisible(n) && n.width * n.height <= area * .06 && n.width >= n.height && n.width >= master.width * .08 && (() => {
    const b = n.absoluteBoundingBox,
      m = master.absoluteBoundingBox;
    return !!b && !!m && (b.y + b.height / 2 < m.y + m.height * .3 || b.y + b.height / 2 > m.y + m.height * .8);
  })());
  {
    const up = logo && logoLockup(logo, master);
    if (up && up !== cta && up !== visual && !(headline && isInside(headline, up))) logo = up;
  }
  if (logo && !independent(logo, visual)) logo = undefined;
  const lockup = logo;
  // Additional text: the longest of the remaining texts. Short marks (18+, a two-letter tag) are not body text.
  const body = freeTexts.filter(n => n !== headline && n !== date && !(lockup && isInside(n, lockup)) && n.characters.trim().length >= 4).sort((a, b) => b.characters.length - a.characters.length)[0];
  // No date in the master: a subheading (a line at least half the headline's size) takes the «date / caption» slot,
  // so it stays in the text block instead of travelling as a corner mark.
  if (!date && headline) {
    const h = fontOf(headline);
    date = freeTexts.filter(n => n !== headline && n !== body && !(lockup && isInside(n, lockup)) && n.characters.trim().length >= 6 && fontOf(n) >= h * .5).sort((a, b) => fontOf(b) - fontOf(a))[0];
  }
  if (!visual && imagePaint(master)) visual = master;
  const roles = {
    logo: '',
    headline: '',
    date: '',
    body: '',
    cta: '',
    mark: '',
    visual: ''
  };
  for (const k of ROLE_KEYS) {
    const n = {
      logo,
      headline,
      date,
      body,
      cta,
      mark,
      visual
    }[k];
    roles[k] = n ? n.id : '';
  }
  // Generated banners and outlined masters can have an explicit role but no text node.
  for (const key of ROLE_KEYS) {
    if (roles[key]) continue;
    const label = key === 'visual' ? 'Изображение · кадрирование' : ROLE_NAMES[key];
    const hit = nodes.filter(n => {
      var _n$parent;
      return ((_n$parent = n.parent) === null || _n$parent === void 0 ? void 0 : _n$parent.id) === master.id && (n.name === label || n.name.startsWith(label + ' · '));
    });
    if (hit.length !== 1) continue;
    const ref = hit[0];
    const other = nodes.filter(n => ROLE_KEYS.some(k => roles[k] === n.id));
    if (other.every(o => independent(o, ref))) roles[key] = ref.id;
  }
  let bg = {
    r: .0314,
    g: .0706,
    b: .149
  };
  const large = [master, ...nodes.filter(n => n.width * n.height >= master.width * master.height * .35)];
  const solids = [];
  for (const n of large) if ('fills' in n && Array.isArray(n.fills)) for (const p of n.fills) {
    var _p$opacity4;
    if (p.type === 'SOLID' && p.visible !== false && ((_p$opacity4 = p.opacity) !== null && _p$opacity4 !== void 0 ? _p$opacity4 : 1) > .8) solids.push(p);
  }
  if (solids.length) bg = solids.sort((a, b) => a.color.r + a.color.g + a.color.b - b.color.r - b.color.g - b.color.b)[0].color;else {
    // a gradient background: its darkest stop, as with solid fills
    const stops = [];
    for (const n of large) if ('fills' in n && Array.isArray(n.fills)) for (const p of n.fills) if (p.visible !== false && 'gradientStops' in p) for (const g of p.gradientStops) if (g.color.a > .8) stops.push({
      r: g.color.r,
      g: g.color.g,
      b: g.color.b
    });
    if (stops.length) bg = stops.sort((a, b) => a.r + a.g + a.b - b.r - b.g - b.b)[0];
  }
  const candidates = nodes.map(n => ({
    id: n.id,
    name: n.name.slice(0, 72),
    type: n.type,
    width: Math.round(n.width),
    height: Math.round(n.height),
    text: n.type === 'TEXT' ? n.characters.slice(0, 200) : undefined
  }));
  if (imagePaint(master)) candidates.push({
    id: master.id,
    name: 'Заливка самого мастера',
    type: master.type,
    width: master.width,
    height: master.height,
    text: undefined
  });
  return {
    id: master.id,
    name: master.name,
    width: master.width,
    height: master.height,
    layerCount: nodes.length,
    roles,
    candidates,
    background: hexColor(bg),
    textCount: texts.length
  };
}
// Canonical order for settings, execution and partial results. The size key
// continues to identify overrides; a row change cannot change artwork.
function largestFirst(a, b) {
  return b[0] * b[1] - a[0] * a[1] || b[0] - a[0];
}
function sizeGrid(sizes, widthLimit = Infinity) {
  const gap = 100;
  const widest = Math.max(...sizes.map(s => s[0]));
  const limit = Math.max(widthLimit, widest),
    minWidth = Math.min(limit, Math.max(widest, 3600));
  const candidates = new Set([minWidth]);
  // Row breaks only change at widths that fit a contiguous run of formats.
  for (let i = 0; i < sizes.length; i++) {
    let width = 0;
    for (let j = i; j < sizes.length; j++) {
      width += sizes[j][0] + (j === i ? 0 : gap);
      if (width > limit) break;
      if (width > minWidth) candidates.add(width);
    }
  }
  function fit(wrap, save) {
    let x = 0,
      y = 0,
      rowHeight = 0,
      width = 0;
    const points = [];
    for (const [w, h] of sizes) {
      if (x && x + w > wrap) {
        x = 0;
        y += rowHeight + gap;
        rowHeight = 0;
      }
      if (save) points.push({
        x,
        y
      });
      width = Math.max(width, x + w);
      rowHeight = Math.max(rowHeight, h);
      x += w + gap;
    }
    const height = y + rowHeight;
    // Favor a landscape overview, with compact rows when two grids fit equally well.
    const score = Math.max(width / 1.4, height) + .055 * (width / 1.4 + height);
    return {
      points,
      width,
      height,
      score
    };
  }
  let best = minWidth,
    cost = Infinity;
  for (const wrap of candidates) {
    const value = fit(wrap, false).score;
    if (value < cost) {
      best = wrap;
      cost = value;
    }
  }
  return fit(best, true);
}
function gridStartX(start, top, w, h, output, stage) {
  const occupied = [];
  for (const n of figma.currentPage.children) {
    if (n === stage || n === output || !n.visible) continue;
    const r = n.absoluteBoundingBox;
    if (r && r.y < top + h && r.y + r.height > top) occupied.push(r);
  }
  let x = start;
  for (const r of occupied.sort((a, b) => a.x - b.x)) {
    if (r.x >= x + w + 160) break;
    if (r.x + r.width + 160 > x) x = r.x + r.width + 160;
  }
  return x;
}
function validateSizes(raw) {
  if (!Array.isArray(raw) || !raw.length || raw.length > 60) throw new Error('Выберите от 1 до 60 размеров.');
  const seen = new Set(),
    sizes = [];
  let pixels = 0;
  for (const s of raw) {
    const w = Number(s[0]),
      h = Number(s[1]);
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 32 || h < 32 || w > 6000 || h > 6000) throw new Error('Размеры должны быть целыми: от 32 до 6000 px.');
    const key = w + 'x' + h;
    if (seen.has(key)) continue;
    seen.add(key);
    pixels += w * h;
    sizes.push([w, h]);
  }
  if (pixels > 120000000) throw new Error('Слишком большой набор. Разделите его на несколько запусков.');
  return sizes.sort(largestFirst);
}
function validatePlan(raw, sizes) {
  if (!raw || !String(raw).trim()) return {};
  if (String(raw).length > 16000) throw new Error('Ответ AI слишком большой. Максимум 16 000 символов.');
  const cleaned = String(raw).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let p;
  try {
    p = JSON.parse(cleaned);
  } catch (_e) {
    throw new Error('Ответ AI должен быть JSON. Скопируйте объект целиком.');
  }
  if (!record(p) || p.version !== 1 || !Array.isArray(p.variants) || p.variants.length > 60) throw new Error('Неверная схема AI: нужны version: 1 и variants.');
  const allowed = new Set(sizes.map(s => s.join('x'))),
    result = {};
  for (const v of p.variants) {
    if (!record(v) || typeof v.size !== 'string') throw new Error('AI: неверный формат записи.');
    if (!allowed.has(v.size)) throw new Error('AI указал размер, которого нет в наборе: ' + v.size);
    if (result[v.size]) throw new Error('Повтор размера в AI: ' + v.size);
    const out = {};
    const ranges = [['focusX', 0, 100], ['focusY', 0, 100], ['zoom', 100, 500], ['headlineScale', .6, 1.4]];
    for (const [k, a, b] of ranges) if (v[k] !== undefined) {
      if (typeof v[k] !== 'number' || !Number.isFinite(v[k]) || v[k] < a || v[k] > b) throw new Error('AI: ' + k + ' должен быть от ' + a + ' до ' + b);
      out[k] = v[k];
    }
    if (v.visualSide !== undefined) {
      if (typeof v.visualSide !== 'string' || !['left', 'right', 'auto'].includes(v.visualSide)) throw new Error('AI: visualSide должен быть left, right или auto.');
      out.visualSide = v.visualSide;
    }
    result[v.size] = out;
  }
  return result;
}
function validateOverrides(raw) {
  if (raw === undefined) return {};
  if (!record(raw) || Object.keys(raw).length > 60) throw new Error('Индивидуальные настройки: максимум 60 форматов.');
  const result = {};
  for (const key of Object.keys(raw)) {
    if (!/^[1-9]\d{1,3}x[1-9]\d{1,3}$/.test(key)) throw new Error('Неверный размер индивидуальных настроек.');
    validateSizes([key.split('x').map(Number)]);
    const v = raw[key];
    if (!record(v)) throw new Error('Неверные параметры формата ' + key);
    const out = {};
    if (typeof v.layoutKey === 'string' && v.layoutKey.length <= 80 && v.layoutKey) out.layoutKey = v.layoutKey;
    for (const [name, lo, hi] of [['focusX', 0, 100], ['focusY', 0, 100], ['zoom', 100, 500], ['headlineScale', .6, 1.4]]) {
      if (v[name] !== undefined) {
        if (typeof v[name] !== 'number' || !Number.isFinite(v[name]) || v[name] < lo || v[name] > hi) throw new Error(key + ': параметр ' + name + ' должен быть от ' + lo + ' до ' + hi);
        out[name] = v[name];
      }
    }
    if (v.visualSide !== undefined) {
      if (!['left', 'right', 'auto'].includes(v.visualSide)) throw new Error('Неверная сторона изображения.');
      out.visualSide = v.visualSide;
    }
    if (v.textPos !== undefined) {
      if (!['auto', 'top', 'bottom', 'left', 'right'].includes(v.textPos)) throw new Error('Неверное положение текста.');
      out.textPos = v.textPos;
    }
    if (v.imageFit !== undefined) {
      if (!['auto', ...FITS].includes(v.imageFit)) throw new Error('Неверный режим масштаба картинки.');
      if (v.imageFit !== 'auto') out.imageFit = v.imageFit;
    }
    if (typeof v.choice === 'number' && Number.isInteger(v.choice) && v.choice >= 0 && v.choice <= 5) out.choice = v.choice;
    if (v.preserveMaster !== undefined) {
      if (typeof v.preserveMaster !== 'boolean') throw new Error('Неверный режим композиции.');
      out.preserveMaster = v.preserveMaster;
    }
    result[key] = out;
  }
  return result;
}
function variantOptions(options, key, ai) {
  var _options$variantOverr;
  const a = ai[key] || {},
    o = ((_options$variantOverr = options.variantOverrides) === null || _options$variantOverr === void 0 ? void 0 : _options$variantOverr[key]) || {};
  // A per-format focus that differs from the shared one moves the subject; otherwise the detected subject box is used.
  const moved = v => v.focusX !== undefined && v.focusX !== options.focusX || v.focusY !== undefined && v.focusY !== options.focusY;
  return Object.assign({}, options, a, o, {
    focusOverride: moved(a) || moved(o)
  });
}
function fontMetrics(n) {
  const texts = n.type === 'TEXT' ? [n] : descendants(n).filter(t => t.type === 'TEXT');
  const sizes = [];
  for (const t of texts) {
    if (typeof t.fontSize === 'number') sizes.push(t.fontSize);else for (const seg of t.getStyledTextSegments(['fontSize'])) sizes.push(seg.fontSize);
  }
  return {
    min: sizes.length ? Math.min(...sizes) : 0,
    max: sizes.length ? Math.max(...sizes) : 0
  };
}
async function loadNodeFonts(node) {
  const texts = node.type === 'TEXT' ? [node] : descendants(node).filter(n => n.type === 'TEXT');
  const faces = new Map();
  for (const t of texts) {
    if (!t.characters.length) {
      if (t.fontName !== figma.mixed) faces.set(JSON.stringify(t.fontName), t.fontName);
    } else for (const f of t.getRangeAllFontNames(0, t.characters.length)) faces.set(JSON.stringify(f), f);
  }
  const missing = [];
  for (const f of faces.values()) {
    try {
      await figma.loadFontAsync(f);
    } catch (_e) {
      missing.push(f.family + ' ' + f.style);
    }
  }
  return missing;
}
// Figma's rescale leaves a fixed-size auto-layout frame too tall or too wide (a 544×80 button scaled by 0.375 came
// out 204×55). Such frames get their scaled size back, inner frames first.
function rescaleSafe(n, k) {
  if (Math.abs(k - 1) < 1e-6) return;
  const frames = [];
  const collect = x => {
    if (frames.length > 300) return;
    if ('layoutMode' in x && x.layoutMode !== 'NONE') frames.push({
      n: x,
      w: x.width,
      h: x.height
    });
    if ('children' in x) for (const c of x.children) collect(c);
  };
  collect(n);
  n.rescale(k);
  for (const f of frames.reverse()) {
    if (f.n.removed) continue;
    const w = f.w * k,
      h = f.h * k;
    if (Math.abs(f.n.width - w) > .5 || Math.abs(f.n.height - h) > .5) try {
      f.n.resize(Math.max(.01, w), Math.max(.01, h));
    } catch (_e) {}
  }
}
function resetPosition(n) {
  n.locked = false;
  if ('layoutPositioning' in n) n.layoutPositioning = 'AUTO';
  if ('constraints' in n) n.constraints = {
    horizontal: 'MIN',
    vertical: 'MIN'
  };
}
function inkLeaves(node) {
  return (node.type === 'VECTOR' ? [node] : descendants(node)).filter(n => ['VECTOR', 'BOOLEAN_OPERATION', 'TEXT', 'RECTANGLE', 'ELLIPSE'].includes(n.type) && paintVisible(n) && n.opacity > .1 && (!('effects' in n) || !n.effects.some(e => e.visible !== false && e.type === 'LAYER_BLUR')) && !imagePaint(n)).filter((n, i, all) => !all.some((p, j) => i !== j && isInside(n, p)));
}
async function prepareAsset(source, role, stage, options, warnings, master) {
  const missing = await loadNodeFonts(source);
  if (missing.length) {
    if (!options.outlineMissing) throw new Error('Недоступен шрифт ' + missing.join(', ') + '. Установите его или включите перевод в кривые.');
    const svg = await source.exportAsync({
      format: 'SVG_STRING',
      svgOutlineText: true
    });
    const n = figma.createNodeFromSvg(svg);
    stage.appendChild(n);
    saveOutlineSize(n, source);
    n.name = ROLE_NAMES[role] + ' · в кривых';
    {
      const fm = fontMetrics(source);
      n.setSharedPluginData(DATA_NS, 'textMin', String(fm.min));
      n.setSharedPluginData(DATA_NS, 'textMax', String(fm.max));
    }
    warnings.add(ROLE_NAMES[role] + ': шрифт недоступен (' + missing.join(', ') + '), слой переведён в кривые.');
    return n;
  }
  if (role === 'logo' && options.trimLogo) {
    const leaves = inkLeaves(source);
    if (leaves.length && leaves.length < 100) {
      const boxes = leaves.map(n => n.absoluteBoundingBox).filter(b => b !== null);
      const minX = Math.min(...boxes.map(b => b.x)),
        minY = Math.min(...boxes.map(b => b.y)),
        maxX = Math.max(...boxes.map(b => b.x + b.width)),
        maxY = Math.max(...boxes.map(b => b.y + b.height));
      const group = figma.createFrame();
      stage.appendChild(group);
      group.name = 'Логотип · без световых эффектов';
      group.fills = [];
      group.clipsContent = false;
      group.resize(Math.max(1, maxX - minX), Math.max(1, maxY - minY));
      for (const leaf of leaves) {
        const matrix = cloneData(leaf.absoluteTransform),
          n = leaf.clone();
        group.appendChild(n);
        resetPosition(n);
        matrix[0][2] -= minX;
        matrix[1][2] -= minY;
        n.relativeTransform = matrix;
      }
      return group;
    }
  }
  // A picture partly hidden in the master (it runs past the banner's edge or sits in a clipping frame) keeps that crop.
  if (role === 'visual') {
    const c = clippedCopy(source, master, stage);
    if (c) {
      c.name = ROLE_NAMES[role];
      return c;
    }
  }
  // A loose label over a plate is one button: both go into one frame.
  if (role === 'cta') {
    const parts = [...ctaBacking(source, master), source],
      boxes = parts.map(p => p.absoluteBoundingBox).filter(b => b !== null);
    if (parts.length > 1 && boxes.length === parts.length) {
      const minX = Math.min(...boxes.map(b => b.x)),
        minY = Math.min(...boxes.map(b => b.y)),
        maxX = Math.max(...boxes.map(b => b.x + b.width)),
        maxY = Math.max(...boxes.map(b => b.y + b.height));
      const group = figma.createFrame();
      stage.appendChild(group);
      group.name = ROLE_NAMES[role];
      group.fills = [];
      group.clipsContent = false;
      group.resize(Math.max(1, maxX - minX), Math.max(1, maxY - minY));
      for (const part of parts) {
        const matrix = cloneData(part.absoluteTransform),
          c = part.clone();
        group.appendChild(c);
        resetPosition(c);
        matrix[0][2] -= minX;
        matrix[1][2] -= minY;
        c.relativeTransform = matrix;
      }
      return group;
    }
  }
  const n = copyOf(source);
  stage.appendChild(n);
  resetPosition(n);
  n.name = ROLE_NAMES[role];
  n.x = 0;
  n.y = 0;
  return n;
}
function contain(asset, parent, box, align = 'left', maxScale = Infinity) {
  const n = asset.clone();
  parent.appendChild(n);
  resetPosition(n);
  n.name = ROLE_NAMES.logo;
  const s = Math.min(box.w / n.width, box.h / n.height, maxScale);
  rescaleSafe(n, s);
  n.x = box.x + (align === 'center' ? (box.w - n.width) / 2 : 0);
  n.y = box.y + (box.h - n.height) / 2;
  return n;
}
// Nominal type size of a role asset: live text reports its own sizes, outlined text keeps the sizes measured before outlining.
function sizeOf(n) {
  if (n.type === 'TEXT' || descendants(n).some(t => t.type === 'TEXT')) return fontMetrics(n).max;
  const base = Number(n.getSharedPluginData(DATA_NS, 'outlinedWidth'));
  const max = Number(n.getSharedPluginData(DATA_NS, 'textMax')) || 0;
  return base > 0 ? max * n.width / base : max;
}
function minSizeOf(n) {
  if (n.type === 'TEXT' || descendants(n).some(t => t.type === 'TEXT')) return fontMetrics(n).min;
  return effectiveFont(n) || Number(n.getSharedPluginData(DATA_NS, 'textMin')) || 0;
}
function layout(w, h, side = 'right') {
  const r = w / h,
    B = (x, y, ww, hh) => ({
      x: x * w,
      y: y * h,
      w: ww * w,
      h: hh * h
    });
  let b;
  if (w < 600 && h <= 140 && r >= 2 && r < 4) b = {
    kind: 'Компактный',
    logo: B(.025, .16, .17, .68),
    text: B(.22, .035, .485, .93),
    align: 'center',
    ctaInStack: true,
    cta: B(0, 0, 0, 0),
    visual: B(.73, .04, .255, .92),
    font: h * .18
  };else if (r >= 4) b = {
    kind: 'Полоса',
    logo: B(.025, .16, .12, .68),
    text: B(.17, .1, .39, .8),
    align: 'center',
    ctaInStack: false,
    cta: B(.80, .22, .175, .56),
    visual: B(.57, .02, .21, .96),
    font: h * .26
  };else if (r >= 2.6) b = {
    kind: 'Широкий',
    logo: B(.035, .14, .16, .72),
    text: B(.23, .1, .40, .8),
    align: 'center',
    ctaInStack: true,
    cta: B(0, 0, 0, 0),
    visual: B(.65, .04, .32, .92),
    font: h * .15
  };else if (r >= 1.55) b = {
    kind: 'Горизонталь',
    logo: B(.055, .07, .25, .22),
    text: B(.055, .34, .47, .59),
    align: 'end',
    ctaInStack: true,
    cta: B(0, 0, 0, 0),
    visual: B(.53, .055, .44, .89),
    font: h * .085
  };else if (r >= .88) b = {
    kind: 'Квадрат',
    logo: B(.07, .055, .31, .23),
    text: B(.07, .54, .86, .40),
    align: 'end',
    ctaInStack: true,
    cta: B(0, 0, 0, 0),
    visual: B(.405, .08, .55, .47),
    font: w * .055
  };else if (r >= .4) b = {
    kind: 'Вертикаль',
    logo: B(.08, .045, .40, .14),
    text: B(.08, .62, .84, .32),
    align: 'center',
    ctaInStack: true,
    cta: B(0, 0, 0, 0),
    visual: B(.04, .215, .92, .365),
    font: w * .065
  };else b = {
    kind: 'Скайскрейпер',
    logo: B(.10, .045, .80, .125),
    text: B(.08, .5, .84, .45),
    align: 'start',
    ctaInStack: true,
    cta: B(0, 0, 0, 0),
    visual: B(.025, .21, .95, .26),
    font: w * .1
  };
  if ((b.kind === 'Горизонталь' || b.kind === 'Широкий') && side === 'left') {
    for (const k of ['logo', 'text', 'visual']) b[k].x = w - b[k].x - b[k].w;
    b.variant = 'картинка слева';
  }
  return b;
}
// Alternative compositions of the same format. The engine tries them and keeps the one where the text
// does not cover the main object, reads well and keeps the master's text-to-picture arrangement.
function layoutCandidates(w, h, side = 'auto') {
  const base = layout(w, h, side === 'left' ? 'left' : 'right'),
    B = (x, y, ww, hh) => ({
      x: x * w,
      y: y * h,
      w: ww * w,
      h: hh * h
    }),
    out = [base];
  if ((base.kind === 'Горизонталь' || base.kind === 'Широкий') && side === 'auto') out.push(layout(w, h, 'left'));
  if (base.kind === 'Горизонталь') out.push(Object.assign({}, base, {
    variant: 'текст сверху',
    logo: B(.045, .07, .2, .17),
    text: B(.27, .06, .68, .34),
    align: 'start',
    visual: B(0, .42, 1, .58)
  }));
  if (base.kind === 'Полоса' && side !== 'right') out.push(Object.assign({}, base, {
    variant: 'картинка у логотипа',
    visual: B(.165, .02, .21, .96),
    text: B(.39, .1, .39, .8)
  }));
  if (base.kind === 'Квадрат') {
    out.push(Object.assign({}, base, {
      variant: 'текст сверху',
      logo: B(.07, .055, .31, .2),
      text: B(.07, .27, .86, .32),
      align: 'start',
      visual: B(.2, .6, .75, .37)
    }));
    out.push(Object.assign({}, base, {
      variant: 'текст слева',
      logo: B(.07, .055, .31, .2),
      text: B(.07, .3, .44, .62),
      align: 'end',
      visual: B(.53, .08, .44, .84)
    }));
  }
  if (base.kind === 'Вертикаль') out.push(Object.assign({}, base, {
    variant: 'текст сверху',
    logo: B(.08, .045, .40, .12),
    text: B(.08, .18, .84, .3),
    align: 'start',
    visual: B(0, .5, 1, .5)
  }));
  if (base.kind === 'Скайскрейпер') out.push(Object.assign({}, base, {
    variant: 'текст сверху',
    logo: B(.10, .045, .80, .11),
    text: B(.08, .17, .84, .4),
    align: 'start',
    visual: B(.025, .61, .95, .36)
  }));
  return out;
}
function addFade(parent, w, h, color) {
  const transforms = [[[1, 0, 0], [0, 1, 0]], [[0, 1, 0], [-1, 0, 1]]];
  for (let i = 0; i < 2; i++) {
    const n = figma.createRectangle();
    parent.appendChild(n);
    n.name = 'Мягкие края';
    n.resize(w, h);
    n.fills = [{
      type: 'GRADIENT_LINEAR',
      gradientTransform: transforms[i],
      gradientStops: [{
        position: 0,
        color: Object.assign({}, color, {
          a: 1
        })
      }, {
        position: .12,
        color: Object.assign({}, color, {
          a: 0
        })
      }, {
        position: .88,
        color: Object.assign({}, color, {
          a: 0
        })
      }, {
        position: 1,
        color: Object.assign({}, color, {
          a: 1
        })
      }]
    }];
    n.locked = true;
  }
}
// Place the subject (box in 0–1 of the asset) at the centre of target, without ever uncovering the crop frame.
// With the default 100% zoom the image may grow up to 25% when that is what it takes to reach the target.
// An object taller than its zone is aligned by its top (roofs, heads and labels read best), otherwise centred.
// AI framing may ask to align it by the bottom or keep it centred.
function placeSubject(nw, nh, box, target, center, auto, sh = 0, anchor = 'top') {
  const solve = z => {
    const w = nw * z,
      h = nh * z;
    const tall = sh * h > target.h && anchor !== 'center';
    const want = {
      x: target.x - box.x + target.w / 2 - w * center.x,
      y: !tall ? target.y - box.y + target.h / 2 - h * center.y : anchor === 'bottom' ? target.y - box.y + target.h * .97 - h * (center.y + sh / 2) : target.y - box.y + target.h * .03 - h * (center.y - sh / 2)
    };
    const x = clamp(want.x, Math.min(0, box.w - w), Math.max(0, box.w - w)),
      y = clamp(want.y, Math.min(0, box.h - h), Math.max(0, box.h - h));
    return {
      z,
      x,
      y,
      err: Math.max(Math.abs(x - want.x) / box.w, Math.abs(y - want.y) / box.h)
    };
  };
  let best = solve(1);
  if (!auto || best.err < .015) return best;
  for (let z = 1.025; z <= 1.2501; z += .025) {
    const s = solve(z);
    if (s.err < .015) return s;
    if (s.err < best.err - .01) best = s;
  }
  return best;
}
// Soft transitions from the picture into the flat edge colour wherever the picture ends inside its frame.
function edgeFades(frame, x, y, w, h, c, s) {
  // A gradient ends just before the protected subject, never across its centre.
  const norm = Math.max(2, Math.min(w, h) * .14);
  const lens = s ? [s.x * w, (1 - s.x - s.w) * w, s.y * h, (1 - s.y - s.h) * h] : [norm, norm, norm, norm];
  const [l, r, t, b] = lens.map(v => s ? Math.max(.5, v * .96) : norm);
  const sides = [[x > .5, x, y, l, h, [[1, 0, 0], [0, 1, 0]]], [x + w < frame.width - .5, x + w - r, y, r, h, [[-1, 0, 1], [0, 1, 0]]], [y > .5, x, y, w, t, [[0, 1, 0], [1, 0, 0]]], [y + h < frame.height - .5, x, y + h - b, w, b, [[0, -1, 1], [1, 0, 0]]]];
  for (const [on, rx, ry, rw, rh, tr] of sides) {
    if (!on) continue;
    const rect = figma.createRectangle();
    frame.appendChild(rect);
    rect.name = 'Переход в цвет фона';
    rect.resize(rw, rh);
    rect.x = rx;
    rect.y = ry;
    rect.locked = true;
    const stops = s ? [[0, 1], [.5, 1], [.62, .92], [.78, .5], [.94, .04], [1, 0]] : [[0, 1], [1, 0]];
    rect.fills = [{
      type: 'GRADIENT_LINEAR',
      gradientTransform: tr,
      gradientStops: stops.map(([position, a]) => ({
        position,
        color: Object.assign({}, c, {
          a
        })
      }))
    }];
  }
}

// Where the picture lands inside its frame: scale and offset (frame coordinates). Pure — also used to compare layouts.
function rawVisualGeometry(aw, ah, box, target, options) {
  const base = options.fit === 'contain' ? Math.min(box.w / aw, box.h / ah) : Math.max(box.w / aw, box.h / ah);
  const s = options.subject && !options.focusOverride ? options.subject : null;
  const center = s ? {
    x: s.x + s.w / 2,
    y: s.y + s.h / 2
  } : {
    x: options.focusX / 100,
    y: options.focusY / 100
  };
  const edge = extendOn(options),
    force = options.imageFit === 'extend';
  let scale = base * options.zoom / 100,
    auto = !!s && options.zoom === 100 && options.fit !== 'contain';
  if (options.imageFit === 'width' || options.imageFit === 'height') {
    scale = (options.imageFit === 'width' ? box.w / aw : box.h / ah) * options.zoom / 100;
    const p = placeSubject(aw * scale, ah * scale, box, options.isBackground ? target : Object.assign({}, box), center, false, s ? s.h : 0, options.aiAnchor || 'top');
    return {
      scale,
      x: p.x,
      y: p.y,
      w: aw * scale,
      h: ah * scale
    };
  }
  if (edge && s) {
    const zone = options.isBackground ? target : box,
      bg = !!options.isBackground;
    const fit = Math.min(zone.h * (bg ? .9 : .86) / (s.h * ah), zone.w * (bg ? 1 : .9) / (s.w * aw)) * options.zoom / 100;
    // A background shrinks where the object would be cut by the banner edges or clearly overflows its zone
    // (and would end up under the text); the freed space takes the backdrop colour.
    const cut = s.h * ah * scale > box.h * .94 || s.w * aw * scale > box.w * .94;
    if (!bg || (force || cut || fit < scale * .9) && fit < scale) {
      scale = fit;
      auto = false;
    }
  }
  const p = placeSubject(aw * scale, ah * scale, box, options.isBackground ? target : Object.assign({}, box), center, auto, s ? s.h : 0, options.aiAnchor || 'top');
  return {
    scale: scale * p.z,
    x: p.x,
    y: p.y,
    w: aw * scale * p.z,
    h: ah * scale * p.z
  };
}
// The same resolver drives both the candidate score and the node drawn in Figma.
// Smart Framing. All object rectangles are normalized to the source scene.
// For strips the reference axis is height. For the other families it is width.

const SF_BASE = [80, 39, 47, 63, 70, 86];
function sfFamily(w, h) {
  const r = w / h;
  return r >= 3.4 ? 0 : r >= 1.38 ? 1 : r >= .87 ? 2 : r >= .645 ? 3 : r >= .4 ? 4 : 5;
}
function sfClean(value) {
  const a = record(value) ? value : {},
    p = Array.isArray(a.profiles) ? a.profiles : [];
  const profiles = SF_BASE.map((fallback, i) => {
    const v = record(p[i]) ? p[i] : {};
    const read = (x, d, lo, hi) => typeof x === 'number' && Number.isFinite(x) ? clamp(Math.round(x), lo, hi) : d;
    return {
      fixed: v.fixed === true,
      size: read(v.size, fallback, 15, 96),
      x: read(v.x, 0, -36, 36),
      y: read(v.y, 0, -36, 36)
    };
  });
  return {
    mode: adMode(a.mode),
    spare: a.spare !== false,
    enabled: a.enabled !== false,
    core: validSubject(a.core),
    profiles
  };
}
function sfActive(o) {
  var _o$framing;
  return !!((_o$framing = o.framing) !== null && _o$framing !== void 0 && _o$framing.enabled && o.subject && !o.preserveMaster && canProtect(o) && o.fit !== 'contain');
}
function sfAim(o, w, h) {
  const i = sfFamily(w, h),
    p = o.framing.profiles[i];
  return {
    p,
    band: i === 0,
    dim: i === 0 ? h : w
  };
}
const UNIT = {
  x: 0,
  y: 0,
  w: 1,
  h: 1
};
const AD_MODES = {
  auto: 'Авто',
  scene: 'Сюжет',
  object: 'Предмет',
  portrait: 'Персонаж',
  photo: 'Фотофон',
  classic: 'Профиль 2.1'
};
function adMode(v) {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(AD_MODES, v) ? v : 'auto';
}
function adColors(a) {
  return Array.isArray(a) && (a.length === 4 || a.length === 40) && a.every(k => !!hexOrUndef(k)) ? a.slice() : undefined;
}
function adType(o, aw, ah) {
  var _o$framing2;
  const mode = adMode((_o$framing2 = o.framing) === null || _o$framing2 === void 0 ? void 0 : _o$framing2.mode);
  if (mode !== 'auto') return mode;
  if (!o.isBackground) return 'object';
  const s = o.subject,
    a = o.context || s;
  if (a.w >= .59 && aw * a.w > 1.16 * ah * a.h && s.w >= .39) return 'scene';
  if (a.h > s.h * 1.35 && s.w < .46) return 'portrait';
  if (o.edge) return 'object';
  if (s.w > .55 || s.h > .68 || aw / ah > 1.17 && s.w > .40) return 'photo';
  return 'object';
}
// Only extend from a single full-bleed photographic paint. Never unclip the
// source document, groups, other text or decorations outside the artwork.
function adSpare(n) {
  if (n.type !== 'FRAME' || n.name !== 'Фон · сцена мастера' || !n.clipsContent) return UNIT;
  const b = n.absoluteBoundingBox;
  if (!b || !b.width || !b.height) return UNIT;
  const choices = [];
  for (const leaf of descendants(n, 3000)) {
    var _p$opacity5;
    if (leaf.type !== 'RECTANGLE' || !Array.isArray(leaf.fills) || leaf.cornerRadius || leaf.isMask || leaf.opacity < .995) continue;
    const fills = leaf.fills.filter(p => p.visible !== false);
    if (fills.length !== 1) continue;
    const p = fills[0];
    if (p.type !== 'IMAGE' || p.blendMode && p.blendMode !== 'NORMAL' || !['FILL', 'CROP'].includes(p.scaleMode) || !p.imageHash || ((_p$opacity5 = p.opacity) !== null && _p$opacity5 !== void 0 ? _p$opacity5 : 1) < .995) continue;
    const a = leaf.absoluteBoundingBox;
    if (!a || a.x > b.x + .1 || a.y > b.y + .1 || a.x + a.width < b.x + b.width - .1 || a.y + a.height < b.y + b.height - .1) continue;
    let ok = true;
    for (let t = leaf; t && t !== n; t = t.parent) {
      if ('rotation' in t && Math.abs(t.rotation) > .001 || 'opacity' in t && t.opacity < .995 || 'isMask' in t && t.isMask || 'blendMode' in t && !['NORMAL', 'PASS_THROUGH'].includes(t.blendMode) || 'children' in t && t.children.some(c => 'isMask' in c && c.isMask)) {
        ok = false;
        break;
      }
    }
    const tr = leaf.absoluteTransform;
    if (!ok || tr[0][0] < .999 || tr[1][1] < .999) continue;
    const box = {
      x: (a.x - b.x) / b.width,
      y: (a.y - b.y) / b.height,
      w: a.width / b.width,
      h: a.height / b.height
    };
    if (p.scaleMode === 'CROP') {
      const m = p.imageTransform;
      if (!m || Math.abs(m[0][1]) > .00001 || Math.abs(m[1][0]) > .00001) continue;
      const sx = m[0][0],
        sy = m[1][1],
        tx = m[0][2],
        ty = m[1][2];
      if (!(sx > .01 && sy > .01 && tx >= -.001 && ty >= -.001 && sx + tx <= 1.001 && sy + ty <= 1.001)) continue;
      const outer = {
        x: box.x - tx * box.w / sx,
        y: box.y - ty * box.h / sy,
        w: box.w / sx,
        h: box.h / sy
      };
      if (outer.x > .001 || outer.y > .001 || outer.x + outer.w < .999 || outer.y + outer.h < .999) continue;
      choices.push({
        box: outer,
        paint: Object.assign({}, p, {
          imageTransform: [[1, 0, 0], [0, 1, 0]]
        })
      });
    } else choices.push({
      box,
      paint: p
    });
  }
  if (choices.length !== 1) return UNIT;
  const {
    box,
    paint
  } = choices[0];
  if (box.w > 4 || box.h > 4 || box.w <= 1.005 && box.h <= 1.005) return UNIT;
  // In a plain photo scene a single continuous paint avoids a hairline
  // caused by the edge of a second, clipped copy at fractional positions.
  const source = n.children[0];
  const plain = t => {
    if ('effects' in t && t.effects.some(e => e.visible !== false) || 'strokes' in t && t.strokes.length) return false;
    if (t.type === 'RECTANGLE') return true;
    if (!('children' in t)) return false;
    const visible = t.children.filter(c => c.visible && c.opacity > 0 && !(c.type === 'FRAME' && !c.children.length && !c.effects.length && !c.strokes.length && Array.isArray(c.fills) && !c.fills.length));
    return visible.length === 1 && plain(visible[0]);
  };
  const simple = source && plain(source);
  let spare = null;
  try {
    spare = figma.createRectangle();
    n.insertChild(0, spare);
    spare.name = 'Запас исходной фотографии';
    spare.resize(b.width * box.w, b.height * box.h);
    spare.x = box.x * b.width;
    spare.y = box.y * b.height;
    spare.fills = [paint];
    spare.locked = true;
    n.clipsContent = false;
    if (simple) source.visible = false;else if ('clipsContent' in source) source.clipsContent = true;
    return box;
  } catch (_e) {
    if (spare && !spare.removed) spare.remove();
    return UNIT;
  }
}
function adMix(a, b, t) {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t
  };
}
function adFill(o, frame) {
  var _qaSolid;
  if (o.fillColor === 'custom' || o.edge) return rgb(edgeHex(o));
  const title = frame.children.find(t => t.name === ROLE_NAMES.headline);
  const c = title && ((_qaSolid = qaSolid(title)) === null || _qaSolid === void 0 ? void 0 : _qaSolid.ink);
  const light = c ? c[0] * .213 + c[1] * .715 + c[2] * .072 > 145 : luminance(rgb(o.background)) < .32;
  const tone = light ? o.shade : o.tint;
  if (!tone) return rgb(edgeHex(o));
  const base = rgb(tone);
  return light && luminance(base) > .16 ? adMix(base, {
    r: 0,
    g: 0,
    b: 0
  }, .55) : base;
}
// Each fade runs from the outer canvas edge inward. Start at the scene's
// deepest shade, meet a separate sampled colour, then blend into the photo.
// Each edge has nine samples. Project them into the visible window after
// scaling, then taper the field both toward the photo and toward the margin.
function edgeField(rims, side, origin, span, extent, c) {
  const stops = [];
  for (let k = 0; k <= 8; k++) {
    const f = clamp((extent * k / 8 - origin) / span, 0, 1) * 8,
      i = Math.floor(f),
      p = 4 + side * 9;
    const a = rgb(rims[p + i]),
      b = rgb(rims[p + Math.min(i + 1, 8)]);
    const tone = adMix(c, adMix(a, b, f - i), .91);
    stops.push({
      position: k / 8,
      color: Object.assign({}, tone, {
        a: 1
      })
    });
  }
  return stops;
}
function blendSide(crop, im, rims, side, depth, t, c, tr) {
  const vertical = side < 2,
    W = crop.width,
    H = crop.height;
  const w = vertical ? depth : W,
    h = vertical ? H : depth;
  let group = null;
  try {
    group = figma.createFrame();
    crop.appendChild(group);
    group.fills = [];
    group.resize(w, h);
    group.x = side === 1 ? W - w : 0;
    group.y = side === 3 ? H - h : 0;
    group.name = 'Продолжение фона · ' + ['слева', 'справа', 'сверху', 'снизу'][side];
    const rect = (name, transform, stops) => {
      const n = figma.createRectangle();
      group.appendChild(n);
      n.name = name;
      n.resize(w, h);
      n.x = 0;
      n.y = 0;
      n.fills = [{
        type: 'GRADIENT_LINEAR',
        gradientTransform: transform,
        gradientStops: stops
      }];
      return n;
    };
    const stop = (position, a) => ({
      position,
      color: Object.assign({}, c, {
        a
      })
    });
    const mask = rect('Переход к фотографии', tr, [stop(0, 1), stop(t, 1), stop(t + (1 - t) * .58, .34), stop(1, 0)]);
    mask.isMask = true;
    mask.maskType = 'ALPHA';
    rect('Цвета края', vertical ? [[0, 1, 0], [1, 0, 0]] : [[1, 0, 0], [0, 1, 0]], edgeField(rims, side, vertical ? im.y : im.x, vertical ? im.h : im.w, vertical ? H : W, c));
    rect('Смягчение края', tr, [stop(0, .98), stop(t * .32, .88), stop(t * .78, .20), stop(t, 0), stop(1, 0)]);
    group.locked = true;
    return true;
  } catch (_err) {
    if (group && !group.removed) group.remove();
    return false;
  }
}
function adEdges(crop, im, obj, o, c) {
  let blended = false;
  const W = crop.width,
    H = crop.height,
    mc = Math.min(im.w, im.h),
    left = im.x,
    right = im.x + im.w,
    top = im.y,
    bottom = im.y + im.h;
  const sides = [left, W - right, top, H - bottom],
    room = [obj.x - left, right - obj.x - obj.w, obj.y - top, bottom - obj.y - obj.h];
  const tr = [[[1, 0, 0], [0, 1, 0]], [[-1, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0]], [[0, -1, 1], [1, 0, 0]]];
  for (let i = 0; i < 4; i++) {
    var _o$rims;
    const gap = sides[i];
    if (gap <= .5) continue;
    const feather = Math.max(.1, Math.min(room[i] * .78, mc * .15, Math.min(W, H) * .25));
    const depth = gap + feather,
      t = gap / depth;
    if (o.blendEdges !== false && o.fillColor !== 'custom' && !o.edge && ((_o$rims = o.rims) === null || _o$rims === void 0 ? void 0 : _o$rims.length) === 40 && gap > 3 && feather > 1 && blendSide(crop, im, o.rims, i, depth, t, c, tr[i])) {
      blended = true;
      continue;
    }
    const sample = o.fillColor === 'custom' || o.edge || !o.rims ? c : rgb(o.rims[i]);
    const rim = adMix(c, sample, .6);
    const rect = figma.createRectangle();
    crop.appendChild(rect);
    rect.name = 'Фон · ' + ['слева', 'справа', 'сверху', 'снизу'][i];
    rect.resize(i < 2 ? depth : W, i < 2 ? H : depth);
    rect.x = i === 1 ? W - depth : 0;
    rect.y = i === 3 ? H - depth : 0;
    rect.fills = [{
      type: 'GRADIENT_LINEAR',
      gradientTransform: tr[i],
      gradientStops: [{
        position: 0,
        color: Object.assign({}, c, {
          a: 1
        })
      }, {
        position: t * .42,
        color: Object.assign({}, c, {
          a: 1
        })
      }, {
        position: t,
        color: Object.assign({}, rim, {
          a: 1
        })
      }, {
        position: t + (1 - t) * .48,
        color: Object.assign({}, rim, {
          a: .38
        })
      }, {
        position: 1,
        color: Object.assign({}, sample, {
          a: 0
        })
      }]
    }];
    rect.locked = true;
  }
  return blended;
}
function sfPlace(frame, b, w, h, o) {
  var _o$framing3, _o$framing4, _o$rims2;
  const crop = frame.children.find(n => n.name === 'Изображение · кадрирование');
  if (!crop || crop.type !== 'FRAME' || !sfActive(o) || !crop.children.length) return null;
  const n = crop.children[0],
    s = o.subject,
    a = o.context || s;
  const W = crop.width,
    H = crop.height,
    ax = crop.x,
    ay = crop.y;
  const {
    p,
    band,
    dim
  } = sfAim(o, w, h);
  const aw = n.width,
    ah = n.height,
    sw = aw * s.w,
    sh = ah * s.h;
  if (sw <= 0 || sh <= 0) return null;
  const rules = platformRules(o.platforms, w, h),
    inset = Math.min(w, h) * .034;
  const x0 = inset,
    x1 = W - inset,
    y0 = Math.max(inset, h * rules.safeTop - ay + inset),
    y1 = Math.min(H - inset, h * (1 - rules.safeBottom) - ay - inset);
  if (x1 <= x0 || y1 <= y0) return null;
  const goal = p.size * .01 * dim / (band ? sh : sw),
    limit = Math.min((x1 - x0) / sw, (y1 - y0) / sh),
    cap = Math.min(goal, limit);
  const kind = adType(o, aw, ah),
    modern = kind !== 'classic' && !!o.isBackground;
  const grow = modern && !o.lockSize && !p.fixed && (kind === 'scene' || kind === 'photo');
  const ext = modern && (kind === 'scene' || kind === 'photo') && ((_o$framing3 = o.framing) === null || _o$framing3 === void 0 ? void 0 : _o$framing3.spare) !== false ? adSpare(n) : UNIT;
  const target = band ? .6 : kind === 'photo' ? 1 : .93;
  const cover = Math.max(W / (aw * ext.w), H / (ah * ext.h));
  const maxK = grow ? Math.min(limit, goal * (band ? 1.18 : kind === 'photo' ? 2.15 : 1.75), Math.max(goal, cover * 1.04)) : cap;
  const factors = [1, .93, .84, .73, .60, .46, .32];
  const scales = factors.map(v => cap * v);
  if (maxK > cap + .00001) {
    for (const z of [1.08 * cap, 1.18 * cap, 1.28 * cap, 1.42 * cap, 1.56 * cap, cover * target, cover, maxK]) {
      if (z <= maxK && z > cap && !scales.some(t => Math.abs(t - z) < .001 * cap)) scales.push(z);
    }
  }
  const free = [];
  for (const k of QA_ROLES) {
    const c = frame.children.find(t => t.name === ROLE_NAMES[k]),
      r = c && relBox(c, frame);
    if (!r) continue;
    const g = Math.min(w, h) * .018;
    free.push({
      x: r.x - ax - g,
      y: r.y - ay - g,
      w: r.w + g * 2,
      h: r.h + g * 2
    });
  }
  const tx = b.visual.x - ax + b.visual.w * .5,
    ty = b.visual.y - ay + b.visual.h * .5;
  const extraHeadroom = kind === 'portrait' && ((_o$framing4 = o.framing) === null || _o$framing4 === void 0 ? void 0 : _o$framing4.mode) === 'portrait' && !p.y ? Math.min(h * .035, Math.max(0, s.y - a.y) * ah * cap * .25) : 0;
  const baseX = tx + p.x * w / 100,
    baseY = ty + p.y * h / 100 + extraHeadroom;
  const bounds = {
    x: 0,
    y: 0,
    w: W,
    h: H
  };
  let best = Infinity,
    win = {
      x: 0,
      y: 0,
      k: cap
    };
  // Try the requested size first. Use free edges of actual laid-out labels as
  // anchors so a short headline can give room back to the picture.
  for (const k of scales) {
    const iw = aw * k,
      ih = ah * k,
      bw = sw * k,
      bh = sh * k;
    const offsetX = iw * (s.x + s.w / 2),
      offsetY = ih * (s.y + s.h / 2);
    const xa = x0 + bw / 2,
      xb = x1 - bw / 2,
      ya = y0 + bh / 2,
      yb = y1 - bh / 2;
    const xs = [baseX, offsetX, W - iw + offsetX, W / 2, xa, xb],
      ys = [baseY, offsetY, H - ih + offsetY, H / 2, ya, yb];
    if (grow) {
      xs.push(offsetX - ext.x * iw, W + offsetX - (ext.x + ext.w) * iw);
      ys.push(offsetY - ext.y * ih, H + offsetY - (ext.y + ext.h) * ih);
    }
    for (const z of free) {
      xs.push(z.x - bw / 2, z.x + z.w + bw / 2);
      ys.push(z.y - bh / 2, z.y + z.h + bh / 2);
    }
    const uniq = (v, lo, hi) => [...new Set(v.map(t => clamp(t, lo, hi)))];
    const xx = uniq(xs, xa, xb),
      yy = uniq(ys, ya, yb);
    for (const cx of xx) for (const cy of yy) {
      const x = cx - offsetX,
        y = cy - offsetY;
      const obj = {
        x: cx - bw / 2,
        y: cy - bh / 2,
        w: bw,
        h: bh
      };
      const near = {
        x: x + iw * a.x,
        y: y + ih * a.y,
        w: iw * a.w,
        h: ih * a.h
      };
      const dx = (cx - baseX) / W,
        dy = (cy - baseY) / H;
      const pad = 1 - overlap(bounds, {
        x: x + ext.x * iw,
        y: y + ext.y * ih,
        w: iw * ext.w,
        h: ih * ext.h
      }) / (W * H);
      const lost = 1 - overlap(bounds, near) / Math.max(.0001, area(near));
      const seam = (x > .5 && s.x < .065 ? 1 : 0) + (x + iw < W - .5 && s.x + s.w > .935 ? 1 : 0) + (y > .5 && s.y < .065 ? 1 : 0) + (y + ih < H - .5 && s.y + s.h > .935 ? 1 : 0);
      const scaleCost = k <= goal ? (1 - k / goal) * (o.lockSize ? 14 : 5) : Math.log(k / goal) * (band ? .42 : 1.05);
      const coverageCost = grow ? pad * (band ? 1.2 : 1.85) + Math.max(0, target - 1 + pad) * (band ? 1.8 : 6.5) : pad * (band ? .65 : 2.4);
      let cost = scaleCost + dx * dx * (p.x ? 58 : 15) + dy * dy * (p.y ? 58 : 15) + coverageCost + lost * (grow ? .61 : .85) + seam * .85;
      // If the original scene runs out at a side, try to put that cut on
      // the canvas boundary instead of blurring a subject in mid-frame.
      if (modern && o.blendEdges && kind === 'scene' && !p.x && ext === UNIT && W > iw) {
        if (a.x + a.w > .975 && a.x > .06 && x + iw < W - .5) cost += 1.55;
        if (a.x < .025 && a.x + a.w < .94 && x > .5) cost += 1.55;
      }
      if (cost >= best) continue;
      for (const z of free) {
        const cov = overlap(z, obj) / Math.max(.001, Math.min(area(obj), area(z)));
        if (cov > .0001) cost += 7 + cov * 25;
        if (cost >= best) break;
      }
      if (cost < best) {
        best = cost;
        win = {
          x,
          y,
          k
        };
      }
    }
    if (!grow && (1 - k / goal) * 5 > best) break;
  }
  for (const c of crop.children.slice(1)) c.remove();
  rescaleSafe(n, win.k);
  n.x = win.x;
  n.y = win.y;
  const color = modern && (kind === 'scene' || kind === 'photo') ? adFill(o, frame) : rgb(edgeHex(o));
  const im = {
    x: n.x + ext.x * n.width,
    y: n.y + ext.y * n.height,
    w: ext.w * n.width,
    h: ext.h * n.height
  };
  crop.fills = [{
    type: 'SOLID',
    color
  }];
  let blended = false;
  if (modern && (kind === 'scene' || kind === 'photo' || o.blendEdges && ((_o$rims2 = o.rims) === null || _o$rims2 === void 0 ? void 0 : _o$rims2.length) === 40 && !o.edge)) blended = adEdges(crop, im, {
    x: n.x + s.x * n.width,
    y: n.y + s.y * n.height,
    w: n.width * s.w,
    h: n.height * s.h
  }, o, color);else edgeFades(crop, n.x, n.y, n.width, n.height, color, s);
  const ratio = overlap(bounds, im) / (W * H);
  crop.setSharedPluginData(DATA_NS, 'adInfo', JSON.stringify({
    kind,
    ratio,
    blended,
    spare: ext !== UNIT,
    auto: grow
  }));
  crop.setSharedPluginData(DATA_NS, 'sfCost', String(best));
  crop.setSharedPluginData(DATA_NS, 'autoFit', '');
  return (u, v) => ({
    x: ax + n.x + u * n.width,
    y: ay + n.y + v * n.height
  });
}
function sfReview(frame, o, map, qa, issues) {
  const crop = frame.children.find(n => n.name === 'Изображение · кадрирование');
  if (!crop || !map || !o.subject || !crop.getSharedPluginData(DATA_NS, 'sfCost')) return;
  const box = qaBox(o.subject, map),
    {
      p,
      band,
      dim
    } = sfAim(o, frame.width, frame.height);
  const actual = Math.round(100 * (band ? box.h : box.w) / dim);
  const meta = JSON.parse(crop.getSharedPluginData(DATA_NS, 'adInfo') || '{}');
  qa.adjustments.push('Smart Framing · ' + AD_MODES[adMode(meta.kind)] + ' · ' + (band ? 'высота ' : 'ширина ') + actual + '%' + (meta.auto ? ' · авто' : ' · запрос ' + p.size + '%'));
  if (o.lockSize && Math.abs(actual - p.size) > 1) issues.push({
    level: 'warning',
    code: 'lock',
    text: 'Запрошено ' + p.size + '%, получилось ' + actual + '%. Учтены поля и текст.'
  });else if (actual < p.size * .72) issues.push({
    level: 'warning',
    code: 'subject-small',
    text: 'Крупность ограничена свободным местом. Уточните рамку или поменяйте схему.'
  });
  if (o.isBackground && Number.isFinite(meta.ratio)) {
    qa.coverage = Math.round(100 * meta.ratio);
    if (meta.blended) qa.adjustments.push('Плавное продолжение фона');
    qa.adjustments.push('Фото ' + qa.coverage + '%' + (meta.spare ? ' · с запасом оригинала' : ''));
    if (qa.coverage < 85 && !band && !o.edge) issues.push({
      level: 'warning',
      code: 'padding',
      text: 'Фото покрывает ' + qa.coverage + '% баннера. Проверьте переходы или добавьте мастер нужной ориентации.'
    });
    if (band && qa.coverage < 45 && !o.edge) issues.push({
      level: 'warning',
      code: 'padding',
      text: 'Большая часть полосы заполнена фоном. Проверьте края изображения.'
    });
  }
}
function canProtect(o) {
  return o.protect !== false && o.zoom === 100 && !o.focusOverride && !o.subjectGuessed && (o.imageFit === 'auto' || o.imageFit === 'extend' || !o.imageFit) && o.extend !== false;
}
function initialVisualGeometry(aw, ah, box, target, o) {
  const wanted = rawVisualGeometry(aw, ah, box, target, o);
  const s = o.subject,
    pad = extendOn(o);
  if (!s || !canProtect(o)) return Object.assign({}, wanted, {
    pad,
    autoFit: false
  });
  const subject = g => ({
    x: box.x + g.x + g.w * s.x,
    y: box.y + g.y + g.h * s.y,
    w: g.w * s.w,
    h: g.h * s.h
  });
  const visible = g => overlap(subject(g), box) / Math.max(.0001, area(subject(g)));
  const targetShare = g => overlap(subject(g), target) / Math.max(.0001, area(subject(g)));
  if (visible(wanted) >= .999 && (!o.isBackground || targetShare(wanted) >= .88)) return Object.assign({}, wanted, {
    pad,
    autoFit: false
  });
  const fit = rawVisualGeometry(aw, ah, box, target, Object.assign({}, o, {
    imageFit: 'extend'
  }));
  // The fill may continue outside the source. Align the subject, not the
  // image edges, with the reserved slot (notably compact and strip formats).
  if (o.isBackground && fit.w * s.w <= target.w + 1 && fit.h * s.h <= target.h + 1) {
    fit.x = target.x - box.x + (target.w - fit.w * s.w) * .5 - s.x * fit.w;
    fit.y = target.y - box.y + (target.h - fit.h * s.h) * .5 - s.y * fit.h;
  }
  if (visible(fit) > visible(wanted) + .0001 || visible(fit) >= .999 && targetShare(fit) > targetShare(wanted) + .05) return Object.assign({}, fit, {
    pad: true,
    autoFit: !pad
  });
  return Object.assign({}, wanted, {
    pad,
    autoFit: false
  });
}
// A subject touching the edge of its photo leaves no space for a fade.
// Pin that edge when it is already close to the outside of the banner.
function visualGeometry(aw, ah, box, target, o) {
  const g = initialVisualGeometry(aw, ah, box, target, o),
    s = o.subject;
  if (!s || !g.pad || !o.isBackground || !canProtect(o)) return g;
  const snap = (p, size, total, start, len, slot, span) => {
    const end = total - size - p;
    const candidate = start < .05 && p > 0 && p < total * .25 && slot < total * .14 ? 0 : start + len > .95 && end > 0 && end < total * .25 && slot + span > total * .86 ? total - size : p;
    const left = candidate + start * size,
      right = left + len * size;
    return left >= 0 && right <= total && left >= slot - .09 * total && right <= slot + span + .09 * total ? candidate : p;
  };
  return Object.assign({}, g, {
    x: snap(g.x, g.w, box.w, s.x, s.w, target.x - box.x, target.w),
    y: snap(g.y, g.h, box.h, s.y, s.h, target.y - box.y, target.h)
  });
}
function saveOutlineSize(n, source) {
  const f = fontMetrics(source);
  if (f.min > 0 && n.width > 0) {
    n.setSharedPluginData(DATA_NS, 'textMin', String(f.min));
    n.setSharedPluginData(DATA_NS, 'textMax', String(f.max));
    n.setSharedPluginData(DATA_NS, 'outlinedWidth', String(n.width));
  }
}
function effectiveFont(n) {
  const live = fontMetrics(n).min;
  if (live) return live;
  const w = Number(n.getSharedPluginData(DATA_NS, 'outlinedWidth'));
  return w > 0 ? Number(n.getSharedPluginData(DATA_NS, 'textMin')) * n.width / w : 0;
}
function buttonMinHeight(n, o) {
  const fs = effectiveFont(n);
  return o.enforceMinFont && fs > 0 ? n.height * o.minFont / fs : 0;
}
function compactButton(n, maxWidth, min) {
  // Only reduce horizontal padding for a single, editable label on a plain frame.
  if (n.type !== 'FRAME' || n.children.length !== 1 || n.children[0].type !== 'TEXT' || Math.abs(n.rotation) > .01) return;
  const label = n.children[0],
    fs = fontMetrics(label).min;
  if (!fs || n.width * min / fs <= maxWidth || label.textAutoResize !== 'WIDTH_AND_HEIGHT') return;
  const pad = fs * .75,
    width = label.width + 2 * pad;
  if (width >= n.width) return;
  const h = n.height;
  if (n.layoutMode === 'NONE') {
    const a = label.constraints;
    label.constraints = {
      horizontal: 'MIN',
      vertical: 'MIN'
    };
    n.resizeWithoutConstraints(width, h);
    label.x = pad;
    label.constraints = a;
  } else if (n.layoutMode === 'HORIZONTAL' && label.layoutGrow === 0) {
    n.paddingLeft = pad;
    n.paddingRight = pad;
    n.primaryAxisSizingMode = 'AUTO';
  }
}
function fitStrip(b, assets, o, w, h) {
  if (!assets.cta || !o.enforceMinFont || b.kind !== 'Полоса' || b.ctaInStack) return b;
  const fs = effectiveFont(assets.cta);
  if (!fs) return b;
  const cta = assets.cta;
  const canTrim = cta.type === 'FRAME' && cta.children.length === 1 && cta.children[0].type === 'TEXT' && cta.children[0].textAutoResize === 'WIDTH_AND_HEIGHT';
  const need = canTrim ? Math.min(cta.width, cta.children[0].width + fs * 1.5) : cta.width;
  const goal = Math.min(w * .32, Math.max(b.cta.w, need * o.minFont / fs));
  const d = goal - b.cta.w;
  const vh = Math.min(h * .89, Math.max(b.cta.h, assets.cta.height * o.minFont / fs));
  const visualFirst = b.visual.x < b.text.x,
    first = visualFirst ? b.visual : b.text,
    last = visualFirst ? b.text : b.visual;
  const vw = Math.max(.105 * w, b.visual.w - d * .56),
    tw = b.text.w - d + (b.visual.w - vw);
  const n1 = Object.assign({}, first, {
      w: visualFirst ? vw : tw
    }),
    n2 = Object.assign({}, last, {
      x: n1.x + n1.w + (last.x - first.x - first.w),
      w: visualFirst ? tw : vw
    });
  const txt = visualFirst ? n2 : n1;
  if (h < 85) {
    txt.y = h * .04;
    txt.h = h * .92;
  }
  return Object.assign({}, b, {
    text: txt,
    visual: visualFirst ? n1 : n2,
    cta: {
      x: b.cta.x - d,
      y: (h - vh) / 2,
      w: goal,
      h: vh
    }
  });
}
function visualInto(asset, parent, box, target, options, color, defer = false) {
  const frame = figma.createFrame();
  parent.appendChild(frame);
  frame.name = 'Изображение · кадрирование';
  frame.resize(box.w, box.h);
  frame.x = box.x;
  frame.y = box.y;
  frame.clipsContent = true;
  frame.fills = [];
  const n = asset.clone();
  frame.appendChild(n);
  resetPosition(n);
  // A picture whose edges are one flat colour (object shot on a plain backdrop) can be smaller than its frame:
  // the rest is filled with that colour, so the whole object fits narrow formats instead of being cut.
  if (defer) {
    n.x = 0;
    n.y = 0;
    return {
      frame,
      map: (u, v) => ({
        x: box.x + u * n.width,
        y: box.y + v * n.height
      })
    };
  }
  const g = visualGeometry(n.width, n.height, box, target, options);
  const edge = g.pad ? rgb(edgeHex(options)) : null;
  if (g.autoFit) frame.setSharedPluginData(DATA_NS, 'autoFit', '1');
  rescaleSafe(n, g.scale);
  n.x = g.x;
  n.y = g.y;
  const p = g;
  if (edge) {
    frame.fills = [{
      type: 'SOLID',
      color: edge
    }];
    edgeFades(frame, p.x, p.y, n.width, n.height, edge, options.isBackground && canProtect(options) ? options.subject : null);
  } else if (options.fade && !options.isBackground) addFade(frame, box.w, box.h, color);
  return {
    frame,
    map: (u, v) => ({
      x: box.x + p.x + u * n.width,
      y: box.y + p.y + v * n.height
    })
  };
}
const area = b => Math.max(0, b.w) * Math.max(0, b.h);
const overlap = (a, b) => area({
  x: 0,
  y: 0,
  w: Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x),
  h: Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
});
// Score each candidate composition without building it: lower is better.
function scoreLayout(b, index, asset, options, m, w, h) {
  let padded = false,
    subj = null,
    map = null;
  if (asset) {
    const box = options.isBackground ? {
        x: 0,
        y: 0,
        w,
        h
      } : b.visual,
      o = options.isBackground ? Object.assign({}, options, {
        fit: 'cover'
      }) : options,
      g = visualGeometry(asset.width, asset.height, box, b.visual, o);
    padded = g.pad;
    map = (u, v) => ({
      x: box.x + g.x + u * g.w,
      y: box.y + g.y + v * g.h
    });
    const s = options.subject && !options.focusOverride ? options.subject : null;
    if (s) {
      const a = map(s.x, s.y),
        c = map(s.x + s.w, s.y + s.h);
      subj = {
        x: a.x,
        y: a.y,
        w: c.x - a.x,
        h: c.y - a.y
      };
    } else if (!options.isBackground) subj = Object.assign({}, b.visual);
  }
  const text = b.text,
    frameBox = {
      x: 0,
      y: 0,
      w,
      h
    };
  const cut = subj && area(subj) > 0 ? Math.max(0, 1 - overlap(subj, frameBox) / area(subj)) : 0;
  // 1. The object must stay clear: share of the visible object covered by text, button and logo.
  let cover = 0;
  if (subj) {
    const vis = Math.max(1, overlap(subj, frameBox));
    cover = (overlap(subj, text) + (b.ctaInStack ? 0 : overlap(subj, b.cta)) + .5 * overlap(subj, b.logo)) / vis;
  }
  // 2. Readability: share of the text zone where the background would not give 3:1 contrast.
  let bad = 0;
  const g = options.luma;
  if (g && map && options.isBackground && m.textLum !== null) {
    const N = Math.round(Math.sqrt(g.length)),
      o = map(0, 0),
      e = map(1, 1);
    let n = 0;
    for (let yy = 0; yy < 6; yy++) for (let xx = 0; xx < 8; xx++) {
      const px = text.x + text.w * (xx + .5) / 8,
        py = text.y + text.h * (yy + .5) / 6,
        u = (px - o.x) / (e.x - o.x),
        v = (py - o.y) / (e.y - o.y);
      const out = u < 0 || u > 1 || v < 0 || v > 1;
      if (out && !padded) continue;
      const L = out ? luminance(rgb(edgeHex(options))) : g[Math.min(N - 1, Math.floor(v * N)) * N + Math.min(N - 1, Math.floor(u * N))],
        r = (Math.max(L, m.textLum) + .05) / (Math.min(L, m.textLum) + .05);
      n++;
      if (r < 3) bad++;
    }
    bad = n ? bad / n : 0;
  }
  // 3. Same arrangement as the master: direction from the picture's object to the text block.
  let prior = 0;
  const ms = options.subject && !options.focusOverride ? options.isBackground ? options.subject : m.visualBox ? {
    x: m.visualBox.x + options.subject.x * m.visualBox.w,
    y: m.visualBox.y + options.subject.y * m.visualBox.h,
    w: options.subject.w * m.visualBox.w,
    h: options.subject.h * m.visualBox.h
  } : null : options.isBackground ? null : m.visualBox;
  if (m.textBox && ms && subj) {
    const dx = m.textBox.x + m.textBox.w / 2 - (ms.x + ms.w / 2),
      dy = m.textBox.y + m.textBox.h / 2 - (ms.y + ms.h / 2),
      cx = (text.x + text.w / 2 - subj.x - subj.w / 2) / w,
      cy = (text.y + text.h / 2 - subj.y - subj.h / 2) / h;
    const l = Math.hypot(dx, dy) * Math.hypot(cx, cy);
    if (l > 1e-6) prior = (1 - (dx * cx + dy * cy) / l) / 2;
  }
  // 4. Calm background under the text: detail and edges of the picture (columns, textures) make text hard to read.
  let busy = 0;
  const bz = options.busy;
  if (bz && map && options.isBackground) {
    const N = Math.round(Math.sqrt(bz.length)),
      o = map(0, 0),
      e = map(1, 1);
    let n = 0,
      sum = 0;
    for (let yy = 0; yy < 6; yy++) for (let xx = 0; xx < 8; xx++) {
      const px = text.x + text.w * (xx + .5) / 8,
        py = text.y + text.h * (yy + .5) / 6,
        u = (px - o.x) / (e.x - o.x),
        v = (py - o.y) / (e.y - o.y);
      n++;
      if (u < 0 || u > 1 || v < 0 || v > 1) continue;
      sum += bz[Math.min(N - 1, Math.floor(v * N)) * N + Math.min(N - 1, Math.floor(u * N))];
    }
    busy = n ? sum / n : 0;
  }
  // 5. A larger object is better, all else equal.
  const big = subj ? Math.min(1, overlap(subj, frameBox) / (w * h)) : 0;
  return {
    score: 30 * cut + 10 * cover + 1.5 * bad + 2.5 * busy + prior + .15 * index - .6 * big,
    cover,
    bad,
    prior,
    busy
  };
}
// Where the text block sits in a layout: top / bottom / left / right (by its centre).
function textSide(b, w, h) {
  const cx = (b.text.x + b.text.w / 2) / w,
    cy = (b.text.y + b.text.h / 2) / h;
  return {
    v: cy < .45 ? 'top' : cy > .55 ? 'bottom' : 'middle',
    hz: cx < .45 ? 'left' : cx > .55 ? 'right' : 'center'
  };
}
// No logo in the master: the text column takes over the empty logo slot next to or above it.
function withoutLogoSlot(b, w, h) {
  const l = b.logo,
    t = Object.assign({}, b.text);
  if (l.x + l.w <= t.x + 1 && t.x - (l.x + l.w) <= w * .06 && l.y < t.y + t.h && t.y < l.y + l.h) {
    t.w += t.x - l.x;
    t.x = l.x;
  } else if (l.y + l.h <= t.y + 1 && t.y - (l.y + l.h) <= h * .08 && l.x < t.x + t.w && t.x < l.x + l.w) {
    t.h += t.y - l.y;
    t.y = l.y;
  } else return b;
  return Object.assign({}, b, {
    text: t,
    logo: Object.assign({}, l, {
      w: 0,
      h: 0
    })
  });
}
function chooseLayout(cands, asset, options, m, w, h) {
  // A per-format choice of the text side narrows the candidates; if no scheme matches, all stay.
  const pos = options.textPos;
  if (pos && pos !== 'auto') {
    const f = cands.filter(c => {
      const s = textSide(c, w, h);
      return s.v === pos || s.hz === pos;
    });
    if (f.length) cands = f;
  }
  if (options.placement === 'fixed' || cands.length === 1) return cands[0];
  if (options.placement === 'master' && m.textBox) {
    const tx = m.textBox.x + m.textBox.w / 2,
      ty = m.textBox.y + m.textBox.h / 2;
    let best = cands[0],
      d = Infinity;
    for (const c of cands) {
      const dd = Math.hypot((c.text.x + c.text.w / 2) / w - tx, (c.text.y + c.text.h / 2) / h - ty);
      if (dd < d - 1e-6) {
        d = dd;
        best = c;
      }
    }
    return best;
  }
  // A smaller text zone than the format's main scheme costs a little: text there gets smaller.
  const room = area(cands[0].text);
  let best = cands[0],
    bestScore = Infinity;
  cands.forEach((c, i) => {
    const s = scoreLayout(c, i, asset, options, m, w, h).score + .5 * Math.max(0, 1 - area(c.text) / room);
    if (s < bestScore) {
      bestScore = s;
      best = c;
    }
  });
  return best;
}
// Scale one stack item to a target type size (px). Live text wraps to the column; vectors and buttons scale as a whole.
function sizeItem(it, size, width) {
  const n = it.node,
    k = size / it.base;
  if (Math.abs(k - 1) > 1e-4) {
    rescaleSafe(n, k);
    it.base = size;
  }
  if (n.type === 'TEXT') {
    n.textAutoResize = 'WIDTH_AND_HEIGHT';
    if (n.width > width) {
      n.textAutoResize = 'HEIGHT';
      n.resize(Math.max(1, width), n.height);
    }
  } else if (n.width > width + .5) {
    const f = width / n.width;
    rescaleSafe(n, f);
    it.base *= f;
  }
}
function textStack(assets, frame, b, m, options, warnings, label, w, h) {
  const col = b.text,
    items = [];
  const add = (role, ratio, gap) => {
    const a = assets[role];
    if (!a) return;
    const n = a.clone();
    frame.appendChild(n);
    resetPosition(n);
    n.name = ROLE_NAMES[role];
    if (role === 'cta' && options.enforceMinFont) compactButton(n, Math.min(col.w, w * .9), options.minFont);
    if (n.type === 'TEXT') n.textAlignVertical = 'TOP';
    items.push({
      role,
      node: n,
      ratio,
      base: role === 'cta' ? n.height : sizeOf(a) || m.head,
      gap,
      min: role === 'cta' ? buttonMinHeight(n, options) : minSizeOf(a)
    });
  };
  const ratio = {
    date: m.date / m.head,
    headline: 1,
    body: m.body / m.head,
    cta: m.cta / m.head
  };
  if (m.stack && m.stack.length) {
    for (const it of m.stack) if (it.role !== 'cta' || b.ctaInStack) add(it.role, ratio[it.role], it.gap);
  } else {
    add('date', m.date / m.head, m.gapDate);
    add('headline', 1, 0);
    add('body', m.body / m.head, m.gapBody);
    if (b.ctaInStack) add('cta', m.cta / m.head, m.gapCta);
  }
  if (!items.length) return 0;
  const head = items.find(i => i.role === 'headline');
  const minimum = options.minFont;
  // Smallest headline allowed: the threshold applies to its smallest styled run when the master mixes sizes.
  const floor = head && options.enforceMinFont ? minimum * (head.base / (head.min || head.base)) : 3;
  // A footnote (under half the headline's size in the master) never grows to the headline: it stays well below it.
  // Secondary text is kept at the minimum size while that fits; when it does not, it follows the master's proportion
  // to the headline (a footnote stays a footnote) and is reported as small.
  let relaxed = false;
  const apply = hs => {
    let total = 0;
    for (const it of items) {
      let size = hs * it.ratio;
      if (it.role === 'cta') size = Math.max(size, it.min);else if (it.role !== 'headline') size = relaxed || h <= 120 && it.ratio < .5 ? Math.max(size, Math.min(5, hs)) : it.ratio < .5 ? Math.max(size, Math.min(hs * .62, minimum * .65)) : Math.max(size, Math.min(minimum, hs));
      sizeItem(it, size, col.w);
      total += it.node.height + (it === items[0] ? 0 : it.gap * hs);
    }
    return total;
  };
  // Never larger than the master's own headline scaled by the larger side ratio.
  // Prefer the master's own line breaks: size the headline so its longest line fits the column,
  // unless that would make it far smaller than the format suggests — then let it wrap.
  let nominal = Math.min(b.font, m.head * Math.max(w / m.mw, h / m.mh) * 1.15);
  if (m.headEm > 0) nominal = Math.min(nominal, Math.max(col.w * .98 / m.headEm, nominal * .72));
  const top = Math.max(floor, nominal * options.headlineScale);
  let hs = top;
  const fit = () => {
    let hi = top,
      lo = floor;
    hs = hi;
    if (apply(hi) > col.h) {
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2;
        if (apply(mid) > col.h) hi = mid;else lo = mid;
      }
      hs = lo;
    }
    return apply(hs);
  };
  let total = fit();
  if (total > col.h + .5 && items.some(it => it.role === 'date' || it.role === 'body')) {
    relaxed = true;
    total = fit();
  }
  if (total > col.h + .5) {
    if (options.enforceMinFont && head) warnings.add(label + ' · заголовок: не помещается при минимуме ' + minimum + ' px; размер сохранён, нужна ручная правка.');else if (!options.enforceMinFont) warnings.add(label + ': текст не помещается в колонку, проверьте макет.');
  }
  let y = col.y + (b.align === 'center' ? (col.h - total) / 2 : b.align === 'end' ? col.h - total : 0);
  y = Math.max(y, Math.min(col.y, 0));
  // A stack taller than its column first takes the free space above it, so its last item — the button — stays in the banner.
  {
    const bottom = h - Math.max(2, h * .04);
    if (total > col.h + .5 && y + total > bottom) y = Math.max(Math.min(col.y, h * .04), bottom - total);
  }
  for (const it of items) {
    if (it !== items[0]) y += it.gap * hs;
    it.node.x = col.x;
    it.node.y = y;
    y += it.node.height;
  }
  for (const it of items) {
    const actual = it.node.type === 'TEXT' ? fontMetrics(it.node).min : 0;
    if (it.role !== 'cta' && actual && actual < minimum - .01) warnings.add(label + ' · ' + ROLE_NAMES[it.role].toLowerCase() + ': шрифт ' + actual.toFixed(1) + ' px, меньше заданных ' + minimum + ' px.');
  }
  if (head && head.node.type !== 'TEXT') {
    const orig = Number(assets.headline.getSharedPluginData(DATA_NS, 'textMin'));
    if (!orig) warnings.add(label + ' · заголовок: размер шрифта в готовых кривых неизвестен — проверьте читаемость.');
  }
  return hs;
}
// Button outside the text column (strips): master proportions, sized from the headline and limited by its box.
function buttonInto(asset, parent, box, target, m, options) {
  const n = asset.clone();
  parent.appendChild(n);
  resetPosition(n);
  n.name = ROLE_NAMES.cta;
  if (options.enforceMinFont) compactButton(n, box.w, options.minFont);
  const k = Math.min(Math.max(target, buttonMinHeight(n, options)) / n.height, box.w / n.width, box.h / n.height);
  rescaleSafe(n, k);
  n.x = box.x + box.w - n.width;
  n.y = box.y + (box.h - n.height) / 2;
  return n;
}
function luminance(c) {
  const f = v => v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
  return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b);
}
// Keep logo, text and button out of the platform's reserved strips; the picture still fills the banner.
function applySafeZone(b, h, top, bottom) {
  if (!top && !bottom) return b;
  const k = 1 - top - bottom,
    map = x => ({
      x: x.x,
      y: h * top + x.y * k,
      w: x.w,
      h: x.h * k
    });
  return Object.assign({}, b, {
    logo: map(b.logo),
    text: map(b.text),
    cta: map(b.cta),
    font: b.font * Math.max(.8, k)
  });
}
function textArea(frame) {
  let a = 0;
  const f = frame.absoluteBoundingBox;
  for (const t of descendants(frame).filter(n => n.type === 'TEXT')) {
    const bb = t.absoluteBoundingBox;
    if (!bb) continue;
    const w = Math.max(0, Math.min(bb.x + bb.width, f.x + f.width) - Math.max(bb.x, f.x)),
      hh = Math.max(0, Math.min(bb.y + bb.height, f.y + f.height) - Math.max(bb.y, f.y));
    a += w * hh;
  }
  return a / (f.width * f.height);
}
// Platform checks for every variant, including exact copies of a master: text share and reserved strips.
function platformChecks(frame, w, h, ids, warnings) {
  const rules = platformRules(ids, w, h),
    label = w + '×' + h,
    names = f => rules.used.filter(f).map(p => p.name.split(' · ')[0]).join(', ');
  if (rules.textShare !== null) {
    const share = textArea(frame);
    if (share > rules.textShare + .005) warnings.add(label + ': текст занимает ' + Math.round(share * 100) + '% площади, ' + names(p => p.textShare) + ' допускает до ' + Math.round(rules.textShare * 100) + '%.');
  }
  if (rules.safeTop || rules.safeBottom) {
    const f = frame.absoluteBoundingBox;
    const bad = descendants(frame).some(n => n.type === 'TEXT' && (() => {
      const b = n.absoluteBoundingBox;
      return !!b && (b.y < f.y + h * rules.safeTop - .5 || b.y + b.height > f.y + h * (1 - rules.safeBottom) + .5);
    })());
    if (bad) warnings.add(label + ': текст заходит в служебную зону ' + names(p => p.safeTop || p.safeBottom) + ' (верхние ' + Math.round(rules.safeTop * 100) + '%' + (rules.safeBottom ? ', нижние ' + Math.round(rules.safeBottom * 100) + '%' : '') + ').');
  }
}
// Banner Generator 2.3. Slots are in destination coordinates. No source
// position is inherited. masterMetrics keeps the typographic relationships.
function compositions(w, h, a, o) {
  const r = w / h,
    B = (x, y, u, v) => ({
      x: x * w,
      y: y * h,
      w: u * w,
      h: v * h
    });
  const base = layout(w, h, o.visualSide === 'left' ? 'left' : 'right');
  let out = layoutCandidates(w, h, o.visualSide);
  const add = (variant, logo, text, visual, font, align = 'center') => {
    out.push(Object.assign({}, base, {
      variant,
      logo,
      text,
      visual,
      font,
      align
    }));
  };
  if (r >= 4) {
    // Share unused space with the illustration when there is no button.
    for (const f of [.33, .43, .38]) {
      const end = a.cta ? .78 : .975;
      add('панорама ' + Math.round(100 * f), B(.023, .12, .125, .76), B(.164, .065, f, .87), B(.182 + f, .02, end - .182 - f, .96), h * .285);
    }
    if (!a.cta) out = out.map(x => Object.assign({}, x, {
      visual: Object.assign({}, x.visual, {
        w: Math.max(x.visual.w, w * .975 - x.visual.x)
      })
    }));
  } else if (r >= 2.6 || base.kind === 'Компактный') {
    add('логотип над текстом', B(.038, .07, .29, .21), B(.038, .315, .50, .63), B(.57, .03, .41, .94), h * .165);
    add('акцент на фото', B(.025, .16, .135, .68), B(.18, .04, .41, .92), B(.615, .02, .37, .96), h * .175);
    add('длинный заголовок', B(.023, .18, .15, .64), B(.197, .035, .525, .93), B(.745, .02, .24, .96), h * .19);
    add('нижняя строка', B(.034, .06, .22, .21), B(.034, .30, .57, .65), B(.62, .025, .365, .95), h * .17, 'end');
  } else if (r >= .88) {
    const tall = r < 1.55,
      sz = tall ? Math.min(w * .067, h * .087) : h * .095;
    add('две колонки', B(.05, .06, .28, .19), B(.05, .295, .46, .645), B(.535, .04, .435, .92), sz, 'center');
    add('герой сверху', B(.05, .05, .255, .18), B(.05, .565, .90, .38), B(.325, .04, .645, .49), sz, 'end');
    add('широкая сцена', B(.055, .025, .25, .127), B(.055, .696, .89, .285), B(.02, .155, .96, .53), sz, 'center');
    if (o.subject && o.subject.w > .52 && a.visual && !a.cta) out.splice(1, 0, out.pop());
    add('крупный план', B(.05, .05, .30, .19), B(.05, .27, .39, .68), B(.465, .04, .51, .92), sz * 1.03);
  } else {
    const narrow = r < .4,
      sz = w * (narrow ? .115 : .076);
    if (narrow && !a.cta) {
      add('афиша', B(.08, .06, .80, .115), B(.08, .61, .84, .255), B(.01, .20, .98, .37), sz * 1.35, 'center');
      out.splice(1, 0, out.pop());
    }
    add('нижний блок', B(.07, .048, .53, .115), B(.07, .565, .86, .38), B(.035, .19, .93, .34), sz, 'end');
    add('центральная сцена', B(.07, .04, .49, .135), B(.07, .59, .86, .36), B(.02, .195, .96, .365), sz);
    add('верхний блок', B(.07, .045, .51, .105), B(.07, .17, .86, .37), B(.025, .575, .95, .385), sz, 'start');
    add('постер', B(.075, .05, .575, .135), B(.075, .51, .85, .43), B(.025, .205, .95, .28), sz * 1.06);
  }
  const rules = platformRules(o.platforms, w, h);
  out = out.map(c => {
    let b = fitStrip(c, a, o, w, h);
    if (!a.logo) b = withoutLogoSlot(b, w, h);
    if (!a.visual && b.ctaInStack && r < 2.6) {
      const start = a.logo ? (b.logo.y + b.logo.h) / h + .04 : .06;
      b = Object.assign({}, b, {
        text: B(.065, start, .87, .94 - start),
        font: Math.min(w * .115, h * .18)
      });
    }
    if (o.visualSide !== 'auto' && r >= .88 && r < 4 && b.visual.w < w * .8 && b.visual.x < b.text.x !== (o.visualSide === 'left')) {
      const mirror = s => Object.assign({}, s, {
        x: w - s.x - s.w
      });
      b = Object.assign({}, b, {
        visual: mirror(b.visual),
        logo: mirror(b.logo),
        text: mirror(b.text)
      });
    }
    const safe = applySafeZone(b, h, rules.safeTop, rules.safeBottom);
    if ((rules.safeTop || rules.safeBottom) && o.protect) {
      const k = 1 - rules.safeTop - rules.safeBottom,
        v = b.visual;
      safe.visual = Object.assign({}, v, {
        y: h * rules.safeTop + v.y * k,
        h: v.h * k
      });
    }
    return safe;
  });
  const pos = o.textPos;
  if (pos && pos !== 'auto') {
    const matches = out.filter(c => {
      const p = textSide(c, w, h);
      return p.v === pos || p.hz === pos;
    });
    if (matches.length) out = matches;
  }
  const unique = new Set();
  out = out.filter(b => {
    const id = JSON.stringify([b.text, b.visual, b.align, b.font]);
    if (unique.has(id)) return false;
    unique.add(id);
    return true;
  });
  if (o.placement === 'fixed') return out.slice(0, 1);
  return out.slice(0, 5);
}
function placeMark(asset, frame, w, h, o, map) {
  const n = asset.clone();
  frame.appendChild(n);
  resetPosition(n);
  n.name = ROLE_NAMES.mark;
  const min = effectiveFont(n) || n.height;
  const scale = Math.min(.33 * w / n.width, .33 * h / n.height, Math.max(o.minFont, Math.min(w, h) * .039) / min);
  rescaleSafe(n, scale);
  const rules = platformRules(o.platforms, w, h),
    gap = Math.max(2, Math.min(w, h) * .036);
  const taken = [];
  for (const k of QA_ROLES) {
    if (k === 'mark') continue;
    const c = frame.children.find(x => x.name === ROLE_NAMES[k]),
      b = c && relBox(c, frame);
    if (b) taken.push(b);
  }
  if (map && o.subject) taken.push(qaBox(o.subject, map));
  const context = map && o.context ? qaBox(o.context, map) : null;
  let best = Infinity;
  for (const y of [h * (1 - rules.safeBottom) - gap - n.height, h * rules.safeTop + gap, (h - n.height) / 2]) for (const x of [w - gap - n.width, gap, (w - n.width) / 2]) {
    const box = {
      x: x - gap * .4,
      y: y - gap * .4,
      w: n.width + .8 * gap,
      h: n.height + .8 * gap
    };
    const cost = taken.reduce((v, t) => v + overlap(box, t), 0) + (context ? overlap(box, context) * .03 : 0);
    if (cost < best) {
      best = cost;
      n.x = x;
      n.y = y;
    }
  }
}
function contentChecks(frame, src, o, nodes, qa, issues) {
  const fail = (code, text) => issues.push({
    level: 'failed',
    code,
    text
  });
  for (const role of QA_ROLES) {
    const node = nodes[role];
    if (!node) continue;
    const b = relBox(node, frame);
    if (!b || area(b) <= 0 || overlap(b, {
      x: 0,
      y: 0,
      w: frame.width,
      h: frame.height
    }) < area(b) * .998) fail('clip', ROLE_NAMES[role] + ' обрезан или вне кадра.');
    if (role === 'logo' && b && b.h < 6) issues.push({
      level: 'warning',
      code: 'tiny-logo',
      text: 'Высота логотипа меньше 6 px.'
    });
    if (node.type === 'TEXT' && node.hasMissingFont) fail('font', 'Шрифт не загружен.');
  }
  if (canProtect(o) && o.subject) {
    if (qa.visible != null && qa.visible < 98) fail('crop', 'Важная область изображения обрезана.');
    if (qa.overlap != null && qa.overlap > Math.max(5, 100 * masterCoverage(src, o.subject) + 4)) fail('blocked', 'Элементы перекрывают важную область.');
  }
  for (const e of issues) if (e.code === 'small' && o.enforceMinFont && e.text.indexOf(ROLE_NAMES.mark) === 0) e.level = 'failed';
  if (o.uncertain && src.roles.visual) issues.push({
    level: 'warning',
    code: 'focus',
    text: 'Широкая область выбрана автоматически. Проверьте героя на вкладке «Генерация».'
  });
}
function composeTarget(src, parent, w, h, o, mine, geo, qa) {
  const a = src.assets,
    m = src.metrics,
    list = compositions(w, h, a, o),
    label = w + '×' + h;
  const pref = o.placement === 'master' ? chooseLayout(list, a.visual, o, m, w, h) : null;
  const picks = [];
  let err = '';
  for (let i = 0; i < list.length; i++) {
    const c = list[i],
      counter = parent.children.length,
      notes = new Set(),
      g = {
        map: null
      };
    try {
      const f = createVariant(a, parent, w, h, o, m, notes, g, c);
      const n = qaNodes(f, false),
        q = {
          mode: 'Генерация',
          adjustments: [],
          readings: []
        };
      const hs = n.headline && n.headline.type === 'TEXT' ? fontMetrics(n.headline).max : 0;
      if (src.soft) placeExtras(f, src.soft, w, h, hs ? hs / m.head : Math.min(w / m.mw, h / m.mh), o.minFont, notes, label, g.map, o.luma || null);
      const issues = [...issuesFromReport([...notes], label), ...checkGeometry(variantGeometry(f, w, h, a, o.subjectGuessed ? null : o.subject || null, g.map, false)), ...qaGeometry(f, src, o, false, g.map, n, q)];
      contentChecks(f, src, o, n, q, issues);
      const bad = issues.filter(x => x.level === 'failed').length;
      const boxes = QA_ROLES.filter(k => k !== 'mark' && n[k]).map(k => relBox(n[k], f)).filter(b => !!b);
      if (g.map && o.subject) boxes.push(qaBox(o.subject, g.map));
      const gap = boxes.length && h > w * 1.4 ? Math.max(0, 1 - Math.max(...boxes.map(b => (b.y + b.h) / h)) - .13) : 0;
      const title = n.headline && relBox(n.headline, f);
      const whitespace = title && g.map && o.subject ? Math.max(0, (title.y - qaBox(o.subject, g.map).y - qaBox(o.subject, g.map).h) / h - .17) : 0;
      const obj = g.map && o.subject ? qaBox(o.subject, g.map) : null;
      const scaleBonus = obj ? Math.min(.4, area(obj) / (w * h)) * 3.6 : 0;
      const reverseGap = obj && title ? Math.max(0, (obj.y - title.y - title.h) / h - .19) : 0;
      const crop = f.children.find(n => n.name === 'Изображение · кадрирование');
      const fitCost = crop && crop.getSharedPluginData(DATA_NS, 'sfCost');
      const baseline = scoreLayout(c, i * .35, a.visual, o, m, w, h);
      const placement = fitCost ? Number(fitCost) * 1.6 + .26 * baseline.prior + .07 * i : baseline.score;
      const cost = (f.getSharedPluginData(DATA_NS, 'pins') ? 12 : 0) + 4 * whitespace + 4 * reverseGap - scaleBonus + placement + .52 * (issues.length - bad) + gap * 4 - .85 * Math.min(1, hs / Math.max(1, c.font)) + (q.overlap || 0) * .05 - (pref === c ? 3 : 0);
      picks.push({
        frame: f,
        map: g.map,
        cost,
        bad,
        notes,
        index: i
      });
    } catch (e) {
      err = messageText(e);
      for (const n of parent.children.slice(counter)) n.remove();
    }
  }
  if (!picks.length) throw Error(err || 'Нет доступной композиции');
  picks.sort((x, y) => x.bad - y.bad || x.cost - y.cost || x.index - y.index);
  const pool = picks.filter(p => p.bad === 0);
  const valid = pool.length ? pool : picks.slice(0, 1);
  const key = p => list[p.index].variant || list[p.index].kind;
  const pinned = o.layoutKey ? valid.findIndex(p => key(p) === o.layoutKey) : -1;
  const rank = pinned >= 0 ? pinned : o.layoutKey ? 0 : (o.choice || 0) % valid.length,
    win = valid[rank];
  qa.layoutKey = key(win);
  if (pinned >= 0) qa.adjustments.push('Выбранная композиция');
  for (const p of picks) if (p !== win) p.frame.remove();
  for (const note of win.notes) mine.add(note);
  qa.tried = list.length;
  qa.available = pool.length;
  qa.rank = rank;
  qa.layout = list[win.index].variant || list[win.index].kind;
  geo.map = win.map;
  return win.frame;
}

// Anchor the copies before framing so the subject solver sees occupied space.
function applyPins(frame, w, h, o, rules) {
  if (!o.logoWidth && (!o.ctaAnchor || o.ctaAnchor === 'auto')) return;
  const nodes = qaNodes(frame, false),
    pad = Math.min(w, h) * .04;
  const top = rules.safeTop * h + pad,
    bottom = h * (1 - rules.safeBottom) - pad;
  const skipped = [];
  const free = (box, self) => {
    if (box.x < 0 || box.x + box.w > w + .01 || box.y < rules.safeTop * h - .01 || box.y + box.h > bottom + pad + .01) return false;
    const g = pad * .2,
      zone = {
        x: box.x - g,
        y: box.y - g,
        w: box.w + 2 * g,
        h: box.h + 2 * g
      };
    return QA_ROLES.every(k => {
      const n = nodes[k],
        other = n && n !== self ? relBox(n, frame) : null;
      return !other || overlap(zone, other) < .01;
    });
  };
  const n = nodes.logo;
  if (n && o.logoWidth && n.width > 0) {
    const W = w * o.logoWidth / 100,
      H = W * n.height / n.width;
    const x = clamp(n.x, 0, w - W),
      y = clamp(n.y + (n.height - H) / 2, top, bottom - H);
    if (H <= bottom - top && free({
      x,
      y,
      w: W,
      h: H
    }, n)) {
      rescaleSafe(n, W / n.width);
      n.x = x;
      n.y = y;
    } else skipped.push('ширину логотипа');
  }
  const b = nodes.cta;
  if (b && o.ctaAnchor && o.ctaAnchor !== 'auto') {
    const x = o.ctaAnchor === 'left' ? pad : o.ctaAnchor === 'center' ? (w - b.width) / 2 : w - b.width - pad;
    const y = bottom - b.height;
    if (y >= top && free({
      x,
      y,
      w: b.width,
      h: b.height
    }, b)) {
      b.x = x;
      b.y = y;
    } else skipped.push('положение кнопки');
  }
  if (skipped.length) frame.setSharedPluginData(DATA_NS, 'pins', skipped.join(' и '));
}
function createVariant(assets, parent, w, h, options, m, warnings, geometry, chosen) {
  const rules = platformRules(options.platforms, w, h);
  const cands = chosen ? [] : layoutCandidates(w, h, options.visualSide).map(c => applySafeZone(fitStrip(c, assets, options, w, h), h, rules.safeTop, rules.safeBottom));
  if (!assets.logo) for (let i = 0; i < cands.length; i++) cands[i] = withoutLogoSlot(cands[i], w, h);
  const b = chosen || chooseLayout(cands, assets.visual, options, m, w, h),
    frame = figma.createFrame();
  parent.appendChild(frame);
  frame.name = w + '×' + h + ' · ' + b.kind + (b.variant ? ' · ' + b.variant : '');
  frame.resize(w, h);
  frame.clipsContent = true;
  const color = extendOn(options) && assets.visual ? rgb(edgeHex(options)) : rgb(options.background);
  frame.fills = [{
    type: 'SOLID',
    color
  }];
  frame.exportSettings = [{
    format: 'PNG',
    suffix: '',
    constraint: {
      type: 'SCALE',
      value: 1
    }
  }];
  const label = w + '×' + h;
  let map = null;
  if (assets.backdrop) {
    const n = assets.backdrop.clone();
    frame.appendChild(n);
    n.name = BACKDROP;
    rescaleSafe(n, Math.max(w / n.width, h / n.height));
    n.x = (w - n.width) / 2;
    n.y = (h - n.height) / 2;
    n.locked = true;
  }
  if (assets.visual) {
    const v = visualInto(assets.visual, frame, options.isBackground ? {
      x: 0,
      y: 0,
      w,
      h
    } : b.visual, b.visual, options.isBackground ? Object.assign({}, options, {
      fit: 'cover'
    }) : options, color, sfActive(options));
    if (options.isBackground) map = v.map;
  }
  if (geometry) geometry.map = map;
  const hs = textStack(assets, frame, b, m, options, warnings, label, w, h);
  if (assets.logo) {
    const cap = m.logoH && hs ? hs * m.logoH / assets.logo.height : Infinity;
    contain(assets.logo, frame, b.logo, 'left', cap);
  }
  if (assets.cta && !b.ctaInStack) buttonInto(assets.cta, frame, b.cta, (hs || b.font) * (m.cta / m.head), m, options);
  if (chosen) applyPins(frame, w, h, options, rules);
  if (assets.visual && sfActive(options)) {
    const adjusted = sfPlace(frame, b, w, h, options);
    if (!adjusted) throw Error('Для защищённой области нет места в кадре.');
    map = adjusted;
    if (geometry) geometry.map = adjusted;
  }
  if (assets.mark) placeMark(assets.mark, frame, w, h, options, map);
  for (const t of descendants(frame).filter(n => n.type === 'TEXT')) {
    const a = t.absoluteBoundingBox,
      f = frame.absoluteBoundingBox;
    if (a && f && (a.x < f.x - .5 || a.y < f.y - .5 || a.x + a.width > f.x + w + .5 || a.y + a.height > f.y + h + .5)) warnings.add(label + ': текст выходит за границу, проверьте макет.');
  }
  frame.setSharedPluginData(DATA_NS, 'size', w + 'x' + h);
  return frame;
}
// ——— ConstraintValidator: result status of each banner ———
// Passed — automatic checks passed; Warning — needs a designer's look; Failed — a mandatory constraint is broken.
// Passed means only that the formal checks passed, not that the composition is good.

// Geometry of one banner in its own coordinates, collected from the frame (pure input for the checks).

// Tolerances: 1 px for edges (anti-aliasing and rounding), 0.5% for proportions (float rounding of rescale),
// 2% of the smaller box for overlaps (touching outlines are not an overlap), 98% of the object for "fully visible".
const EDGE_TOLERANCE = 1,
  ASPECT_TOLERANCE = .005,
  OVERLAP_SHARE = .02,
  PROTECTED_VISIBLE = .98;
function checkGeometry(g) {
  const out = [],
    frame = {
      x: 0,
      y: 0,
      w: g.w,
      h: g.h
    };
  const outside = b => b.x < -EDGE_TOLERANCE || b.y < -EDGE_TOLERANCE || b.x + b.w > g.w + EDGE_TOLERANCE || b.y + b.h > g.h + EDGE_TOLERANCE;
  for (const t of g.texts) if (outside(t.box)) out.push({
    level: 'failed',
    code: 'bounds',
    text: t.name + ' выходит за границы баннера.'
  });
  if (g.logo && outside(g.logo)) out.push({
    level: 'failed',
    code: 'bounds',
    text: 'Логотип выходит за границы баннера.'
  });
  if (g.cta && outside(g.cta)) out.push({
    level: 'failed',
    code: 'bounds',
    text: 'Кнопка выходит за границы баннера.'
  });
  if (g.logo && !g.logoAllowedOverText) for (const t of g.texts) {
    const o = overlap(g.logo, t.box),
      small = Math.min(area(g.logo), area(t.box));
    if (small > 0 && o > small * OVERLAP_SHARE) out.push({
      level: 'failed',
      code: 'overlap',
      text: 'Логотип пересекается с текстом «' + t.name + '».'
    });
  }
  for (const a of g.aspects) if (a.source > 0 && Math.abs(a.result / a.source - 1) > ASPECT_TOLERANCE) out.push({
    level: 'failed',
    code: 'aspect',
    text: a.name + ': изменены пропорции.'
  });
  if (g.protectedArea && area(g.protectedArea) > 0) {
    const vis = overlap(g.protectedArea, frame) / area(g.protectedArea);
    if (vis < PROTECTED_VISIBLE) out.push({
      level: 'warning',
      code: 'protected',
      text: 'Главный объект обрезан: видно ' + Math.round(vis * 100) + '%.'
    });
  }
  return out;
}
// Report lines that mean a mandatory constraint is broken (the rest are warnings).
const FAILED_REPORT = [/не помещается при минимуме/, /текст выходит за границу/, /текст не помещается в колонку/];
function issuesFromReport(lines, label) {
  return lines.filter(t => t.startsWith(label)).map(t => ({
    level: FAILED_REPORT.some(r => r.test(t)) ? 'failed' : 'warning',
    code: 'report',
    text: t.slice(label.length).replace(/^\s*[·:]\s*/, '')
  }));
}
function statusOf(issues) {
  return issues.some(i => i.level === 'failed') ? 'failed' : issues.length ? 'warning' : 'passed';
}
const STATUS_MARK = {
  passed: '',
  warning: ' · ⚠ Проверить',
  failed: ' · ✕ Не прошёл проверку'
};
function relBox(n, frame) {
  const a = n.absoluteBoundingBox,
    f = frame.absoluteBoundingBox;
  return a && f ? {
    x: a.x - f.x,
    y: a.y - f.y,
    w: a.width,
    h: a.height
  } : null;
}
// Collects the geometry of a created banner. Source aspects come from the prepared assets (what was placed).
function variantGeometry(frame, w, h, assets, subject, map, logoOverText) {
  const top = name => frame.children.find(c => c.name === name) || null;
  const texts = [];
  for (const r of ['date', 'headline', 'body']) {
    const n = top(ROLE_NAMES[r]);
    const b = n && relBox(n, frame);
    if (b) texts.push({
      name: ROLE_NAMES[r],
      box: b
    });
  }
  const logoN = top(ROLE_NAMES.logo),
    ctaN = top(ROLE_NAMES.cta),
    aspects = [];
  if (logoN && assets !== null && assets !== void 0 && assets.logo) aspects.push({
    name: 'Логотип',
    source: assets.logo.width / assets.logo.height,
    result: logoN.width / logoN.height
  });
  const pic = top('Изображение · кадрирование');
  const im = pic && 'children' in pic ? pic.children[0] : null;
  if (im && assets !== null && assets !== void 0 && assets.visual) aspects.push({
    name: 'Изображение',
    source: assets.visual.width / assets.visual.height,
    result: im.width / im.height
  });
  let protectedArea = null;
  if (subject && map) {
    const a = map(subject.x, subject.y),
      c = map(subject.x + subject.w, subject.y + subject.h);
    protectedArea = {
      x: a.x,
      y: a.y,
      w: c.x - a.x,
      h: c.y - a.y
    };
  }
  return {
    w,
    h,
    texts,
    logo: logoN ? relBox(logoN, frame) : null,
    cta: ctaN ? relBox(ctaN, frame) : null,
    logoAllowedOverText: logoOverText,
    aspects,
    protectedArea
  };
}
// A failed format keeps its place in the set as an empty frame with the error, so the other banners are not lost.
function failedPlaceholder(parent, w, h, error) {
  const f = figma.createFrame();
  parent.appendChild(f);
  f.resize(w, h);
  f.name = w + '×' + h + ' · ошибка';
  f.clipsContent = true;
  f.fills = [{
    type: 'SOLID',
    color: {
      r: .98,
      g: .9,
      b: .9
    }
  }];
  f.setSharedPluginData(DATA_NS, 'size', w + 'x' + h);
  f.setSharedPluginData(DATA_NS, 'placeholder', '1');
  f.setSharedPluginData(DATA_NS, 'error', messageText(error).slice(0, 300));
  return f;
}
function sameAspect(master, w, h) {
  return Math.abs(w / master.width - h / master.height) <= 1e-6 * Math.max(w / master.width, h / master.height);
}
function allDesignNodes(root) {
  const out = [root];
  for (let i = 0; i < out.length; i++) {
    const n = out[i];
    if ('children' in n) for (const c of n.children) if (isDesign(c)) out.push(c);
    if (out.length > 3000) throw new Error('Для точного масштабирования выберите мастер до 3000 слоёв.');
  }
  return out;
}
async function prepareMaster(master, stage, options, warnings, roles) {
  const originals = allDesignNodes(master),
    missingTexts = new Set();
  for (const n of originals) if (n.type === 'TEXT') {
    const missing = await loadNodeFonts(n);
    if (missing.length) {
      if (!options.outlineMissing) throw new Error('Недоступен шрифт ' + missing.join(', '));
      missingTexts.add(n.id);
    }
  }
  let copy = master.type === 'COMPONENT' ? master.createInstance().detachInstance() : master.clone();
  stage.appendChild(copy);
  resetPosition(copy);
  copy.x = 0;
  copy.y = 0;
  // Missing fonts are outlined per text layer; all other layers remain native.
  async function repair(original, clone) {
    const key = ROLE_KEYS.find(r => roles[r] === original.id);
    if (key) clone.setSharedPluginData(DATA_NS, 'qaRole', key);
    if (original.type === 'TEXT' && missingTexts.has(original.id)) {
      const svg = await original.exportAsync({
        format: 'SVG_STRING',
        svgOutlineText: true
      });
      const outlined = figma.createNodeFromSvg(svg);
      const parent = clone.parent;
      if (!parent || !('insertChild' in parent)) throw new Error('Не удалось подготовить текст. Установите шрифт мастера.');
      const matrix = cloneData(clone.relativeTransform),
        index = parent.children.indexOf(clone);
      parent.insertChild(index, outlined);
      outlined.relativeTransform = matrix;
      outlined.name = clone.name + ' · в кривых';
      outlined.visible = clone.visible;
      outlined.opacity = clone.opacity;
      if (key) outlined.setSharedPluginData(DATA_NS, 'qaRole', key);
      saveOutlineSize(outlined, original);
      clone.remove();
      warnings.add('Точный ресайз: недоступный шрифт слоя «' + original.name + '» переведён в кривые.');
      return outlined;
    }
    if (clone.type === 'INSTANCE' && missingTexts.size && allDesignNodes(original).some(n => missingTexts.has(n.id))) {
      clone = clone.detachInstance();
      if (key) clone.setSharedPluginData(DATA_NS, 'qaRole', key);
    }
    if ('children' in original && 'children' in clone) {
      const a = [...original.children],
        b = [...clone.children];
      for (let i = 0; i < a.length; i++) if (isDesign(a[i]) && b[i] && isDesign(b[i])) await repair(a[i], b[i]);
    }
    return clone;
  }
  copy = await repair(master, copy);
  copy.setSharedPluginData(PREVIOUS_NS, 'settings', '');
  copy.setSharedPluginData(PREVIOUS_NS, 'batch', '');
  copy.setSharedPluginData(DATA_NS, 'settings', '');
  copy.setSharedPluginData(DATA_NS, 'batch', '');
  return copy;
}
function proportionalVariant(template, parent, w, h, master, warnings, minFont) {
  const frame = figma.createFrame();
  parent.appendChild(frame);
  frame.name = w + '×' + h + ' · Как в мастере';
  frame.resize(w, h);
  frame.fills = [];
  frame.clipsContent = true;
  frame.exportSettings = [{
    format: 'PNG',
    suffix: '',
    constraint: {
      type: 'SCALE',
      value: 1
    }
  }];
  const copy = template.clone();
  frame.appendChild(copy);
  resetPosition(copy);
  rescaleSafe(copy, w / master.width);
  copy.x = 0;
  copy.y = 0;
  frame.setSharedPluginData(DATA_NS, 'size', w + 'x' + h);
  for (const n of allDesignNodes(copy)) if (n.type === 'TEXT' && n.visible && typeof n.fontSize === 'number' && n.fontSize < minFont) warnings.add(w + '×' + h + ' · «' + n.name + '»: шрифт ' + n.fontSize.toFixed(1) + ' px.');
  return frame;
}
// ——— Soft adaptation: a format close to a master keeps the master's composition ———
// The master is read as it is: every text, role layer and small element is a unit with its own place; the rest is the
// background. Units that sit close together move as one block. Each block keeps its scaled distance to the edge it
// is nearer to (or stays centred), so margins, alignment and gaps come from the master, not from a built-in scheme.
// Everything scales by the tighter side; the background covers the format.
const SOFT_LIMIT = .45; // |ln| of the change in proportions: up to about 1.55×

// content — the box around all units; reserve — the master keeps wide spare margins around it (room for cropping).
// extent — the part of the master's plane the background picture covers (the master itself, or more when the picture
// runs beyond the frame); decor — plates and fades that lie over the picture block and move with it.

// A master drawn with spare margins: all its text sits well inside, at least 14% of the shorter side from every edge.
// The margins are picture reserve, not design, so formats are cut from the master around the content.
// SOFT_BG — how much larger than the elements the background may get. A tall format with a background picture
// allows more: the picture has to fill the height, and the text keeps the master's size and order.
const RESERVE = .14,
  SOFT_PAD = .07,
  SOFT_BG = 1.6,
  SOFT_BG_TALL = 2.6,
  SOFT_WIDE = 2.5;
// A picture block that runs to the banner's edge is part of the composition, not reserve: such a master is not cut.
function hasReserve(master, visual) {
  if (visual && 'absoluteBoundingBox' in visual && isDesign(visual) && isInside(visual, master) && !coversMaster(visual, master)) {
    const v = visibleRect(visual, master) || visual.absoluteBoundingBox,
      m = master.absoluteBoundingBox;
    if (v && m) {
      const t = RESERVE * Math.min(m.width, m.height);
      if (v.x - m.x < t || v.y - m.y < t || m.x + m.width - v.x - v.width < t || m.y + m.height - v.y - v.height < t) return false;
    }
  }
  const mb = master.absoluteBoundingBox,
    boxes = descendants(master, 3000).filter(n => n.type === 'TEXT').map(n => n.absoluteBoundingBox).filter(b => !!b);
  if (!mb || !boxes.length) return false;
  const t = RESERVE * Math.min(mb.width, mb.height);
  return Math.min(...boxes.map(b => b.x)) - mb.x >= t && Math.min(...boxes.map(b => b.y)) - mb.y >= t && mb.x + mb.width - Math.max(...boxes.map(b => b.x + b.width)) >= t && mb.y + mb.height - Math.max(...boxes.map(b => b.y + b.height)) >= t;
}
// The part of the master a format is built from, and the scales. Without reserve it is the whole master. With
// reserve it is the content plus a normal margin (7% of the format's shorter side), so the content fills the format.
// s — scale of the elements, bg — scale of the background (it must also cover the format).
function softFrame(soft, master, w, h, platforms) {
  const mw = master.width,
    mh = master.height,
    C = soft.content;
  let V = {
    x: 0,
    y: 0,
    w: mw,
    h: mh
  };
  if (soft.reserve && C.w > 0 && C.h > 0) {
    // The platform's reserved strips (VK: the top 10%) widen the margin on that side.
    const rules = platformRules(platforms, w, h),
      p = SOFT_PAD * Math.min(w, h),
      pt = Math.max(p, rules.safeTop * h * 1.02),
      pb = Math.max(p, rules.safeBottom * h * 1.02),
      s0 = Math.min((w - 2 * p) / C.w, (h - pt - pb) / C.h);
    const x0 = Math.max(0, C.x - p / s0),
      y0 = Math.max(0, C.y - pt / s0);
    V = {
      x: x0,
      y: y0,
      w: Math.min(mw, C.x + C.w + p / s0) - x0,
      h: Math.min(mh, C.y + C.h + pb / s0) - y0
    };
  }
  const s = Math.min(w / V.w, h / V.h);
  return {
    V,
    s,
    bg: Math.max(s, w / soft.extent.w, h / soft.extent.h)
  };
}
function softParts(master, sources, isBackground) {
  const visual = sources.visual,
    roleIds = new Set();
  for (const k of ROLE_KEYS) {
    const n = sources[k];
    if (n && k !== 'visual') roleIds.add(n.id);
  }
  const keys = new Set(roleIds);
  if (visual) keys.add(visual.id);
  const mb = master.absoluteBoundingBox,
    total = mb.width * mb.height,
    t = Math.max(1, Math.min(mb.width, mb.height) * .015),
    out = {
      fg: [],
      block: null,
      decor: []
    };
  const inside = b => Math.max(0, Math.min(b.x + b.width, mb.x + mb.width) - Math.max(b.x, mb.x)) * Math.max(0, Math.min(b.y + b.height, mb.y + mb.height) - Math.max(b.y, mb.y));
  const big = n => {
    const b = n.absoluteBoundingBox;
    return !b || inside(b) >= total * .5;
  };
  // A picture block that runs to the banner's edge or is large keeps its share of the banner; a small one is a unit.
  const bleeds = n => {
    const b = visibleRect(n, master) || n.absoluteBoundingBox;
    return !!b && (inside(b) >= total * .25 || b.x <= mb.x + t || b.y <= mb.y + t || b.x + b.width >= mb.x + mb.width - t || b.y + b.height >= mb.y + mb.height - t);
  };
  const walk = parent => {
    for (const c of parent.children) {
      if (!c.visible || !isDesign(c) || offMaster(c, master)) continue;
      if (visual && c.id === visual.id) {
        if (!isBackground) {
          if (bleeds(c)) out.block = c;else out.fg.push(c);
        }
        continue;
      }
      if (roleIds.has(c.id) || c.type === 'TEXT') {
        out.fg.push(c);
        continue;
      }
      // A gradient plate or fade drawn over the picture block (it hides the picture's edge) belongs to the picture.
      if ((c.type === 'RECTANGLE' || c.type === 'ELLIPSE') && out.block && !imagePaint(c) && gradientPaint(c)) {
        const b = c.absoluteBoundingBox,
          v = visibleRect(out.block, master) || out.block.absoluteBoundingBox;
        if (b && v && Math.max(0, Math.min(b.x + b.width, v.x + v.width) - Math.max(b.x, v.x)) * Math.max(0, Math.min(b.y + b.height, v.y + v.height) - Math.max(b.y, v.y)) >= b.width * b.height * .15) {
          out.decor.push(c);
          continue;
        }
      }
      if (!('children' in c)) {
        if (!big(c)) out.fg.push(c);
        continue;
      } // small shape — a unit; large shape — background
      const holdsKey = subtreeHas(c, keys),
        masked = c.children.some(k => 'isMask' in k && k.isMask);
      if (!holdsKey && !big(c)) {
        out.fg.push(c);
        continue;
      } // small group, frame or instance
      // Containers with roles inside and large containers are looked into; a small painted or masked one moves as a whole.
      if (!big(c) && !(visual && isInside(visual, c)) && (masked || paintVisible(c))) {
        out.fg.push(c);
        continue;
      }
      if (masked && !holdsKey) continue; // large masked decor stays in the background
      walk(c);
    }
  };
  if ('children' in master) walk(master);
  return out;
}
// The area a background picture covers, in the master's coordinates: never smaller than the master.
function pictureExtent(visual, master) {
  const mb = master.absoluteBoundingBox,
    whole = {
      x: 0,
      y: 0,
      w: mb.width,
      h: mb.height
    };
  const flat = n => Math.abs(n.absoluteTransform[0][1]) < .001 && Math.abs(n.absoluteTransform[1][0]) < .001;
  const img = [visual, ...descendants(visual, 400)].filter(n => {
    var _n$opacity;
    return flat(n) && ((_n$opacity = n.opacity) !== null && _n$opacity !== void 0 ? _n$opacity : 1) > .99 && 'fills' in n && Array.isArray(n.fills) && n.fills.some(p => {
      var _p$opacity6;
      return p.type === 'IMAGE' && p.visible !== false && ((_p$opacity6 = p.opacity) !== null && _p$opacity6 !== void 0 ? _p$opacity6 : 1) > .99 && (p.scaleMode === 'FILL' || p.scaleMode === 'CROP');
    });
  }).sort((a, b) => b.width * b.height - a.width * a.height)[0];
  const a = img === null || img === void 0 ? void 0 : img.absoluteBoundingBox;
  if (!img || !a) return whole;
  let x0 = a.x,
    y0 = a.y,
    x1 = a.x + a.width,
    y1 = a.y + a.height;
  for (let p = img.parent; p && p.id !== master.id; p = p.parent) {
    if (!('absoluteBoundingBox' in p)) return whole;
    if ('clipsContent' in p && p.clipsContent) {
      const b = p.absoluteBoundingBox;
      if (!b) return whole;
      x0 = Math.max(x0, b.x);
      y0 = Math.max(y0, b.y);
      x1 = Math.min(x1, b.x + b.width);
      y1 = Math.min(y1, b.y + b.height);
    }
  }
  const ex = Math.min(0, x0 - mb.x),
    ey = Math.min(0, y0 - mb.y);
  return {
    x: ex,
    y: ey,
    w: Math.max(mb.width, x1 - mb.x) - ex,
    h: Math.max(mb.height, y1 - mb.y) - ey
  };
}
// Shades and plates of the scene that run from edge to edge of the master are stretched over the whole picture,
// so they do not end where the master's frame used to be. orig and clone are walked in parallel.
function stretchDecor(orig, clone, remove, master, E) {
  if (!('children' in orig) || !('children' in clone) || clone.type === 'INSTANCE') return;
  const kept = orig.children.filter(c => !remove.has(c.id)),
    mb = master.absoluteBoundingBox,
    t = Math.max(1, Math.min(mb.width, mb.height) * .015);
  if (kept.length !== clone.children.length) return;
  kept.forEach((o, i) => {
    const c = clone.children[i];
    if ('children' in o) {
      if ((o.type === 'FRAME' || o.type === 'GROUP') && !('clipsContent' in o && o.clipsContent) && Math.abs(o.rotation) < .01) stretchDecor(o, c, remove, master, E);
      return;
    }
    if (o.type !== 'RECTANGLE' && o.type !== 'ELLIPSE' || c.type !== o.type || imagePaint(o) || Math.abs(o.rotation) > .01 || !o.visible) return;
    const a = o.absoluteBoundingBox;
    if (!a) return;
    const b = {
      x: a.x - mb.x,
      y: a.y - mb.y,
      w: a.width,
      h: a.height
    };
    const sx = E.w > mb.width + 1 && b.x <= t && b.x + b.w >= mb.width - t,
      sy = E.h > mb.height + 1 && b.y <= t && b.y + b.h >= mb.height - t;
    if (!sx && !sy) return;
    const kx = sx ? E.w / mb.width : 1,
      ky = sy ? E.h / mb.height : 1,
      nx = sx ? E.x + b.x * kx : b.x,
      ny = sy ? E.y + b.y * ky : b.y;
    c.resize(Math.max(.01, c.width * kx), Math.max(.01, c.height * ky));
    c.x += nx - b.x;
    c.y += ny - b.y;
  });
}
async function prepareSoft(src, sources, stage, warnings) {
  const {
      master,
      options
    } = src,
    mb = master.absoluteBoundingBox,
    parts = softParts(master, sources, !!options.isBackground);
  if (parts.fg.length > 200) throw new Error('в мастере больше 200 отдельных элементов.');
  const roleOf = new Map();
  for (const k of ROLE_KEYS) {
    const n = sources[k];
    if (n) roleOf.set(n.id, k);
  }
  const rel = b => ({
      x: b.x - mb.x,
      y: b.y - mb.y,
      w: b.width,
      h: b.height
    }),
    t = Math.max(1, Math.min(mb.width, mb.height) * .015);
  const units = [],
    fonts = [];
  let minText = Infinity;
  for (const u of parts.fg) {
    const role = roleOf.get(u.id),
      bb = role === 'visual' && visibleRect(u, master) || u.absoluteBoundingBox;
    if (!bb) continue;
    const missing = await loadNodeFonts(u);
    let n;
    if (missing.length) {
      if (!options.outlineMissing) throw new Error('Недоступен шрифт ' + missing.join(', ') + '. Установите его или включите перевод в кривые.');
      n = figma.createNodeFromSvg(await u.exportAsync({
        format: 'SVG_STRING',
        svgOutlineText: true
      }));
      stage.appendChild(n);
      saveOutlineSize(n, u);
      warnings.add('Шрифт недоступен (' + missing.join(', ') + '): слой «' + u.name.slice(0, 40) + '» переведён в кривые.');
    } else {
      const c = role === 'visual' ? clippedCopy(u, master, stage) : null;
      if (c) n = c;else {
        n = copyOf(u);
        stage.appendChild(n);
        resetPosition(n);
        n.relativeTransform = relativeToMaster(u, master);
      }
    }
    n.name = role ? ROLE_NAMES[role] : u.name;
    const fm = fontMetrics(u);
    if (fm.min > 0) {
      minText = Math.min(minText, fm.min);
      fonts.push(fm.min);
    }
    const box = rel(bb);
    // A plain bar or plate that runs from edge to edge keeps running from edge to edge.
    const flat = u.type === 'RECTANGLE' && !imagePaint(u) && Math.abs(u.rotation) < .01;
    const span = flat && (box.x <= t && box.x + box.w >= mb.width - t || box.y <= t && box.y + box.h >= mb.height - t);
    const tx = u.type === 'TEXT' ? [u] : descendants(u, 400).filter(x => x.type === 'TEXT');
    units.push({
      node: n,
      box,
      centred: u.type === 'TEXT' && u.textAlignHorizontal === 'CENTER',
      left: tx.length > 0 && tx.every(x => x.textAlignHorizontal === 'LEFT'),
      span,
      role,
      font: fm.max
    });
  }
  const remove = new Set(parts.fg.map(n => n.id));
  if (parts.block) remove.add(parts.block.id);
  for (const d of parts.decor) remove.add(d.id);
  for (const x of descendants(master, 3000)) if (x.type === 'TEXT') remove.add(x.id);
  const decor = [];
  for (const d of parts.decor) {
    const bb = d.absoluteBoundingBox;
    if (!bb) continue;
    const n = copyOf(d);
    stage.appendChild(n);
    resetPosition(n);
    n.relativeTransform = relativeToMaster(d, master);
    decor.push({
      node: n,
      box: rel(bb)
    });
  }
  // A background picture larger than the master: what the master's frame hides is spare picture. The scene is left
  // unclipped, so a wider or taller format shows more of the picture instead of enlarging it.
  const whole = {
      x: 0,
      y: 0,
      w: mb.width,
      h: mb.height
    },
    extent = options.isBackground && sources.visual ? pictureExtent(sources.visual, master) : whole,
    spare = extent.w > whole.w + 1 || extent.h > whole.h + 1;
  if (spare && 'children' in master) {
    const keep = new Set(sources.visual ? [sources.visual.id] : []);
    const hide = p => {
      for (const c of p.children) {
        if (remove.has(c.id)) continue;
        if (offMaster(c, master) && !subtreeHas(c, keep)) {
          remove.add(c.id);
          continue;
        }
        if ('children' in c && c.type !== 'INSTANCE' && c.type !== 'BOOLEAN_OPERATION') hide(c);
      }
    };
    hide(master);
  }
  const scene = sceneWithout(master, stage, remove);
  if (spare) {
    const copy = scene.children[0];
    scene.clipsContent = false;
    if (copy && 'clipsContent' in copy) copy.clipsContent = false;
    if (copy) stretchDecor(master, copy, remove, master, extent);
  }
  let block = null;
  if (parts.block) {
    const v = parts.block,
      r = visibleRect(v, master) || v.absoluteBoundingBox;
    let n = clippedCopy(v, master, stage);
    if (!n) {
      n = copyOf(v);
      stage.appendChild(n);
      resetPosition(n);
      n.x = 0;
      n.y = 0;
    }
    if (r) block = {
      node: n,
      box: rel(r)
    };
  }
  const solid = units.filter(u => !u.span),
    cx = Math.min(...solid.map(u => u.box.x)),
    cy = Math.min(...solid.map(u => u.box.y));
  const content = solid.length ? {
    x: cx,
    y: cy,
    w: Math.max(...solid.map(u => u.box.x + u.box.w)) - cx,
    h: Math.max(...solid.map(u => u.box.y + u.box.h)) - cy
  } : {
    x: 0,
    y: 0,
    w: mb.width,
    h: mb.height
  };
  return {
    scene,
    block,
    units,
    decor,
    minText: Number.isFinite(minText) ? minText : 0,
    fonts,
    content,
    reserve: !!src.reserve && solid.length > 0,
    extent
  };
}
// New start of a block along one axis. lo/size — the block in the master, M — the master's length, T — the format's.
// A block near an edge keeps its scaled margin to that edge; a block in the middle keeps its relative centre.
// A wide block of left-aligned text that starts at the left margin keeps its left line (it reads from there), even
// when its right margin happens to be the smaller one.
function softAnchor(lo, size, M, T, s, centred, left = false) {
  const hi = M - lo - size,
    near = Math.min(lo, hi),
    middle = (lo + size / 2) / M * T - size * s / 2;
  if (left && size >= .5 * M && lo <= .12 * M) return lo * s;
  if (Math.abs(lo - hi) <= .02 * M && (centred || near > .12 * M)) return middle;
  if (near <= .12 * M || near <= .6 * Math.max(lo, hi)) return lo <= hi ? lo * s : T - (hi + size) * s;
  return middle;
}
function softVariant(soft, parent, w, h, master, options, warnings, geometry) {
  const mw = master.width,
    mh = master.height,
    {
      V,
      s,
      bg
    } = softFrame(soft, master, w, h, options.platforms),
    label = w + '×' + h;
  const frame = figma.createFrame();
  parent.appendChild(frame);
  frame.name = label + ' · Адаптация мастера';
  frame.resize(w, h);
  frame.clipsContent = true;
  const color = rgb(options.background);
  frame.fills = [{
    type: 'SOLID',
    color
  }];
  frame.exportSettings = [{
    format: 'PNG',
    suffix: '',
    constraint: {
      type: 'SCALE',
      value: 1
    }
  }];
  // Background: one point of it — the centre of the main object, or of the content — keeps its place in the format.
  // Where the format has the master's proportions this is an exact crop of the master.
  {
    const crop = figma.createFrame();
    frame.appendChild(crop);
    crop.name = 'Изображение · кадрирование';
    crop.resize(w, h);
    crop.fills = [];
    crop.clipsContent = true;
    const n = soft.scene.clone();
    crop.appendChild(n);
    rescaleSafe(n, bg);
    const sb = options.isBackground && options.subject && !options.focusOverride && !options.subjectGuessed ? options.subject : null,
      C = soft.content;
    const ax = sb ? (sb.x + sb.w / 2) * mw : C.x + C.w / 2,
      ay = sb ? (sb.y + sb.h / 2) * mh : C.y + C.h / 2;
    // When the background is larger than the elements, the object is nudged back inside the format if it fits there.
    const inside = (pos, lo, len, T) => {
      const a = pos + lo * bg,
        b = a + len * bg;
      return len * bg > T ? pos : a < 0 ? pos - a : b > T ? pos - (b - T) : pos;
    };
    let x = (ax - V.x) / V.w * w - ax * bg,
      y = (ay - V.y) / V.h * h - ay * bg;
    if (sb) {
      x = inside(x, sb.x * mw, sb.w * mw, w);
      y = inside(y, sb.y * mh, sb.h * mh, h);
    }
    const E = soft.extent;
    x = clamp(x, Math.min(-E.x * bg, w - (E.x + E.w) * bg), -E.x * bg);
    y = clamp(y, Math.min(-E.y * bg, h - (E.y + E.h) * bg), -E.y * bg);
    n.x = x;
    n.y = y;
    if (options.isBackground) geometry.map = (u, v) => ({
      x: x + u * mw * bg,
      y: y + v * mh * bg
    });
  }
  // Picture block: the same share of the format as in the master, cropped around the object.
  if (soft.block) {
    const b = soft.block.box,
      box = {
        x: (b.x - V.x) / V.w * w,
        y: (b.y - V.y) / V.h * h,
        w: b.w / V.w * w,
        h: b.h / V.h * h
      };
    visualInto(soft.block.node, frame, box, box, Object.assign({}, options, {
      isBackground: false,
      fade: false,
      imageFit: options.imageFit === 'auto' && !(options.subject && canProtect(options)) ? 'fill' : options.imageFit
    }), color);
    // What lies over the picture keeps its place on it: the same share of the format as the picture block.
    for (const d of soft.decor) {
      const n = d.node.clone();
      frame.appendChild(n);
      const tx = (d.box.x - V.x) / V.w * w,
        ty = (d.box.y - V.y) / V.h * h,
        tw = d.box.w / V.w * w,
        th = d.box.h / V.h * h;
      const r = 'rotation' in n ? Math.abs(n.rotation) : 0,
        side = Math.abs(r - 90) < .01;
      if ('resize' in n && (r < .01 || Math.abs(r - 180) < .01 || side)) n.resize(Math.max(.01, side ? th : tw), Math.max(.01, side ? tw : th));else rescaleSafe(n, s);
      const cur = relBox(n, frame);
      if (cur) {
        n.x += tx + (tw - cur.w) / 2 - cur.x;
        n.y += ty + (th - cur.h) / 2 - cur.y;
      }
    }
  }
  // Units closer than the gap move together as one block. The gap follows the type size: lines of one text block
  // stand closer than its largest font.
  const rigid = soft.units.filter(u => !u.span),
    base = soft.reserve ? .06 * Math.min(soft.content.w, soft.content.h) : .045 * Math.min(mw, mh),
    root = rigid.map((_, i) => i);
  const find = i => root[i] === i ? i : root[i] = find(root[i]);
  for (let i = 0; i < rigid.length; i++) for (let j = i + 1; j < rigid.length; j++) {
    const a = rigid[i].box,
      b = rigid[j].box,
      gap = Math.max(base, rigid[i].font, rigid[j].font);
    if (Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w) <= gap && Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h) <= gap) root[find(i)] = find(j);
  }
  // A block that fills most of the side the format gained is not kept rigid: it is divided at its widest inner gap,
  // so the top part stays at the top and the bottom part at the bottom instead of leaving one side empty.
  const free = w / V.w > h / V.h * 1.02 ? 'x' : h / V.h > w / V.w * 1.02 ? 'y' : null,
    M = free === 'x' ? V.w : V.h;
  const lo = u => free === 'x' ? u.box.x : u.box.y,
    hi = u => free === 'x' ? u.box.x + u.box.w : u.box.y + u.box.h;
  const split = mem => {
    if (!free || mem.length < 2 || Math.max(...mem.map(hi)) - Math.min(...mem.map(lo)) <= .6 * M) return [mem];
    const sorted = [...mem].sort((p, q) => lo(p) - lo(q));
    let end = hi(sorted[0]),
      best = 1,
      at = -1;
    for (let i = 1; i < sorted.length; i++) {
      const g = lo(sorted[i]) - end;
      if (g > best) {
        best = g;
        at = i;
      }
      end = Math.max(end, hi(sorted[i]));
    }
    return at < 0 ? [mem] : [...split(sorted.slice(0, at)), ...split(sorted.slice(at))];
  };
  const blocks = new Map();
  for (let i = 0; i < rigid.length; i++) {
    if (find(i) !== i) continue;
    for (const mem of split(rigid.filter((_, j) => find(j) === i))) {
      const x0 = Math.min(...mem.map(u => u.box.x)),
        y0 = Math.min(...mem.map(u => u.box.y)),
        c = {
          x: x0,
          y: y0,
          w: Math.max(...mem.map(u => u.box.x + u.box.w)) - x0,
          h: Math.max(...mem.map(u => u.box.y + u.box.h)) - y0
        };
      const place = {
        c,
        x: softAnchor(c.x - V.x, c.w, V.w, w, s, mem.some(u => u.centred), mem.some(u => u.left) && mem.every(u => u.left || !u.font)),
        y: softAnchor(c.y - V.y, c.h, V.h, h, s, false)
      };
      for (const u of mem) blocks.set(u, place);
    }
  }
  {
    const rules = platformRules(options.platforms, w, h);
    if (rules.safeTop || rules.safeBottom) {
      const places = [...new Set(blocks.values())],
        top = rules.safeTop * h * 1.02,
        bottom = h - rules.safeBottom * h * 1.02,
        box = p => ({
          x: p.x,
          y: p.y,
          w: p.c.w * s,
          h: p.c.h * s
        });
      for (const p of places) {
        const b = box(p),
          ny = rules.safeTop && b.y < top ? top : rules.safeBottom && b.y + b.h > bottom ? bottom - b.h : b.y;
        if (ny === b.y) continue;
        const moved = Object.assign({}, b, {
          y: ny
        });
        if (!places.some(o => o !== p && overlap(box(o), moved) > 0 && overlap(box(o), b) === 0)) p.y = ny;
      }
    }
  }
  const t = Math.max(1, Math.min(mw, mh) * .015);
  for (const u of soft.units) {
    // in the master's layer order
    const n = u.node.clone();
    frame.appendChild(n);
    rescaleSafe(n, s);
    let x, y;
    if (u.span) {
      const b = u.box,
        sx = b.x <= t && b.x + b.w >= mw - t,
        sy = b.y <= t && b.y + b.h >= mh - t; // a bar from edge to edge of the master runs from edge to edge of the format
      x = sx ? Math.min(0, b.x * s) : softAnchor(b.x - V.x, b.w, V.w, w, s, false);
      y = sy ? Math.min(0, b.y * s) : softAnchor(b.y - V.y, b.h, V.h, h, s, false);
      if ('resize' in n) n.resize(Math.max(.01, sx ? w - 2 * x : n.width), Math.max(.01, sy ? h - 2 * y : n.height));
    } else {
      const o = blocks.get(u);
      x = o.x + (u.box.x - o.c.x) * s;
      y = o.y + (u.box.y - o.c.y) * s;
    }
    const cur = relBox(n, frame);
    if (cur) {
      n.x += x - cur.x;
      n.y += y - cur.y;
    }
  }
  {
    const small = soft.units.filter(u => u.font > 0 && u.font * s < options.minFont - .01);
    if (small.length) warnings.add(label + ': мелкий текст — ' + small.slice(0, 3).map(u => '«' + u.node.name.slice(0, 24) + '» ' + (u.font * s).toFixed(1) + ' px').join(', ') + (small.length > 3 ? ' и ещё ' + (small.length - 3) : '') + '.');
  }
  frame.setSharedPluginData(DATA_NS, 'size', w + 'x' + h);
  return frame;
}
// Small elements with text that have no role (an age mark, a badge) in a format built by the schemes: each goes to
// the corner it has in the master, level with the logo when both are at the top, and moves on if the place is taken.
function placeExtras(frame, soft, w, h, k, minFont, warnings, label, map, luma) {
  // Worst contrast of a text colour against the background under a spot (null — the background is not analysed).
  const contrast = (b, T) => {
    if (!map || !luma || T === null) return null;
    const N = Math.round(Math.sqrt(luma.length)),
      o = map(0, 0),
      e = map(1, 1);
    let worst = Infinity;
    for (let yy = 0; yy < 3; yy++) for (let xx = 0; xx < 4; xx++) {
      const u = (b.x + b.w * (xx + .5) / 4 - o.x) / (e.x - o.x),
        v = (b.y + b.h * (yy + .5) / 3 - o.y) / (e.y - o.y);
      if (u < 0 || u > 1 || v < 0 || v > 1) continue;
      const L = luma[Math.min(N - 1, Math.floor(v * N)) * N + Math.min(N - 1, Math.floor(u * N))];
      worst = Math.min(worst, (Math.max(L, T) + .05) / (Math.min(L, T) + .05));
    }
    return Number.isFinite(worst) ? worst : null;
  };
  const C = soft.content,
    taken = [];
  for (const c of frame.children) if (Object.values(ROLE_NAMES).includes(c.name)) {
    const b = relBox(c, frame);
    if (b) taken.push(b);
  }
  const logoN = frame.children.find(c => c.name === ROLE_NAMES.logo),
    lb = logoN ? relBox(logoN, frame) : null,
    mg = Math.max(4, .05 * Math.min(w, h));
  for (const u of soft.units) {
    if (u.role || u.span || !u.font || u.box.w * u.box.h > C.w * C.h * .08) continue;
    const scale = Math.min(Math.max(k, Math.min(1, minFont / u.font)), .3 * w / u.box.w, .5 * h / u.box.h),
      ew = u.box.w * scale,
      eh = u.box.h * scale;
    const right = u.box.x + u.box.w / 2 > C.x + C.w / 2,
      top = u.box.y + u.box.h / 2 < C.y + C.h / 2;
    const spot = (r, tp) => {
      const level = tp && lb && lb.y + lb.h / 2 < h * .45,
        mx = level ? Math.max(mg, Math.min(lb.x, w - lb.x - lb.w)) : Math.max(mg, .03 * w);
      return {
        x: r ? w - mx - ew : mx,
        y: level ? lb.y + lb.h / 2 - eh / 2 : tp ? mg : h - mg - eh,
        w: ew,
        h: eh
      };
    };
    // The first free corner where the element reads against the picture; if it reads nowhere, the first free one.
    const open = [spot(right, top), spot(!right, top), spot(right, !top), spot(!right, !top)].filter(b => !taken.some(o => overlap(o, {
        x: b.x - b.h * .6,
        y: b.y - b.h * .3,
        w: b.w + b.h * 1.2,
        h: b.h * 1.6
      }) > 0)),
      T = textLuminance(u.node);
    const place = open.find(b => {
      const c = contrast(b, T);
      return c === null || c >= 3;
    }) || open[0];
    if (!place) {
      warnings.add(label + ': элемент «' + u.node.name.slice(0, 30) + '» не поместился и не перенесён.');
      continue;
    }
    const n = u.node.clone();
    frame.appendChild(n);
    rescaleSafe(n, scale);
    const cur = relBox(n, frame);
    if (cur) {
      n.x += place.x - cur.x;
      n.y += place.y - cur.y;
    }
    taken.push(place);
  }
}
function validSubject(s) {
  if (!record(s)) return null;
  const v = ['x', 'y', 'w', 'h'].map(k => Number(s[k]));
  if (v.some(n => !Number.isFinite(n))) return null;
  const [x, y, w, h] = v;
  if (w < .01 || h < .01 || x < 0 || y < 0 || x + w > 1.001 || y + h > 1.001) return null;
  return {
    x,
    y,
    w,
    h
  };
}
// AI scene from the panel or saved settings. Coordinates are shares of the picture (0–1).
const AI_CLASSES = ['strip', 'wide', 'square', 'tall'];
function validAiScene(raw) {
  if (!record(raw) || typeof raw.hash !== 'string' || !/^[\w:-]{4,80}$/.test(raw.hash)) return null;
  const subject = validSubject(raw.subject);
  if (!subject || subject.w < .02 || subject.h < .02) return null;
  let core = validSubject(raw.core);
  if (core) {
    const x = Math.max(core.x, subject.x),
      y = Math.max(core.y, subject.y),
      r = Math.min(core.x + core.w, subject.x + subject.w),
      b = Math.min(core.y + core.h, subject.y + subject.h);
    core = r - x >= .02 && b - y >= .02 ? {
      x,
      y,
      w: +(r - x).toFixed(4),
      h: +(b - y).toFixed(4)
    } : null;
  }
  const f = record(raw.formats) ? raw.formats : {},
    formats = {};
  for (const k of AI_CLASSES) formats[k] = f[k] === 'core' && core ? 'core' : 'whole';
  const anchor = raw.anchor === 'center' || raw.anchor === 'bottom' ? raw.anchor : 'top';
  return {
    hash: raw.hash,
    model: String(raw.model || '').slice(0, 80),
    label: String(raw.label || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 60),
    subject,
    core,
    anchor,
    formats
  };
}
// Class of proportions used by AI framing: strips, horizontals, near-square and verticals.
function aspectClass(w, h) {
  const r = w / h;
  return r >= 4 ? 'strip' : r >= 1.55 ? 'wide' : r > .88 ? 'square' : 'tall';
}
// Object box and alignment for one format from the AI scene (null — AI framing is off or there is no answer).
function aiFraming(o, w, h) {
  if (!o.useAi || !o.aiScene || o.subjectManual) return null;
  const a = o.aiScene,
    core = a.formats[aspectClass(w, h)] === 'core' && a.core;
  return {
    subject: core ? a.core : a.subject,
    anchor: a.anchor,
    core: !!core
  };
}
function validLuma(g) {
  return Array.isArray(g) && [16, 24, 32, 48, 64].some(n => n * n === g.length) && g.every(v => typeof v === 'number' && v >= 0 && v <= 1) ? g : null;
}
// Campaign name for file names: latin/cyrillic letters, digits, - and _.
function cleanCampaign(v) {
  return String(v || '').trim().replace(/\s+/g, '-').replace(/[^A-Za-z0-9А-Яа-яЁё_-]/g, '').slice(0, 40);
}
function hexOrUndef(v) {
  return /^#[\da-f]{6}$/i.test(String(v || '')) ? String(v) : undefined;
}
function validAlternates(raw) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw) || raw.length > 3) throw new Error('Дополнительных мастеров может быть не больше трёх.');
  const seen = new Set(),
    out = [];
  for (const a of raw) {
    if (!record(a) || typeof a.id !== 'string' || !/^[\w:;-]{3,60}$/.test(a.id)) throw new Error('Неверный дополнительный мастер.');
    if (seen.has(a.id)) continue;
    seen.add(a.id);
    out.push({
      id: a.id,
      rims: adColors(a.rims),
      core: validSubject(a.core),
      subject: validSubject(a.subject),
      luma: validLuma(a.luma),
      busy: validLuma(a.busy),
      tint: hexOrUndef(a.tint),
      shade: hexOrUndef(a.shade),
      edge: hexOrUndef(a.edge) || null,
      aiScene: validAiScene(a.aiScene)
    });
  }
  return out;
}
function normalizeOptions(input) {
  const options = {
    logoWidth: typeof input.logoWidth === 'number' && Number.isFinite(input.logoWidth) && input.logoWidth > 0 ? clamp(input.logoWidth, 4, 50) : 0,
    ctaAnchor: ['left', 'center', 'right'].includes(input.ctaAnchor || '') ? input.ctaAnchor : 'auto',
    fixCta: input.fixCta !== false,
    blendEdges: input.blendEdges !== false,
    lockSize: input.lockSize === true,
    rims: adColors(input.rims),
    framing: sfClean(input.framing),
    protect: input.protect !== false,
    autoInk: input.autoInk !== false,
    checkRender: input.checkRender !== false,
    enforceMinFont: input.enforceMinFont !== false,
    variantOverrides: validateOverrides(input.variantOverrides),
    preserveMaster: input.preserveMaster === true,
    visualMode: ['background', 'block'].includes(input.visualMode || '') ? input.visualMode : 'auto',
    background: input.background,
    fit: input.fit === 'contain' ? 'contain' : 'cover',
    focusX: clamp(Number(input.focusX) || 0, 0, 100),
    focusY: clamp(Number(input.focusY) || 0, 0, 100),
    zoom: clamp(Number(input.zoom) || 100, 100, 500),
    minFont: clamp(Number(input.minFont) || 12, 6, 48),
    headlineScale: 1,
    visualSide: ['left', 'auto'].includes(input.visualSide) ? input.visualSide : 'right',
    fade: !!input.fade,
    trimLogo: !!input.trimLogo,
    outlineMissing: !!input.outlineMissing,
    aiPlan: String(input.aiPlan || ''),
    subject: validSubject(input.subject),
    luma: validLuma(input.luma),
    scrim: input.scrim !== false,
    tint: hexOrUndef(input.tint),
    shade: hexOrUndef(input.shade),
    edge: hexOrUndef(input.edge) || null,
    extend: input.extend !== false,
    alternates: validAlternates(input.alternates),
    platforms: Array.isArray(input.platforms) ? PLATFORMS.map(p => p.id).filter(id => input.platforms.includes(id)) : [],
    campaign: cleanCampaign(input.campaign),
    placement: ['fixed', 'master'].includes(input.placement || '') ? input.placement : 'auto',
    textPos: ['top', 'bottom', 'left', 'right'].includes(input.textPos || '') ? input.textPos : 'auto',
    busy: validLuma(input.busy),
    fillColor: input.fillColor === 'custom' ? 'custom' : 'edge',
    imageFit: FITS.includes(input.imageFit || '') ? input.imageFit : input.imageFit === undefined && input.extend === false ? 'fill' : 'auto',
    useAi: !!input.useAi,
    aiScene: validAiScene(input.aiScene),
    subjectManual: !!input.subjectManual && !!validSubject(input.subject)
  };
  rgb(options.background);
  return options;
}
// One prepared source per master: roles, prepared assets, metrics and the exact-copy template.

function aspectDistance(m, w, h) {
  return Math.abs(Math.log(w / h / (m.width / m.height)));
}
// The master whose proportions are closest to the format; ties go to the primary master.
function pickSource(list, w, h) {
  let best = list[0];
  for (const s of list) if (aspectDistance(s.master, w, h) < aspectDistance(best.master, w, h) - 1e-9) best = s;
  return best;
}
async function rolesFor(master) {
  const saved = readSettings(master);
  if (saved) {
    let ok = true;
    for (const k of ROLE_KEYS) {
      const id = saved.roles[k];
      if (!id) continue;
      const n = await figma.getNodeByIdAsync(id);
      if (!n || !isInside(n, master) || 'absoluteBoundingBox' in n && offMaster(n, master)) {
        ok = false;
        break;
      }
    }
    if (ok) return saved.roles;
  }
  return analyze(master).roles;
}
async function alternateSources(primary, options, warnings) {
  const out = [];
  for (const a of options.alternates || []) {
    var _readSettings, _saved$framing;
    const m = await figma.getNodeByIdAsync(a.id);
    if (!m || !isMaster(m) || m.removed || !isInside(m, figma.currentPage) || m.id === primary.id || isInside(m, primary) || isInside(primary, m)) {
      warnings.add('Дополнительный мастер недоступен на этой странице — его форматы собраны из основного.');
      continue;
    }
    const saved = (_readSettings = readSettings(m)) === null || _readSettings === void 0 ? void 0 : _readSettings.options;
    // Per-format settings still apply; their focus point refers to the primary picture, so it is left out here.
    const overrides = {};
    for (const [k, v] of Object.entries(options.variantOverrides || {})) {
      const rest = Object.assign({}, v);
      delete rest.focusX;
      delete rest.focusY;
      overrides[k] = rest;
    }
    let bg = options.background;
    try {
      bg = analyze(m).background;
    } catch (_e) {}
    const own = Object.assign({}, options, {
      framing: Object.assign({}, sfClean(options.framing), {
        core: saved !== null && saved !== void 0 && saved.subjectManual ? (saved === null || saved === void 0 || (_saved$framing = saved.framing) === null || _saved$framing === void 0 ? void 0 : _saved$framing.core) || null : a.core || null
      }),
      subjectManual: !!(saved !== null && saved !== void 0 && saved.subjectManual),
      background: bg,
      alternates: [],
      variantOverrides: overrides,
      aiScene: a.aiScene || null,
      subject: a.subject || (saved === null || saved === void 0 ? void 0 : saved.subject) || null,
      luma: a.luma || null,
      busy: a.busy || null,
      rims: a.rims,
      tint: a.tint,
      shade: a.shade,
      edge: a.edge || null,
      visualMode: (saved === null || saved === void 0 ? void 0 : saved.visualMode) || options.visualMode
    });
    out.push({
      master: m,
      roles: await rolesFor(m),
      options: own,
      sources: {},
      assets: {},
      metrics: null,
      template: null,
      ready: false,
      primary: false
    });
  }
  return out;
}
function freeSide(t) {
  const sides = [{
    x: 0,
    y: 0,
    w: 1,
    h: t.y
  }, {
    x: 0,
    y: t.y + t.h,
    w: 1,
    h: 1 - t.y - t.h
  }, {
    x: 0,
    y: 0,
    w: t.x,
    h: 1
  }, {
    x: t.x + t.w,
    y: 0,
    w: 1 - t.x - t.w,
    h: 1
  }].filter(r => r.w > .15 && r.h > .15);
  if (!sides.length) return null;
  sides.sort((a, b) => b.w * b.h - a.w * a.h);
  const r = sides[0];
  return {
    x: r.x,
    y: r.y,
    w: Math.min(1, r.w),
    h: Math.min(1, r.h)
  };
}
async function prepareSource(src, stage, warnings, needAdapt, needExact, needSoft) {
  const {
    master,
    options
  } = src;
  if (needExact && !src.template) src.template = await prepareMaster(master, stage, options, warnings, src.roles);
  if (!needAdapt || src.ready) {
    if (needExact && !src.ready) {
      for (const k of ROLE_KEYS) {
        const id = src.roles[k];
        if (!id) continue;
        const n = await figma.getNodeByIdAsync(id);
        if (n && isDesign(n) && isInside(n, master)) src.sources[k] = n;
      }
      options.isBackground = !!src.sources.visual && backgroundMode(src.sources.visual, master, options.visualMode, options.imageFit);
    }
    return;
  }
  const sources = {},
    roles = src.roles,
    where = src.primary ? '' : ' (мастер «' + master.name + '»)';
  for (const key of ROLE_KEYS) {
    if (!roles[key]) continue;
    const n = await figma.getNodeByIdAsync(roles[key]);
    if (!n || !isDesign(n) || !isInside(n, master) || n.id === master.id && !(key === 'visual' && imagePaint(master))) throw new Error(ROLE_NAMES[key] + ': выберите слой внутри текущего мастера' + where + '.');
    sources[key] = n;
  }
  // Roles saved before 1.9 may hold only the logo mark: the whole lockup is taken when no other role is inside it.
  if (sources.logo) {
    const up = logoLockup(sources.logo, master);
    if (up && !ROLE_KEYS.some(k => k !== 'logo' && sources[k] && (isInside(sources[k], up) || isInside(up, sources[k])))) sources.logo = up;
  }
  options.isBackground = !!sources.visual && backgroundMode(sources.visual, master, options.visualMode, options.imageFit);
  // A large picture taken as a separate block is usually a background the detection missed (e.g. partly transparent edges).
  {
    var _sources$visual;
    const v = (_sources$visual = sources.visual) === null || _sources$visual === void 0 ? void 0 : _sources$visual.absoluteBoundingBox,
      mb = master.absoluteBoundingBox;
    if (v && mb && !options.isBackground && options.visualMode !== 'block') {
      const ix = Math.max(0, Math.min(v.x + v.width, mb.x + mb.width) - Math.max(v.x, mb.x)),
        iy = Math.max(0, Math.min(v.y + v.height, mb.y + mb.height) - Math.max(v.y, mb.y));
      if (ix * iy >= mb.width * mb.height * .6) warnings.add('Изображение' + where + ' занимает большую часть мастера, но обработано как отдельный блок. Чтобы картинка растягивалась на весь баннер, выберите «Изображение и композиция» → «Масштаб картинки» → «Заполнять баннер».');
    }
  }
  if (!sources.headline && !sources.visual) throw new Error('Назначьте хотя бы заголовок или изображение' + where + '.');
  const entries = ROLE_KEYS.filter(k => sources[k] && sources[k].id !== master.id).map(k => [k, sources[k]]);
  for (let i = 0; i < entries.length; i++) for (let j = i + 1; j < entries.length; j++) if (isInside(entries[i][1], entries[j][1]) || isInside(entries[j][1], entries[i][1])) throw new Error('Роли «' + ROLE_NAMES[entries[i][0]] + '» и «' + ROLE_NAMES[entries[j][0]] + '» пересекаются' + where + '. Выберите независимые слои.');
  for (const t of descendants(master).filter(n => n.type === 'TEXT')) if (!entries.some(([, n]) => isInside(t, n))) warnings.add('Для форматов, которые собираются по схемам, не назначен текст' + where + ': «' + t.characters.slice(0, 50) + '».');
  const assets = {};
  for (const key of ROLE_KEYS) if (sources[key] && sources[key].id !== master.id) assets[key] = await prepareAsset(sources[key], key, stage, options, warnings, master);
  const scene = !!options.isBackground && !!sources.visual && coversMaster(sources.visual, master);
  if (scene) assets.visual = sceneBackground(master, stage, sources);else if (options.isBackground && assets.visual && sources.visual) assets.visual = masterBackground(assets.visual, sources.visual, master, stage);
  // The scene already holds the master's backdrop; otherwise it is carried separately, under the picture and the text.
  if (!scene) {
    const b = masterBackdrop(master, stage, sources);
    if (b) assets.backdrop = b;
  }
  src.sources = sources;
  src.assets = assets;
  src.metrics = masterMetrics(sources, assets, master);
  src.ready = true;
  // Logo over text is allowed only when the master itself has it.
  {
    var _sources$logo;
    const l = (_sources$logo = sources.logo) === null || _sources$logo === void 0 ? void 0 : _sources$logo.absoluteBoundingBox;
    src.logoOverText = !!l && ['headline', 'date', 'body'].some(r => {
      var _sources$r;
      const t = (_sources$r = sources[r]) === null || _sources$r === void 0 ? void 0 : _sources$r.absoluteBoundingBox;
      return !!t && overlap({
        x: l.x,
        y: l.y,
        w: l.width,
        h: l.height
      }, {
        x: t.x,
        y: t.y,
        w: t.width,
        h: t.height
      }) > 0;
    });
  }
  // Without a detected object, the picture's content is taken to be where the master has no text:
  // the largest side of the master left free by the text block. Designers put text over empty space.
  if (options.isBackground && !options.subject && src.metrics.textBox) {
    options.subject = freeSide(src.metrics.textBox);
    options.subjectGuessed = !!options.subject;
  }
  if (options.isBackground && !options.luma) warnings.add('Фон' + where + ' не проверен на контраст. Дождитесь анализа превью и повторите запуск.');
  // Formats close to this master keep its composition; if the master cannot be read that way, they use the schemes.
  if (needSoft) try {
    src.soft = await prepareSoft(src, sources, stage, warnings);
  } catch (e) {
    src.soft = null;
    warnings.add('Адаптация мастера' + where + ' недоступна (' + messageText(e) + ') — близкие форматы собраны по схемам.');
  }
  // With a picture block the schemes also keep what the master has behind everything: large glows, plates, gradients.
  if (!options.isBackground && src.soft && descendants(src.soft.scene, 3000).some(n => !('children' in n) && paintVisible(n))) assets.backdrop = src.soft.scene;
}
// Share of the object box covered by text, button and logo.
function coveredShare(object, boxes) {
  const a = area(object);
  return a > 0 ? Math.min(1, boxes.reduce((t, b) => t + overlap(object, b), 0) / a) : 0;
}
function objectClear(frame, src, subject, map, w, h) {
  if (!map) return false;
  const mb = src.master.absoluteBoundingBox,
    roles = ['headline', 'date', 'body', 'cta', 'logo'];
  const a = map(subject.x, subject.y),
    c = map(subject.x + subject.w, subject.y + subject.h),
    obj = {
      x: a.x,
      y: a.y,
      w: c.x - a.x,
      h: c.y - a.y
    };
  if (area(obj) <= 0 || overlap(obj, {
    x: 0,
    y: 0,
    w,
    h
  }) / area(obj) < PROTECTED_VISIBLE) return false;
  const now = frame.children.filter(n => roles.some(r => n.name === ROLE_NAMES[r])).map(n => relBox(n, frame)).filter(b => !!b);
  const was = roles.map(r => {
    var _src$sources$r;
    return (_src$sources$r = src.sources[r]) === null || _src$sources$r === void 0 ? void 0 : _src$sources$r.absoluteBoundingBox;
  }).filter(b => !!b).map(b => ({
    x: b.x - mb.x,
    y: b.y - mb.y,
    w: b.width,
    h: b.height
  }));
  return coveredShare(obj, now) <= coveredShare({
    x: subject.x * mb.width,
    y: subject.y * mb.height,
    w: subject.w * mb.width,
    h: subject.h * mb.height
  }, was) + .04;
}
// A separate check for every path, including exact copies and vector outlines.

const QA_ROLES = ['headline', 'date', 'body', 'cta', 'mark', 'logo'];
function qaNodes(frame, exact) {
  const out = {};
  if (exact) {
    for (const n of allDesignNodes(frame)) {
      const key = n.getSharedPluginData(DATA_NS, 'qaRole');
      if (ROLE_KEYS.includes(key) && !out[key]) out[key] = n;
    }
  } else {
    for (const k of QA_ROLES) {
      const n = frame.children.find(a => a.name === ROLE_NAMES[k]);
      if (n && isDesign(n)) out[k] = n;
    }
  }
  return out;
}
function qaSolid(node) {
  // Never claim full coverage for a multicolour or translucent mark.
  const paints = [],
    colors = new Set();
  let ink = [];
  for (const n of [node, ...descendants(node, 800)]) {
    var _p$opacity8;
    if (n.visible === false || !('fills' in n)) continue;
    if (!Array.isArray(n.fills)) return null;
    const fills = n.fills.filter(p => {
      var _p$opacity7;
      return p.visible !== false && ((_p$opacity7 = p.opacity) !== null && _p$opacity7 !== void 0 ? _p$opacity7 : 1) > .01;
    });
    if (!fills.length) continue;
    const p = fills[0];
    if (fills.length > 1 || p.type !== 'SOLID' || ((_p$opacity8 = p.opacity) !== null && _p$opacity8 !== void 0 ? _p$opacity8 : 1) < .98 || n.opacity < .98) return null;
    ink = [p.color.r, p.color.g, p.color.b].map(x => Math.round(x * 255));
    colors.add(ink.join(','));
    paints.push(n);
  }
  return colors.size === 1 && paints.length ? {
    paints,
    ink
  } : null;
}
function qaBox(subject, map) {
  const a = map(subject.x, subject.y),
    b = map(subject.x + subject.w, subject.y + subject.h);
  return {
    x: a.x,
    y: a.y,
    w: b.x - a.x,
    h: b.y - a.y
  };
}
function masterCoverage(src, subject) {
  const b = src.master.absoluteBoundingBox;
  if (!b) return 0;
  const obj = qaBox(subject, (u, v) => ({
    x: u * b.width,
    y: v * b.height
  }));
  const labels = QA_ROLES.map(r => {
    var _src$sources$r2;
    return (_src$sources$r2 = src.sources[r]) === null || _src$sources$r2 === void 0 ? void 0 : _src$sources$r2.absoluteBoundingBox;
  }).filter(n => !!n).map(t => ({
    x: t.x - b.x,
    y: t.y - b.y,
    w: t.width,
    h: t.height
  }));
  return coveredShare(obj, labels);
}
function qaGeometry(frame, src, opts, exact, map, nodes, report) {
  const w = frame.width,
    h = frame.height,
    errors = [];
  const fail = (code, text, level = 'failed') => errors.push({
    code,
    text,
    level
  });
  const rects = [];
  for (const role of QA_ROLES) {
    const n = nodes[role],
      name = ROLE_NAMES[role];
    if (!n) {
      if (src.roles[role]) fail('missing', 'Не найден слой «' + name + '» в результате.');
      continue;
    }
    const b = relBox(n, frame);
    if (!b || !n.visible || n.opacity < .01) {
      fail('hidden', 'Слой «' + name + '» не виден.');
      continue;
    }
    if (exact && (b.x < -1 || b.y < -1 || b.x + b.w > w + 1 || b.y + b.h > h + 1)) fail('bounds', name + ' выходит за границы.');
    rects.push({
      r: role,
      b
    });
    if (role !== 'logo') {
      const fs = effectiveFont(n);
      if (!fs) fail('font-unknown', name + ' в кривых. Кегль неизвестен.', 'warning');else if (fs < opts.minFont - .01) fail('small', name + ' — ' + fs.toFixed(1) + ' px при минимуме ' + opts.minFont + ' px.', opts.enforceMinFont && (role === 'cta' || role === 'headline') ? 'failed' : 'warning');
      if (role === 'cta') {
        const t = descendants(n).filter(x => x.type === 'TEXT');
        for (const z of t) {
          const bb = relBox(z, frame);
          if (bb && overlap(bb, b) < area(bb) * .97) fail('label-clipped', 'Подпись выходит за пределы кнопки.');
        }
      }
    }
  }
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i],
      b = rects[j],
      minArea = Math.min(area(a.b), area(b.b));
    if (!minArea || overlap(a.b, b.b) <= minArea * .02) continue;
    const logo = a.r === 'logo' || b.r === 'logo',
      btn = a.r === 'cta' || b.r === 'cta';
    if (logo && !btn && src.logoOverText) continue;
    if (!exact && logo && !btn && !src.logoOverText && report.mode === 'Схема') continue; // already checked by checkGeometry
    fail('collision', ROLE_NAMES[a.r] + ' и ' + ROLE_NAMES[b.r] + ' пересекаются.', exact ? 'warning' : 'failed');
  }
  if (opts.isBackground && opts.subject && !opts.subjectGuessed && map) {
    const obj = qaBox(opts.subject, map),
      vis = area(obj) ? overlap(obj, {
        x: 0,
        y: 0,
        w,
        h
      }) / area(obj) : 0;
    const share = coveredShare(obj, rects.map(r => r.b)),
      original = masterCoverage(src, opts.subject);
    report.visible = Math.round(vis * 1000) / 10;
    report.overlap = Math.round(share * 1000) / 10;
    if (!exact && share > Math.max(.05, original + .04)) fail('occlusion', 'Элементы занимают ' + report.overlap + '% рамки объекта. В мастере ' + Math.round(original * 100) + '%.', 'warning');
  } else if (!exact && src.roles.visual && (!opts.subject || opts.subjectGuessed)) {
    fail('no-object', 'Нет точной рамки объекта. Проверьте кадрирование.', 'warning');
  }
  if (opts.isBackground && opts.subject && !opts.subjectGuessed && !map) fail('no-object-map', 'Нет координат главного объекта в результате. Проверьте кадрирование.', 'warning');
  if (!opts.isBackground && src.roles.visual && opts.subject && !opts.subjectGuessed) {
    const viewport = frame.children.find(c => c.name === 'Изображение · кадрирование');
    const art = exact ? nodes.visual : viewport && 'children' in viewport ? viewport.children[0] : null;
    const picture = art && relBox(art, frame),
      clip = viewport && relBox(viewport, frame);
    if (picture && art && Math.abs(art.rotation || 0) < .01) {
      const obj = qaBox(opts.subject, (u, v) => ({
        x: picture.x + u * picture.w,
        y: picture.y + v * picture.h
      }));
      const X = clip ? Math.max(0, clip.x) : 0,
        Y = clip ? Math.max(0, clip.y) : 0;
      const win = {
        x: X,
        y: Y,
        w: (clip ? Math.min(w, clip.x + clip.w) : w) - X,
        h: (clip ? Math.min(h, clip.y + clip.h) : h) - Y
      };
      const share = area(obj) > 0 ? overlap(obj, win) / area(obj) : 0;
      report.visible = Math.round(share * 1000) / 10;
      report.overlap = Math.round(coveredShare(obj, rects.map(r => r.b)) * 1000) / 10;
      if (share < PROTECTED_VISIBLE) fail('protected', 'В блоке изображения видно ' + report.visible + '% рамки объекта.', 'warning');
    } else fail('block-unknown', 'Проверьте кадрирование блока изображения вручную.', 'warning');
  }
  if (!rects.length && !src.roles.visual) fail('empty', 'Не найдены видимые роли.', 'warning');
  return errors;
}
function inspectRoles(frame, nodes, issues) {
  const items = [];
  const warn = text => issues.push({
    level: 'warning',
    code: 'ink',
    text
  });
  for (const role of QA_ROLES) {
    const root = nodes[role];
    if (!root) continue;
    const live = [root, ...descendants(root, 800)].filter(x => x.type === 'TEXT' && x.visible && x.characters.trim().length > 0);
    // Keep a button's background in place when measuring its label.
    if (role === 'cta' && !live.length) {
      warn('У кнопки нет доступной текстовой подписи для замера.');
      continue;
    }
    const labels = role === 'logo' || !live.length ? [root] : live;
    for (const n of labels) {
      const b = relBox(n, frame),
        sol = qaSolid(n);
      if (!b || !sol || !(b.w > 0 && b.h > 0) || root.opacity < .98) {
        warn(ROLE_NAMES[role] + ' — сложная заливка или прозрачность. Проверьте контраст вручную.');
        continue;
      }
      const fs = role === 'logo' ? 0 : effectiveFont(n);
      items.push(Object.assign({}, {
        node: n
      }, sol, {
        box: b,
        role,
        size: fs,
        target: role === 'logo' || fs >= 24 ? 3 : 4.5
      }));
    }
  }
  // An unassigned text layer is not silently treated as checked.
  const other = descendants(frame, 3000).some(t => t.type === 'TEXT' && t.characters.trim() && !QA_ROLES.some(r => nodes[r] && isInside(t, nodes[r])));
  if (other) warn('Дополнительный текст без роли требует визуальной проверки.');
  return items;
}
let qaSeq = 0;
const qaWait = new Map();
function finishPixelJob(id, raw) {
  const resolve = qaWait.get(id);
  if (resolve) resolve(raw);
}
async function sampleFinal(frame, items) {
  if (!items.length || cancelled) return null;
  const w = frame.width,
    h = frame.height,
    long = Math.max(w, h);
  const settings = {
    format: 'PNG',
    useAbsoluteBounds: true,
    contentsOnly: true,
    colorProfile: 'SRGB',
    constraint: {
      type: 'SCALE',
      value: Math.min(1, 1440 / long)
    }
  };
  const full = await frame.exportAsync(settings);
  if (cancelled) return null;
  const prev = [];
  let bg;
  try {
    for (const item of items) {
      prev.push({
        n: item.node,
        value: item.node.opacity
      });
      item.node.opacity = 0;
    }
    bg = await frame.exportAsync(settings);
  } finally {
    for (const entry of prev.reverse()) if (!entry.n.removed) entry.n.opacity = entry.value;
  }
  if (cancelled) return null;
  const job = ++qaSeq;
  const raw = await new Promise(resolve => {
    const timer = setTimeout(() => finishPixelJob(job, null), 8000);
    qaWait.set(job, data => {
      qaWait.delete(job);
      clearTimeout(timer);
      resolve(data);
    });
    try {
      send({
        type: 'qa-pixels',
        job,
        w,
        h,
        full,
        bg,
        items: items.map(x => ({
          box: x.box,
          ink: x.ink,
          target: x.target
        }))
      });
    } catch (_e) {
      finishPixelJob(job, null);
    }
  });
  const metric = x => typeof x === 'number' && Number.isFinite(x) && x >= 0;
  if (!Array.isArray(raw) || raw.length !== items.length || raw.some(t => !record(t) || ![t.q, t.n, t.light, t.dark, t.below].every(metric))) return null;
  return raw;
}
function behindTexts(frame, items, nodes, light) {
  const boxes = items.map(t => t.box),
    w = frame.width,
    h = frame.height;
  const x = Math.min(...boxes.map(b => b.x)),
    y = Math.min(...boxes.map(b => b.y)),
    right = Math.max(...boxes.map(b => b.x + b.w)),
    bottom = Math.max(...boxes.map(b => b.y + b.h));
  const pad = Math.max(2, Math.min(w, h) * .027);
  const X = Math.max(0, x - pad),
    Y = Math.max(0, y - pad),
    R = Math.min(w, right + pad),
    B = Math.min(h, bottom + pad);
  const under = {
    x: X,
    y: Y,
    w: R - X,
    h: B - Y
  };
  if (under.w < 1 || under.h < 1) return null;
  for (const k of ['logo', 'cta']) {
    const n = nodes[k],
      b = n && relBox(n, frame);
    if (b && overlap(b, under) > .01 * area(b)) return null;
  }
  const idx = frame.children.findIndex(t => QA_ROLES.some(r => r !== 'logo' && r !== 'cta' && nodes[r] && t.id === nodes[r].id));
  if (idx < 0) return null;
  const plate = figma.createRectangle();
  frame.insertChild(idx, plate);
  plate.name = 'Контраст · подложка текста';
  plate.resize(under.w, under.h);
  plate.x = X;
  plate.y = Y;
  plate.cornerRadius = Math.min(pad * .85, under.w / 3, under.h / 3);
  plate.fills = [{
    type: 'SOLID',
    color: rgb(light ? '#FFFFFF' : '#101B32'),
    opacity: light ? .86 : .76
  }];
  return plate;
}
async function validatePixels(frame, nodes, opts, exact, report, issues) {
  const warn = text => issues.push({
    level: 'warning',
    code: 'contrast',
    text
  });
  if (!QA_ROLES.some(r => nodes[r])) return;
  if (!opts.checkRender) {
    warn('Проверка итогового изображения отключена.');
    return;
  }
  const items = inspectRoles(frame, nodes, issues);
  if (!items.length) return;
  let m = await sampleFinal(frame, items);
  if (!m) {
    warn('Не удалось измерить контраст готового баннера.');
    return;
  }
  const copy = items.map((_, i) => i).filter(i => !['logo', 'cta', 'mark'].includes(items[i].role));
  const bad = (x, i) => x.n === 0 || x.q < items[i].target;
  const improve = copy.some(i => bad(m[i], i));
  const editable = copy.every(i => items[i].paints.every(n => n.type === 'TEXT' || n.type === 'VECTOR' || n.type === 'BOOLEAN_OPERATION' || n.type === 'GROUP' || n.type === 'FRAME'));
  const white = copy.every(i => Math.min(...items[i].ink) > 208),
    black = copy.every(i => Math.max(...items[i].ink) < 82);
  // Respect exact copies, brand colours, mixed paints, logos and locked instances.
  if (!exact && improve && !cancelled && copy.length && editable && (white || black) && !issues.some(e => e.code === 'ink' && !e.text.startsWith(ROLE_NAMES.mark + ' —')) && !copy.some(i => items[i].node.locked || items[i].node.type === 'INSTANCE')) {
    const next = white ? 'dark' : 'light';
    const invert = opts.autoInk && copy.every(i => m[i].n && m[i][next] >= items[i].target + .15);
    const changed = [];
    const prevInk = items.map(x => x.ink);
    let plate = null,
      accept = false;
    try {
      if (invert) {
        const color = rgb(white ? '#101B32' : '#FFFFFF');
        for (const i of copy) {
          for (const n of items[i].paints) if ('fills' in n && Array.isArray(n.fills)) {
            if (n.fills.some(p => {
              var _p$boundVariables;
              return p.type === 'SOLID' && ((_p$boundVariables = p.boundVariables) === null || _p$boundVariables === void 0 ? void 0 : _p$boundVariables.color);
            })) throw Error('Заливка связана с переменной.');
            changed.push({
              n,
              fills: cloneData(n.fills)
            });
            n.fills = n.fills.map(p => p.type === 'SOLID' ? Object.assign({}, p, {
              color
            }) : p);
          }
          items[i].ink = white ? [16, 27, 50] : [255, 255, 255];
        }
      } else if (opts.scrim !== false) plate = behindTexts(frame, copy.map(i => items[i]), nodes, black);
      if (plate || changed.length) {
        const after = await sampleFinal(frame, items);
        if (after && copy.every(i => !bad(after[i], i)) && items.every((_, i) => bad(m[i], i) || !bad(after[i], i))) {
          m = after;
          accept = true;
          report.adjustments.push(plate ? 'Локальная подложка' : white ? 'Тёмный текст' : 'Светлый текст');
        }
      }
    } catch (_e) {/* A failed style correction is rolled back, then the original measurements are reported. */} finally {
      if (!accept) {
        if (plate && !plate.removed) plate.remove();
        for (const o of changed.reverse()) if ('fills' in o.n) o.n.fills = cloneData(o.fills);
        items.forEach((v, i) => v.ink = prevInk[i]);
      }
    }
  }
  // Only neutral, unbound CTA labels are eligible. The button fill is never edited.
  if (!exact && opts.fixCta && opts.autoInk && !cancelled) {
    const edits = [];
    let accepted = false;
    try {
      for (let i = 0; i < items.length; i++) {
        var _n$fills$0$boundVaria;
        const t = items[i],
          n = t.node,
          s = m[i];
        if (t.role !== 'cta' || n.type !== 'TEXT' || !s.n || !bad(s, i) || n.fillStyleId || n.textStyleId || !Array.isArray(n.fills) || n.fills.length !== 1 || n.fills[0].type !== 'SOLID' || (_n$fills$0$boundVaria = n.fills[0].boundVariables) !== null && _n$fills$0$boundVaria !== void 0 && _n$fills$0$boundVaria.color) continue;
        let protectedLayer = false;
        for (let a = n; a && a !== frame; a = a.parent) {
          if (a.type === 'INSTANCE' || a.type === 'COMPONENT' || 'locked' in a && a.locked) {
            protectedLayer = true;
            break;
          }
        }
        if (protectedLayer || Math.max(...t.ink) - Math.min(...t.ink) > 38) continue;
        const toDark = Math.min(...t.ink) > 208;
        if (!toDark && Math.max(...t.ink) >= 82) continue;
        if ((toDark ? s.dark : s.light) < t.target + .15) continue;
        edits.push({
          i,
          n,
          fills: cloneData(n.fills),
          ink: t.ink
        });
        n.fills = [Object.assign({}, n.fills[0], {
          color: rgb(toDark ? '#101B32' : '#FFFFFF')
        })];
        t.ink = toDark ? [16, 27, 50] : [255, 255, 255];
      }
      if (edits.length) {
        const after = await sampleFinal(frame, items);
        if (after && !cancelled && edits.every(e => after[e.i].n > 0 && !bad(after[e.i], e.i)) && items.every((_, i) => bad(m[i], i) || !bad(after[i], i))) {
          m = after;
          accepted = true;
          report.adjustments.push('Контраст подписи кнопки');
        }
      }
    } catch (_err) {/* Roll back a failed edit or unavailable measurement. */} finally {
      if (!accepted) for (const e of edits) {
        items[e.i].ink = e.ink;
        try {
          e.n.fills = e.fills;
        } catch (_e) {
          warn('Проверьте цвет подписи кнопки.');
        }
      }
    }
  }

  // Independently protect a pale age label on bright photography.
  const k = items.findIndex(t => t.role === 'mark');
  if (!exact && !cancelled && opts.scrim !== false && k >= 0 && bad(m[k], k) && (Math.min(...items[k].ink) > 208 || Math.max(...items[k].ink) < 82)) {
    let backing = null,
      accepted = false;
    try {
      backing = behindTexts(frame, [items[k]], nodes, Math.max(...items[k].ink) < 82);
      if (backing) {
        backing.name = 'Контраст · маркировка';
        const after = await sampleFinal(frame, items);
        if (after && !bad(after[k], k) && items.every((_, i) => bad(m[i], i) || !bad(after[i], i))) {
          m = after;
          accepted = true;
          report.adjustments.push('Подложка маркировки');
        }
      }
    } catch (_err) {/* Preserve measured warning on failure. */} finally {
      if (backing && !accepted && !backing.removed) backing.remove();
    }
  }
  for (let i = 0; i < items.length; i++) {
    const t = items[i],
      v = m[i],
      name = ROLE_NAMES[t.role];
    report.readings.push({
      role: t.role,
      px: +t.size.toFixed(2),
      ratio: +v.q.toFixed(2),
      target: t.target,
      low: v.below
    });
    if (!v.n) warn(name + ' — недостаточно различимых пикселей для проверки.');else if (bad(v, i)) warn(name + ' — контраст ' + v.q.toFixed(2) + ':1 при ориентире ' + t.target + ':1.');
  }
}

// A picture without individual roles must not have its baked-in lettering
// cropped in automatic mode. Keep the whole artwork, with two margins.
function singleImageFrame(src, parent, w, h, opts, geo) {
  const f = figma.createFrame();
  parent.appendChild(f);
  f.resize(w, h);
  f.name = w + '×' + h + ' · Изображение целиком';
  f.clipsContent = true;
  f.fills = [{
    type: 'SOLID',
    color: rgb(edgeHex(opts))
  }];
  const art = src.assets.visual;
  const n = art.clone();
  f.appendChild(n);
  resetPosition(n);
  const k = Math.min(w / art.width, h / art.height);
  rescaleSafe(n, k);
  n.x = (w - n.width) / 2;
  n.y = (h - n.height) / 2;
  geo.map = (u, v) => ({
    x: n.x + u * n.width,
    y: n.y + v * n.height
  });
  f.setSharedPluginData(DATA_NS, 'size', w + 'x' + h);
  f.exportSettings = [{
    format: 'PNG',
    suffix: '',
    constraint: {
      type: 'SCALE',
      value: 1
    }
  }];
  return f;
}
const previewTemp = new Set();
if (typeof figma.on === 'function') figma.on('close', () => {
  for (const t of previewTemp) try {
    if (!t.removed) t.remove();
  } catch (_e) {}
  previewTemp.clear();
});
async function generate(master, roles, rawSizes, input, progress = () => {}, isCancelled = () => false, widthLimit = Infinity, previewOnly = false) {
  const sizes = validateSizes(rawSizes),
    options = normalizeOptions(input),
    ai = validatePlan(options.aiPlan, sizes),
    warnings = new Set();
  const list = [{
    master,
    roles,
    options,
    sources: {},
    assets: {},
    metrics: null,
    template: null,
    ready: false,
    primary: true
  }, ...(await alternateSources(master, options, warnings))];
  // A wide subject can be a pair of interacting characters. Keep the whole
  // region, add headroom and expose the uncertainty instead of dropping it.
  for (const src of list) {
    src.reserve = hasReserve(src.master, src.roles.visual ? await figma.getNodeByIdAsync(src.roles.visual) : null);
    const sj = src.options.subject;
    if (sj && !src.options.subjectManual && !(src.options.useAi && src.options.aiScene)) {
      src.options.uncertain = sj.w >= .90 || sj.h >= .90 || sj.w * sj.h >= .65;
      const dx = sj.w * .045,
        dy = sj.h * .085,
        x = Math.max(0, sj.x - dx),
        y = Math.max(0, sj.y - dy);
      src.options.subject = {
        x,
        y,
        w: Math.min(1, sj.x + sj.w + dx) - x,
        h: Math.min(1, sj.y + sj.h + dy) - y
      };
    }
  }
  const plan = sizes.map(([w, h]) => {
    const src = pickSource(list, w, h),
      vo = variantOptions(src.options, w + 'x' + h, src.primary ? ai : {});
    const exact = !!vo.preserveMaster && sameAspect(src.master, w, h);
    return {
      w,
      h,
      src,
      exact,
      soft: !!vo.preserveMaster && !exact && !vo.focusOverride && vo.zoom === 100 && (!vo.imageFit || ['auto', 'extend'].includes(vo.imageFit)) && (!!src.reserve || aspectDistance(src.master, w, h) <= Math.log(h > w ? SOFT_BG_TALL : SOFT_WIDE)),
      vo
    };
  });
  const badSource = new Map();
  const stage = figma.createFrame();
  figma.currentPage.appendChild(stage);
  stage.name = 'Banner Generator · подготовка';
  stage.fills = [];
  stage.clipsContent = false;
  stage.visible = false;
  stage.x = figma.viewport.center.x;
  stage.y = figma.viewport.center.y;
  if (previewOnly) previewTemp.add(stage);
  let output = null,
    completed = 0;
  const results = [];
  try {
    for (const src of list) {
      const mine = plan.filter(p => p.src === src);
      if (mine.length) try {
        await prepareSource(src, stage, warnings, mine.some(p => !p.exact), mine.some(p => p.exact), mine.some(p => !p.exact));
      } catch (e) {
        badSource.set(src, messageText(e));
      }
    }
    if (isCancelled()) throw new Error('Создание отменено.');
    if (plan.every(p => badSource.has(p.src))) throw new Error(badSource.get(plan[0].src) || 'Не удалось подготовить мастер.');
    if (options.useAi) for (const src of list) if (!src.options.aiScene && plan.some(p => p.src === src && !p.exact)) warnings.add('AI-кадрирование: для мастера «' + src.master.name + '» нет ответа AI — использован локальный анализ.');
    output = figma.createFrame();
    figma.currentPage.appendChild(output);
    output.name = 'Banner Generator 2.3 · ' + master.name;
    output.fills = [];
    output.clipsContent = false;
    const board = sizeGrid(sizes, widthLimit),
      mb = master.absoluteBoundingBox;
    output.y = mb.y;
    output.x = gridStartX(mb.x + mb.width + 160, mb.y, board.width, board.height, output, stage);
    if (previewOnly) {
      previewTemp.add(output);
      output.x = -100000;
      output.y = -100000;
      output.name = 'Smart Framing · предпросмотр';
    }
    let maxX = 0,
      maxY = 0;
    for (const {
      w,
      h,
      src,
      exact,
      soft,
      vo
    } of plan) {
      if (isCancelled()) break;
      const {
        x,
        y
      } = board.points[completed];
      // Each variant keeps the per-format settings; the background analysis belongs to the master it is built from.
      // AI framing (when on) replaces the detected object box: the whole subject or only its core, by the format's proportions.
      const ai = vo.focusOverride ? null : aiFraming(src.options, w, h);
      const opts = Object.assign({}, vo, {
        subjectGuessed: src.options.subjectGuessed,
        isBackground: src.options.isBackground,
        subject: vo.focusOverride ? vo.subject : ai ? ai.subject : src.options.subject,
        aiAnchor: ai === null || ai === void 0 ? void 0 : ai.anchor,
        luma: src.options.luma,
        busy: src.options.busy,
        rims: src.options.rims,
        tint: src.options.tint,
        shade: src.options.shade,
        edge: src.options.edge
      });
      if (sfActive(opts)) {
        var _opts$framing, _opts$aiScene;
        opts.context = src.options.subject;
        opts.subject = ((_opts$framing = opts.framing) === null || _opts$framing === void 0 ? void 0 : _opts$framing.core) || !opts.subjectManual && opts.useAi && ((_opts$aiScene = opts.aiScene) === null || _opts$aiScene === void 0 ? void 0 : _opts$aiScene.core) || opts.subject;
      }
      // Each format is isolated: an error removes only its own partial layers and leaves a Failed placeholder.
      const before = output.children.length,
        label = w + '×' + h,
        mine = new Set();
      let v, issues;
      const qa = {
        source: src.master.name.slice(0, 120),
        mode: 'Схема',
        adjustments: [],
        readings: []
      };
      // Soft adaptation where the largest text (the headline) stays at the minimum font or above. Smaller secondary
      // text is reported, as in the schemes — they do not make it larger either. Smaller formats are re-laid by the schemes.
      // The background must not outgrow the elements too far either: then the picture no longer matches the text.
      const sc = soft && !src.roles.mark && src.soft ? softFrame(src.soft, src.master, w, h, options.platforms) : null,
        sf = sc && src.soft && (!src.soft.fonts.length || Math.max(...src.soft.fonts) * sc.s >= options.minFont - .01) && sc.bg <= sc.s * (src.options.isBackground && h > w ? SOFT_BG_TALL : SOFT_BG) ? src.soft : null;
      let kept = false;
      // A wide format far from the master keeps the master's composition only with a known object that stays whole
      // and no more covered by text than in the master; otherwise it is laid out by the schemes, as before.
      const far = w >= h && aspectDistance(src.master, w, h) > SOFT_LIMIT && !src.reserve,
        known = !!opts.isBackground && !!opts.subject && !opts.subjectGuessed;
      try {
        if (badSource.has(src)) throw new Error(badSource.get(src));
        const geo = {
          map: null
        };
        let made = exact && src.template ? proportionalVariant(src.template, output, w, h, src.master, mine, options.minFont) : null;
        const raster = !!src.sources.visual && !!opts.isBackground && !QA_ROLES.some(k => src.roles[k]) && !descendants(src.master, 3000).some(t => t.type === 'TEXT');
        const keepWhole = raster && !made && opts.imageFit === 'auto' && opts.zoom === 100 && !opts.focusOverride && !opts.subjectManual;
        if (keepWhole) made = singleImageFrame(src, output, w, h, opts, geo);
        if (!made && sf && (!far || known)) try {
          made = softVariant(sf, output, w, h, src.master, opts, mine, geo);
          kept = true;
          if (known && canProtect(opts) && !objectClear(made, src, opts.subject, geo.map, w, h) || far && !canProtect(opts) && !objectClear(made, src, opts.subject, geo.map, w, h) || opts.enforceMinFont && src.soft && sc && src.soft.units.some(u => u.role === 'cta' && u.font > 0 && u.font * sc.s < opts.minFont - .01)) {
            for (const n of output.children.slice(before)) n.remove();
            made = null;
            kept = false;
            geo.map = null;
            mine.clear();
          }
        } catch (err) {
          for (const n of output.children.slice(before)) n.remove();
          mine.clear();
          geo.map = null;
          mine.add(label + ': адаптация мастера не удалась (' + messageText(err) + ') — формат собран по схеме.');
        }
        if (!made && !opts.preserveMaster) made = composeTarget(src, output, w, h, opts, mine, geo, qa);
        if (!made) {
          made = createVariant(src.assets, output, w, h, opts, src.metrics, mine, geo);
          // Elements without a role still travel: scaled like the headline of this format.
          if (src.soft && src.metrics) {
            const head = made.children.find(c => c.name === ROLE_NAMES.headline),
              hm = head && head.type === 'TEXT' ? fontMetrics(head).max : 0;
            try {
              placeExtras(made, src.soft, w, h, hm ? hm / src.metrics.head : Math.min(w / src.master.width, h / src.master.height), options.minFont, mine, label, geo.map, opts.luma || null);
            } catch (err) {
              mine.add(label + ': элементы без роли не перенесены (' + messageText(err) + ').');
            }
          }
        }
        v = made;
        v.x = x;
        v.y = y;
        qa.mode = exact ? 'Точная копия' : keepWhole ? 'Изображение целиком' : kept ? 'Адаптация' : qa.tried ? 'Генерация' : 'Схема';
        if (exact && opts.isBackground) geo.map = (u, v) => ({
          x: u * w,
          y: v * h
        });
        const pic = v.children.find(c => c.name === 'Изображение · кадрирование');
        if (pic && pic.getSharedPluginData(DATA_NS, 'autoFit') === '1') qa.adjustments.push('Вписан объект');
        if (!src.primary) v.name += ' · из «' + src.master.name.replace(/ · [⚠✕].*$/, '').slice(0, 32) + '»';
        if (ai && !exact) v.setSharedPluginData(DATA_NS, 'aiFraming', ai.core ? 'core' : 'whole');
        if (!exact && opts.isBackground && (!opts.luma || !opts.busy)) mine.add(label + ': анализ фона неполный. Проверьте читаемость текста на изображении.');
        platformChecks(v, w, h, options.platforms, mine);
        const geometric = exact ? [] : checkGeometry(variantGeometry(v, w, h, kept ? null : src.assets, opts.isBackground && !opts.subjectGuessed ? opts.subject || null : null, geo.map, kept || !!src.logoOverText));
        // The detailed edge check replaces the general "text crosses the edge" line.
        issues = [...issuesFromReport([...mine], label).filter(i => !(geometric.some(g => g.code === 'bounds') && /выходит за границу/.test(i.text))), ...geometric];
        const nodes = qaNodes(v, exact);
        issues.push(...qaGeometry(v, src, opts, exact, geo.map, nodes, qa));
        contentChecks(v, src, opts, nodes, qa, issues);
        sfReview(v, opts, geo.map, qa, issues);
        if (qa.tried) {
          const skipped = v.getSharedPluginData(DATA_NS, 'pins');
          if (skipped) issues.push({
            level: 'warning',
            code: 'lock',
            text: 'Нет места для фиксации. Проверьте ' + skipped + '.'
          });
          if (opts.layoutKey && qa.layoutKey !== opts.layoutKey) issues.push({
            level: 'warning',
            code: 'layout',
            text: 'Выбранная схема больше не подходит. Применён автоматический вариант.'
          });
        }
        if (keepWhole) issues = issues.filter(i => i.code !== 'no-object');
        if (raster) issues.push({
          level: 'warning',
          code: 'raster',
          text: 'Отдельных текстовых слоёв нет. Проверьте встроенные надписи вручную.'
        });
        if (opts.protect && canProtect(opts)) for (const e of issues) if (e.code === 'protected') e.level = 'failed';
        try {
          await validatePixels(v, nodes, opts, exact, qa, issues);
        } catch (e) {
          issues.push({
            level: 'warning',
            code: 'qa',
            text: 'Проверьте контраст вручную. ' + messageText(e).slice(0, 120)
          });
        }
        issues = issues.filter((i, k, a) => a.findIndex(z => z.code === i.code && z.text === i.text) === k);
      } catch (err) {
        for (const n of output.children.slice(before)) n.remove();
        v = failedPlaceholder(output, w, h, err);
        issues = [{
          level: 'failed',
          code: 'error',
          text: 'Не удалось собрать формат: ' + messageText(err)
        }];
      }
      for (const t of mine) warnings.add(t);
      const status = statusOf(issues);
      v.name += STATUS_MARK[status];
      v.setSharedPluginData(DATA_NS, 'status', status);
      v.setSharedPluginData(DATA_NS, 'issues', JSON.stringify(issues.slice(0, 24).map(i => Object.assign({}, i, {
        text: i.text.slice(0, 340)
      }))));
      v.setSharedPluginData(DATA_NS, 'build', BUILD);
      v.setSharedPluginData(DATA_NS, 'qa', JSON.stringify(qa));
      results.push({
        id: v.id,
        w,
        h,
        name: v.name,
        status,
        issues,
        qa
      });
      v.x = x;
      v.y = y;
      maxX = Math.max(maxX, x + w);
      maxY = Math.max(maxY, y + h);
      completed++;
      await progress(completed, sizes.length);
    }
    if (!completed) {
      previewTemp.delete(output);
      output.remove();
      output = null;
      throw new Error('Создание отменено.');
    }
    output.resize(maxX, maxY);
    output.name = 'Banner Generator 2.3 · ' + master.name + ' · ' + completed + ' форматов';
    const labels = results.map(r => r.w + '×' + r.h),
      perFormat = new Set([...warnings].filter(t => labels.some(l => t.startsWith(l))));
    return {
      output,
      completed,
      warnings: [...warnings],
      general: [...warnings].filter(t => !perFormat.has(t)),
      results,
      cancelled: completed < sizes.length
    };
  } catch (e) {
    if (output && !output.removed) output.remove();
    throw e;
  } finally {
    previewTemp.delete(stage);
    if (output && output.removed) previewTemp.delete(output);
    stage.remove();
  }
}
function settingsFrom(roles, sizes, options) {
  const cleanRoles = {};
  for (const key of ROLE_KEYS) cleanRoles[key] = typeof (roles === null || roles === void 0 ? void 0 : roles[key]) === 'string' ? roles[key] : '';
  const validSizes = validateSizes(sizes),
    cleanOptions = normalizeOptions(options);
  delete cleanOptions.luma;
  delete cleanOptions.busy;
  for (const a of cleanOptions.alternates || []) {
    delete a.luma;
    delete a.busy;
  }
  validatePlan(cleanOptions.aiPlan, validSizes);
  return {
    roles: cleanRoles,
    sizes: validSizes,
    options: cleanOptions
  };
}
function subsetSettings(settings, sizes) {
  const plan = validatePlan(settings.options.aiPlan, settings.sizes),
    variantOverrides = {};
  const variants = sizes.filter(s => plan[s.join('x')]).map(s => Object.assign({}, {
    size: s.join('x')
  }, plan[s.join('x')]));
  for (const size of sizes) {
    var _settings$options$var;
    const k = size.join('x');
    if ((_settings$options$var = settings.options.variantOverrides) !== null && _settings$options$var !== void 0 && _settings$options$var[k]) variantOverrides[k] = settings.options.variantOverrides[k];
  }
  return Object.assign({}, settings, {
    sizes,
    options: Object.assign({}, settings.options, {
      variantOverrides,
      aiPlan: variants.length ? JSON.stringify({
        version: 1,
        variants
      }) : ''
    })
  });
}
function completedSettings(settings, count) {
  return subsetSettings(settings, settings.sizes.slice(0, count));
}
function readData(node, key, ns = DATA_NS) {
  try {
    const raw = node.getSharedPluginData(ns, key);
    if (!raw || raw.length > 60000) return null;
    const v = JSON.parse(raw);
    return record(v) && v.schema === 1 && v.ownerId === node.id ? v : null;
  } catch (_e) {
    return null;
  }
}
function readSettings(node) {
  const d = readData(node, 'settings') || (!node.getSharedPluginData(DATA_NS, 'reset') ? readData(node, 'settings', 'BannerGenerator22') : null);
  if (!d || !record(d.settings)) return null;
  try {
    return settingsFrom(d.settings.roles, d.settings.sizes, d.settings.options);
  } catch (_e) {
    return null;
  }
}
function saveSettings(master, settings) {
  const payload = JSON.stringify({
    schema: 1,
    build: BUILD,
    ownerId: master.id,
    settings
  });
  if (payload.length > 60000) throw Error('Слишком много настроек для мастера. Сократите индивидуальные настройки.');
  master.setSharedPluginData(DATA_NS, 'settings', payload);
  master.setSharedPluginData(DATA_NS, 'reset', '');
}
function readBatch(node, key = 'batch', ns = DATA_NS) {
  const d = readData(node, key, ns);
  if (!d || node.type !== 'FRAME' || typeof d.masterId !== 'string' || !record(d.settings)) return null;
  try {
    return {
      schema: 1,
      ownerId: node.id,
      masterId: d.masterId,
      updatedAt: Number(d.updatedAt) || 0,
      settings: settingsFrom(d.settings.roles, d.settings.sizes, d.settings.options)
    };
  } catch (_e) {
    return null;
  }
}
function registerBatch(output, master, settings, key = 'batch') {
  output.setSharedPluginData(DATA_NS, key, JSON.stringify({
    schema: 1,
    build: BUILD,
    ownerId: output.id,
    masterId: master.id,
    settings,
    updatedAt: Date.now()
  }));
}
function listBatches(id) {
  return figma.currentPage.findAllWithCriteria({
    types: ['FRAME']
  }).map(n => ({
    node: n,
    data: readBatch(n)
  })).filter(x => {
    var _x$data;
    return ((_x$data = x.data) === null || _x$data === void 0 ? void 0 : _x$data.masterId) === id;
  }).map(x => ({
    id: x.node.id,
    name: x.node.name,
    count: x.data.settings.sizes.length
  }));
}
function batchAncestor(node) {
  let n = node;
  while (n && n.type !== 'PAGE' && n.type !== 'DOCUMENT') {
    if (readBatch(n) || readBatch(n, 'trial')) return n;
    n = n.parent;
  }
  return null;
}
function commitUpdate(target, fresh, master, settings, key = 'batch') {
  if (target.layoutMode !== 'NONE') throw new Error('У набора включён Auto Layout. Отключите его перед обновлением.');
  const old = [...target.children].map(n => ({
      n,
      matrix: cloneData(n.relativeTransform)
    })),
    incoming = [...fresh.children].map(n => ({
      n,
      matrix: cloneData(n.relativeTransform)
    }));
  const previous = {
    w: target.width,
    h: target.height,
    name: target.name,
    data: target.getSharedPluginData(DATA_NS, key)
  };
  const backup = figma.createFrame();
  figma.currentPage.appendChild(backup);
  backup.name = 'Предыдущая версия · ' + target.name + ' · ' + new Date().toISOString().slice(0, 16).replace('T', ' ');
  backup.fills = cloneData(target.fills);
  backup.clipsContent = target.clipsContent;
  backup.resize(target.width, target.height);
  backup.x = Math.max(...figma.currentPage.children.filter(n => n !== backup).map(n => {
    const b = n.absoluteBoundingBox;
    return b ? b.x + b.width : 0;
  })) + 160;
  backup.y = target.absoluteBoundingBox.y;
  try {
    for (const {
      n,
      matrix
    } of old) {
      backup.appendChild(n);
      n.relativeTransform = matrix;
    }
    for (const {
      n,
      matrix
    } of incoming) {
      target.appendChild(n);
      n.relativeTransform = matrix;
    }
    target.resize(fresh.width, fresh.height);
    target.name = fresh.name;
    registerBatch(target, master, settings, key);
  } catch (e) {
    for (const {
      n,
      matrix
    } of incoming) {
      if (n.parent === target) {
        fresh.appendChild(n);
        n.relativeTransform = matrix;
      }
    }
    for (const {
      n,
      matrix
    } of old) {
      target.appendChild(n);
      n.relativeTransform = matrix;
    }
    target.resize(previous.w, previous.h);
    target.name = previous.name;
    target.setSharedPluginData(DATA_NS, key, previous.data);
    backup.remove();
    throw e;
  }
  fresh.remove();
  if (key === 'trial') backup.remove();
  return backup;
}
// Panel lifecycle and saved reports.
figma.showUI(__html__, {
  width: 440,
  height: 800,
  themeColors: true
});

// The UI may receive a relayed MessageEvent (no WindowProxy). Echo this
// panel's own key on every reply instead of depending on event.source.
let bridge = '',
  captureGeneration = 0,
  selectionEnabled = false;
const send = msg => figma.ui.postMessage(bridge ? Object.assign({}, msg, {
  bridge
}) : msg);
function selectionInfo() {
  const s = figma.currentPage.selection,
    n = s.length === 1 ? s[0] : null;
  return {
    type: 'selection',
    count: s.length,
    id: n ? n.id : '',
    label: n ? n.name.slice(0, 70) : '',
    kind: n ? n.type : '',
    valid: !!n && isMaster(n)
  };
}
function trackSelection() {
  if (selectionEnabled || typeof figma.on !== 'function') return;
  selectionEnabled = true;
  const onChange = () => {
    try {
      if (!busy) send(selectionInfo());
    } catch (_e) {/* A page can close while the event is pending. */}
  };
  figma.on('selectionchange', onChange);
  figma.on('currentpagechange', onChange);
}
function restoreReport(parent) {
  const results = [];
  for (const node of parent.children) {
    if (node.type !== 'FRAME' || ![BUILD].includes(node.getSharedPluginData(DATA_NS, 'build'))) continue;
    try {
      const qa = JSON.parse(node.getSharedPluginData(DATA_NS, 'qa'));
      const issues = JSON.parse(node.getSharedPluginData(DATA_NS, 'issues'));
      if (!qa || !Array.isArray(qa.adjustments) || !Array.isArray(qa.readings) || !Array.isArray(issues)) continue;
      const size = node.getSharedPluginData(DATA_NS, 'size').split('x').map(Number);
      results.push({
        build: node.getSharedPluginData(DATA_NS, 'build'),
        id: node.id,
        w: size[0] || Math.round(node.width),
        h: size[1] || Math.round(node.height),
        name: node.name,
        status: exportStatus(node),
        issues,
        qa
      });
    } catch (_e) {/* Do not prevent opening a set if an individual report cannot be read. */}
  }
  if (results.length) send({
    type: 'stored-report',
    batchId: parent.id,
    results: results.sort((a, b) => largestFirst([a.w, a.h], [b.w, b.h]))
  });
}
async function showMaster(m, settings = null, batchId = '', seq = ++captureGeneration, linkedChild = '', source = '') {
  if (seq !== captureGeneration) return;
  if (Math.abs(m.rotation || 0) > .01) throw new Error('Мастер должен быть без поворота.');
  if (!isInside(m, figma.currentPage)) throw new Error('Откройте страницу исходного мастера.');
  if (!m.visible || !m.absoluteBoundingBox || m.width < 1 || m.height < 1) throw new Error('Выберите видимый мастер ненулевого размера.');
  const data = analyze(m),
    st = settings || readSettings(m);
  masterId = m.id;
  send({
    type: 'master',
    data,
    settings: st,
    batchId,
    linkedChild,
    source
  });
  // A failure in a secondary preview must never block the roles or the capture button.
  let saved = [];
  try {
    saved = listBatches(m.id);
  } catch (_e) {
    send({
      type: 'status',
      text: 'Мастер выбран. Не удалось прочитать список наборов.'
    });
  }
  send({
    type: 'batches',
    items: saved,
    selectedId: batchId
  });
  if (batchId) {
    var _readBatch;
    const batch = await figma.getNodeByIdAsync(batchId);
    if (seq !== captureGeneration) return;
    if (batch && batch.type === 'FRAME' && ((_readBatch = readBatch(batch)) === null || _readBatch === void 0 ? void 0 : _readBatch.masterId) === m.id) restoreReport(batch);
  }
  try {
    const png = await m.exportAsync({
      format: 'PNG',
      constraint: m.height > m.width * 2 ? {
        type: 'HEIGHT',
        value: 760
      } : {
        type: 'WIDTH',
        value: 380
      }
    });
    if (seq === captureGeneration) send({
      type: 'preview',
      kind: 'master',
      id: m.id,
      bytes: Array.from(png)
    });
  } catch (e) {
    if (seq === captureGeneration) send({
      type: 'master-warning',
      text: 'Мастер выбран. Превью недоступно. ' + messageText(e)
    });
  }
  if (seq === captureGeneration) try {
    await sendAlternates(m, st, seq);
  } catch (e) {
    if (seq === captureGeneration) send({
      type: 'master-warning',
      text: 'Проверьте дополнительные мастера. ' + messageText(e)
    });
  }
}
async function capture(useSelected = false, expectedId = '') {
  const seq = ++captureGeneration;
  try {
    if (busy) throw new Error('Дождитесь окончания текущей операции.');
    const sel = figma.currentPage.selection;
    send(selectionInfo());
    if (!sel.length) throw new Error('На холсте ничего не выделено. Выделите один баннер и нажмите «Взять выделенный».');
    if (sel.length !== 1) throw new Error('Выделено объектов — ' + sel.length + '. Выберите один мастер. Остальные можно добавить ниже.');
    const picked = sel[0];
    if (useSelected && picked.id !== expectedId) throw new Error('Выделение изменилось. Нажмите «Взять выделенный» ещё раз.');
    let n = picked;
    while (n && n.type !== 'PAGE' && n.type !== 'DOCUMENT') {
      if (n.type === 'FRAME') {
        const batch = readBatch(n),
          trial = batch ? null : readBatch(n, 'trial');
        const beta = !(batch || trial) && (readBatch(n, 'batch', 'BannerGenerator22') || readBatch(n, 'trial', 'BannerGenerator22') || readBatch(n, 'batch', 'BannerGenerator21') || readBatch(n, 'trial', 'BannerGenerator21') || readBatch(n, 'batch', 'BannerGenerator20') || readBatch(n, 'trial', 'BannerGenerator20') || readBatch(n, 'batch', 'BannerAdaptBeta118') || readBatch(n, 'trial', 'BannerAdaptBeta118'));
        const d = batch || trial || beta || readBatch(n, 'batch', PREVIOUS_NS) || readBatch(n, 'trial', PREVIOUS_NS);
        if (d) {
          const child = n.id !== picked.id && isMaster(picked) ? picked.id : '';
          if (useSelected && child) break;
          const linked = await figma.getNodeByIdAsync(d.masterId);
          if (seq !== captureGeneration) return;
          if (!linked || !isMaster(linked) || !isInside(linked, figma.currentPage)) {
            if (child && isMaster(picked)) {
              await showMaster(picked, null, '', seq, '', 'Связь с мастером потеряна. Взят выделенный баннер.');
              return;
            }
            throw new Error('Откройте страницу исходного мастера или выберите внутри набора один баннер.');
          }
          if (beta) {
            const detected = analyze(linked);
            for (const k of ROLE_KEYS) if (!d.settings.roles[k]) d.settings.roles[k] = detected.roles[k];
            d.settings.options.preserveMaster = false;
          }
          await showMaster(linked, d.settings, batch ? n.id : '', seq, child, batch || trial ? 'Мастер из набора 2.3' : 'Мастер из прежнего набора');
          if (seq === captureGeneration && trial) restoreReport(n);
          return;
        }
      }
      n = n.parent;
    }
    if (!isMaster(picked)) throw new Error('Выбран слой «' + picked.name.slice(0, 48) + '» (' + picked.type + '). Выделите весь фрейм, группу, компонент, экземпляр или прямоугольник с изображением.');
    await showMaster(picked, null, '', seq, '', useSelected ? 'Взят сам баннер' : '');
  } catch (e) {
    if (seq === captureGeneration) send({
      type: 'capture-error',
      text: messageText(e)
    });
  }
}

// A small render of what will sit behind the text (no texts, logo or button) for subject, contrast and edge analysis.
// For AI framing the same render is a JPG with the longest side of 512 px (about 350 image tokens).
function exportSmall(n, ai) {
  if (!ai) return n.exportAsync({
    format: 'PNG',
    constraint: {
      type: 'WIDTH',
      value: 128
    }
  });
  return n.exportAsync({
    format: 'JPG',
    constraint: n.width >= n.height ? {
      type: 'WIDTH',
      value: 512
    } : {
      type: 'HEIGHT',
      value: 512
    }
  });
}
async function sceneBytes(m, n, roles, scene, ai = false) {
  if (!scene && !visibleRect(n, m)) return exportSmall(n, ai);
  const sources = {};
  for (const k of ROLE_KEYS) {
    const rid = roles === null || roles === void 0 ? void 0 : roles[k];
    if (!rid) continue;
    const r = await figma.getNodeByIdAsync(rid);
    if (r && isDesign(r) && isInside(r, m) && r.id !== m.id) sources[k] = r;
  }
  const stage = figma.createFrame();
  figma.currentPage.appendChild(stage);
  stage.name = 'Banner Generator · анализ фона';
  stage.fills = [];
  stage.x = -100000;
  stage.y = -100000;
  // A new frame is 100×100 and clips its content, and Figma clips an export by the node's ancestors: without this
  // the render was the scene's top-left corner only, and the whole background analysis read an empty picture.
  stage.clipsContent = false;
  try {
    return await exportSmall(scene ? sceneBackground(m, stage, sources) : clippedCopy(n, m, stage) || n, ai);
  } finally {
    stage.remove();
  }
}
async function visualPreview(id, mode = 'auto', roles, ticket = 0) {
  const m = await figma.getNodeByIdAsync(masterId),
    n = await figma.getNodeByIdAsync(id);
  if (!m || !isMaster(m) || !n || !isDesign(n) || !isInside(n, m)) throw new Error('Выберите доступный слой изображения.');
  const bg = backgroundMode(n, m, mode),
    scene = bg && coversMaster(n, m),
    preview = scene ? m : n;
  // A partly hidden block is shown and analysed as the master shows it, the same crop the resizes get.
  const stage = !scene && visibleRect(n, m) ? figma.createFrame() : null;
  let png;
  try {
    if (stage) {
      figma.currentPage.appendChild(stage);
      stage.name = 'Banner Generator · анализ фона';
      stage.fills = [];
      stage.clipsContent = false;
      stage.x = -100000;
      stage.y = -100000;
    }
    png = await (stage && clippedCopy(n, m, stage) || preview).exportAsync({
      format: 'PNG',
      constraint: {
        type: 'WIDTH',
        value: 500
      }
    });
  } finally {
    if (stage) stage.remove();
  }
  send({
    type: 'preview',
    kind: 'visual',
    id,
    ticket,
    isBackground: bg,
    bytes: Array.from(png)
  });
  send({
    type: 'scene',
    id,
    ticket,
    isBackground: bg,
    bytes: Array.from(await sceneBytes(m, n, roles, scene))
  });
}
// The picture for AI framing: the main master's image (by layer id) or an extra master's (by its id).
async function aiImage(message) {
  let m, n, roles, mode;
  if (message.altId) {
    var _readSettings2;
    m = await figma.getNodeByIdAsync(message.altId);
    if (!m || !isMaster(m)) throw new Error('Дополнительный мастер недоступен.');
    roles = await rolesFor(m);
    n = roles.visual ? await figma.getNodeByIdAsync(roles.visual) : null;
    mode = (_readSettings2 = readSettings(m)) === null || _readSettings2 === void 0 ? void 0 : _readSettings2.options.visualMode;
  } else {
    m = await figma.getNodeByIdAsync(masterId);
    n = await figma.getNodeByIdAsync(message.id || '');
    roles = message.roles;
    mode = message.visualMode;
  }
  if (!m || !isMaster(m) || !n || !isDesign(n) || !isInside(n, m)) {
    send({
      type: 'ai-image',
      key: message.altId || message.id || '',
      bytes: null
    });
    return;
  }
  const bg = backgroundMode(n, m, mode || 'auto');
  send({
    type: 'ai-image',
    key: message.altId || message.id || '',
    bytes: Array.from(await sceneBytes(m, n, roles, bg && coversMaster(n, m), true))
  });
}
// The AI connection is personal: kept in this user's Figma storage on this computer, never in the file.
const AI_PROVIDERS = ['anthropic', 'openai', 'gemini', 'openrouter', 'custom', 'bridge', 'chat'];
function validAiConfig(raw) {
  if (!record(raw)) throw new Error('Неверные настройки AI.');
  const text = (v, n) => String(v !== null && v !== void 0 ? v : '').trim().slice(0, n);
  const endpoint = text(raw.endpoint, 300);
  if (endpoint && !/^(https:\/\/|http:\/\/localhost[:/])/i.test(endpoint)) throw new Error('Адрес AI должен начинаться с https:// (или http://localhost).');
  return {
    enabled: !!raw.enabled,
    provider: AI_PROVIDERS.includes(String(raw.provider)) ? String(raw.provider) : 'anthropic',
    model: text(raw.model, 100),
    endpoint,
    key: text(raw.key, 400)
  };
}
async function aiConfig() {
  try {
    return validAiConfig(await figma.clientStorage.getAsync('aiConfigGenerator22'));
  } catch (_e) {
    return null;
  }
}
// Export: the banners of a created set (or trial), in descending area order. PNG at 1× is the lossless source; the panel
// converts to the platform's format and fits the weight limit.
async function exportTarget(id) {
  if (id) {
    const n = await figma.getNodeByIdAsync(id);
    if (n && n.type === 'FRAME' && (readBatch(n) || readBatch(n, 'trial')) && isInside(n, figma.currentPage)) return n;
    throw new Error('Набор недоступен. Обновите список перед экспортом.');
  }
  const sel = figma.currentPage.selection[0],
    b = sel && batchAncestor(sel);
  if (b) return b;
  throw new Error('Выберите созданный набор в списке «Набор» на вкладке «Результат» или выделите его на холсте.');
}
function exportItems(frame) {
  return frame.children.filter(c => c.type === 'FRAME' && c.visible && c.getSharedPluginData(DATA_NS, 'placeholder') !== '1' && (!!c.getSharedPluginData(DATA_NS, 'size') || /^\d+×\d+/.test(c.name))).sort((a, b) => largestFirst([a.width, a.height], [b.width, b.height]));
}
function exportStatus(c) {
  const s = c.getSharedPluginData(DATA_NS, 'status');
  return s === 'passed' || s === 'failed' ? s : 'warning';
}
function exportInfo(c) {
  return {
    status: exportStatus(c),
    id: c.id,
    w: Math.round(c.width),
    h: Math.round(c.height),
    name: c.name
  };
}
function alternateInfo(m) {
  var _readSettings3;
  return {
    id: m.id,
    name: m.name,
    width: Math.round(m.width),
    height: Math.round(m.height),
    savedSubject: ((_readSettings3 = readSettings(m)) === null || _readSettings3 === void 0 ? void 0 : _readSettings3.options.subject) || null
  };
}
function checkAlternate(n, primary) {
  if (!n || !isMaster(n)) throw new Error('Выделите фрейм или группу с дополнительным мастером.');
  if (!isInside(n, figma.currentPage)) throw new Error('Дополнительный мастер должен быть на странице основного.');
  if (primary && (n.id === primary.id || isInside(n, primary) || isInside(primary, n))) throw new Error('Это основной мастер или его часть. Выделите другой баннер.');
  if (batchAncestor(n) || readBatch(n, 'batch', PREVIOUS_NS)) throw new Error('Это созданный набор. Выделите другой мастер-баннер.');
  return n;
}
// Analysis of an extra master: same render as for the main one, from its own (or detected) roles.
async function alternateScene(m) {
  var _readSettings4;
  const roles = await rolesFor(m),
    v = roles.visual ? await figma.getNodeByIdAsync(roles.visual) : null;
  if (!v || !isDesign(v) || !isInside(v, m)) {
    send({
      type: 'alt-scene',
      id: m.id,
      bytes: null
    });
    return;
  }
  const mode = ((_readSettings4 = readSettings(m)) === null || _readSettings4 === void 0 ? void 0 : _readSettings4.options.visualMode) || 'auto',
    bg = backgroundMode(v, m, mode);
  send({
    type: 'alt-scene',
    id: m.id,
    bytes: Array.from(await sceneBytes(m, v, roles, bg && coversMaster(v, m)))
  });
}
async function sendAlternates(m, settings, seq = captureGeneration) {
  const items = [];
  for (const a of (settings === null || settings === void 0 ? void 0 : settings.options.alternates) || []) {
    const n = await figma.getNodeByIdAsync(a.id);
    try {
      items.push(Object.assign({}, alternateInfo(checkAlternate(n, m)), {
        subject: a.subject || null,
        aiScene: a.aiScene || null
      }));
    } catch (_e) {}
  }
  if (seq !== captureGeneration) return;
  send({
    type: 'alternates',
    items,
    masterId: m.id
  });
  for (const it of items) {
    if (seq !== captureGeneration) return;
    const n = await figma.getNodeByIdAsync(it.id);
    if (n && isMaster(n)) try {
      await alternateScene(n);
    } catch (_e) {
      send({
        type: 'alt-scene',
        id: it.id,
        bytes: null
      });
    }
  }
}
const FORMAT_STORE = 'bannerGenerator23FormatSets';
function cleanFormatSets(value) {
  if (!Array.isArray(value) || value.length > 30) throw Error('До 30 наборов форматов.');
  const used = new Set();
  return value.map(entry => {
    if (!record(entry) || typeof entry.name !== 'string') throw Error('Не указано имя набора.');
    const name = entry.name.trim(),
      key = name.toLowerCase();
    if (!name || name.length > 60 || used.has(key)) throw Error('Укажите уникальное имя длиной до 60 символов.');
    used.add(key);
    const groups = Array.isArray(entry.platforms) ? entry.platforms : [];
    return {
      name,
      sizes: validateSizes(entry.sizes),
      platforms: PLATFORMS.map(p => p.id).filter(k => groups.includes(k))
    };
  });
}
async function readFormatSets() {
  return cleanFormatSets((await figma.clientStorage.getAsync(FORMAT_STORE)) || []);
}
figma.ui.onmessage = async message => {
  if (!message || typeof message.type !== 'string') return;
  if (message.type === 'ready' && typeof message.bridge === 'string' && message.bridge.length <= 100) bridge = message.bridge;
  if (bridge && message.bridge !== bridge) return;
  const operation = message.type === 'compare' || message.type === 'sf-preview' || message.type === 'generate' || message.type === 'update' || message.type === 'trial';
  let ownsBusy = false;
  try {
    if (message.type === 'qa-result') {
      finishPixelJob(Number(message.job), message.measurements);
      return;
    }
    if (message.type === 'cancel') {
      cancelled = true;
      for (const job of qaWait.keys()) finishPixelJob(job, null);
      return;
    }
    if (message.type === 'ready') {
      send({
        type: 'presets',
        sizes: PRESETS,
        platforms: PLATFORMS
      });
      try {
        trackSelection();
      } catch (_e) {/* Manual capture also works without change events. */}
      const session = bridge;
      readFormatSets().then(formatSets => {
        if (bridge === session) send({
          type: 'format-sets',
          formatSets
        });
      }).catch(() => {
        if (bridge === session) send({
          type: 'format-sets-error',
          text: 'Нет доступа к локальным наборам.'
        });
      });
      aiConfig().then(config => {
        if (bridge === session) send({
          type: 'ai-config',
          config
        });
      }).catch(() => {});
      await capture();
      return;
    }
    if (message.type === 'format-sets-save') {
      try {
        const formatSets = cleanFormatSets(message.formatSets);
        await figma.clientStorage.setAsync(FORMAT_STORE, formatSets);
        send({
          type: 'format-sets',
          formatSets,
          saved: true
        });
      } catch (e) {
        send({
          type: 'format-sets-error',
          text: 'Не удалось сохранить наборы. ' + messageText(e)
        });
      }
      return;
    }
    if (message.type === 'capture') {
      await capture(!!message.useSelected, message.id);
      return;
    }
    if (message.type === 'ai-config-save') {
      await figma.clientStorage.setAsync('aiConfigGenerator22', validAiConfig(message.config));
      send({
        type: 'ai-config-saved'
      });
      return;
    }
    // The banners of the set that export would take: lets the panel offer single sizes. Read-only, so it also answers while busy.
    if (message.type === 'export-list') {
      if (message.fromSelection) {
        const sel = figma.currentPage.selection,
          frame = sel.length ? batchAncestor(sel[0]) : null;
        if (!frame) throw new Error('Выделите на холсте баннеры созданного набора.');
        const items = exportItems(frame),
          picked = items.filter(c => sel.some(n => n.id === c.id || isInside(n, c))).map(c => c.id);
        send({
          type: 'export-items',
          batchId: frame.id,
          name: frame.name,
          items: items.map(exportInfo),
          picked: picked.length ? picked : items.map(c => c.id)
        });
        return;
      }
      let frame = null;
      try {
        frame = await exportTarget(message.batchId);
      } catch (_e) {}
      send({
        type: 'export-items',
        batchId: frame ? frame.id : '',
        name: frame ? frame.name : '',
        items: frame ? exportItems(frame).map(exportInfo) : []
      });
      return;
    }
    if (busy) return;
    if (message.type === 'save-settings') {
      const m = await figma.getNodeByIdAsync(message.masterId || '');
      if (!m || !isMaster(m)) throw new Error('Мастер недоступен.');
      saveSettings(m, settingsFrom(message.roles, message.sizes, message.options));
      send({
        type: 'saved',
        masterId: m.id
      });
      return;
    }

    // Reset: forget this master's saved settings and start again from automatic roles and the default presets.
    // Created sets keep their own settings; the personal AI connection is not touched.
    if (message.type === 'reset-settings') {
      const m = await figma.getNodeByIdAsync(message.masterId || '');
      if (!m || !isMaster(m)) throw new Error('Мастер недоступен.');
      m.setSharedPluginData(DATA_NS, 'settings', '');
      m.setSharedPluginData(DATA_NS, 'reset', '1');
      await showMaster(m);
      send({
        type: 'reset-done',
        masterId: m.id
      });
      return;
    }
    if (message.type === 'list-batches') {
      send({
        type: 'batches',
        items: listBatches(masterId)
      });
      return;
    }
    if (message.type === 'load-batch') {
      const n = await figma.getNodeByIdAsync(message.batchId || ''),
        d = n && readBatch(n);
      if (!d) throw new Error('Набор не найден или создан до версии 0.6.');
      const m = await figma.getNodeByIdAsync(d.masterId);
      if (!m || !isMaster(m)) throw new Error('Исходный мастер удалён.');
      await showMaster(m, d.settings, n.id);
      return;
    }
    if (message.type === 'open-link') {
      figma.openExternal(AUTHOR_URL);
      return;
    }
    if (message.type === 'export') {
      const frame = await exportTarget(message.batchId),
        ids = Array.isArray(message.ids) && message.ids.length ? message.ids : null;
      const items = exportItems(frame).filter(c => (!ids || ids.includes(c.id)) && (exportStatus(c) === 'passed' || message.exportReviewed && exportStatus(c) === 'warning'));
      if (!items.length && exportItems(frame).length) throw new Error('В отмеченных размерах нет готовых к экспорту. Проверьте предупреждения во вкладке «Результат».');
      if (!items.length) throw new Error(ids ? 'Отмеченные баннеры не найдены в наборе. Нажмите «Обновить список».' : 'В наборе нет баннеров для выгрузки.');
      busy = true;
      ownsBusy = true;
      cancelled = false;
      send({
        type: 'busy',
        value: true
      });
      send({
        type: 'export-start',
        total: items.length,
        name: frame.name
      });
      for (let i = 0; i < items.length; i++) {
        if (cancelled) break;
        const c = items[i];
        const bytes = await c.exportAsync({
          format: 'PNG',
          constraint: {
            type: 'SCALE',
            value: 1
          }
        });
        send({
          type: 'export-file',
          index: i,
          w: Math.round(c.width),
          h: Math.round(c.height),
          name: c.name,
          bytes
        });
        await new Promise(r => setTimeout(r, 0));
      }
      send({
        type: 'export-end',
        cancelled
      });
      return;
    }
    if (message.type === 'add-alternate') {
      const sel = figma.currentPage.selection,
        primary = await figma.getNodeByIdAsync(masterId);
      if (sel.length !== 1) throw new Error('Выделите один дополнительный мастер-баннер.');
      const m = checkAlternate(sel[0], primary);
      send({
        type: 'alternate',
        item: alternateInfo(m)
      });
      await alternateScene(m);
      return;
    }
    if (message.type === 'visual-preview') {
      try {
        await visualPreview(message.id || '', message.visualMode, message.roles, message.ticket);
      } catch (e) {
        send({
          type: 'preview-failed',
          id: message.id,
          ticket: message.ticket,
          text: messageText(e)
        });
      }
      return;
    }
    if (message.type === 'ai-image') {
      await aiImage(message);
      return;
    }
    if (message.type === 'select-layer') {
      const n = await figma.getNodeByIdAsync(message.id || '');
      if (n && 'visible' in n) {
        figma.currentPage.selection = [n];
        figma.viewport.scrollAndZoomIntoView([n]);
      }
      return;
    }
    if (!operation) return;
    if (message.masterId && message.masterId !== masterId) throw new Error('Мастер изменился. Возьмите выделенный баннер заново.');
    busy = true;
    ownsBusy = true;
    cancelled = false;
    send({
      type: 'busy',
      value: true
    });
    const m = await figma.getNodeByIdAsync(masterId);
    if (!m || m.removed || !isMaster(m)) throw new Error('Мастер недоступен. Выберите его заново.');
    if (!isInside(m, figma.currentPage)) throw new Error('Вернитесь на страницу мастера.');
    let target = null;
    if (message.type === 'update') {
      if (!message.confirmed) throw new Error('Подтвердите замену содержимого набора.');
      const n = await figma.getNodeByIdAsync(message.batchId || ''),
        data = n && readBatch(n);
      if (!n || n.type !== 'FRAME' || !data || data.masterId !== m.id || !isInside(n, figma.currentPage) || isInside(m, n)) throw new Error('Выберите связанный набор на странице мастера.');
      target = n;
    }
    const settings = settingsFrom(message.roles, message.sizes, message.options);
    const alt = message.type === 'generate' && Number.isInteger(message.alternative) && Number(message.alternative) > 0 && Number(message.alternative) <= 5;
    let work = settings;
    if (message.type === 'compare') {
      const size = validateSizes([message.trialSize])[0],
        key = size.join('x');
      if (!settings.sizes.some(s => s.join('x') === key)) throw Error('Выберите размер из набора.');
      const single = subsetSettings(settings, [size]),
        live = normalizeOptions(message.options);
      const cards = [];
      let count = 3;
      for (let rank = 0; rank < count && !cancelled; rank++) {
        var _single$options$varia;
        const item = Object.assign({}, (_single$options$varia = single.options.variantOverrides) === null || _single$options$varia === void 0 ? void 0 : _single$options$varia[key], {
          preserveMaster: false,
          layoutKey: undefined,
          choice: rank
        });
        const opt = Object.assign({}, single.options, {
          luma: live.luma,
          busy: live.busy,
          alternates: live.alternates,
          variantOverrides: {
            [key]: item
          }
        });
        send({
          type: 'compare-progress',
          index: rank + 1,
          total: count
        });
        const r = await generate(m, single.roles, [size], opt, () => {}, () => cancelled, Infinity, true);
        try {
          var _x$issues$find;
          const x = r.results[0];
          if (!x || cancelled) break;
          if (!x.qa.tried) throw Error(((_x$issues$find = x.issues.find(e => e.level === 'failed')) === null || _x$issues$find === void 0 ? void 0 : _x$issues$find.text) || 'Для сравнения нужен мастер с раздельными слоями.');
          count = Math.min(3, Math.max(1, x.qa.available || 0));
          const layout = x.qa.layoutKey || x.qa.layout || '';
          if (cards.some(c => c.layout === layout)) continue;
          const bytes = await r.output.children[0].exportAsync({
            format: 'PNG',
            constraint: {
              type: 'SCALE',
              value: Math.min(1, 800 / Math.max(...size))
            }
          });
          cards.push({
            layout,
            rank,
            status: x.status,
            issue: x.issues.map(t => t.text).join(' '),
            notes: x.qa.adjustments.join(' · '),
            bytes
          });
        } finally {
          previewTemp.delete(r.output);
          if (!r.output.removed) r.output.remove();
        }
      }
      send({
        type: 'compare-cards',
        masterId: m.id,
        key,
        cards: cancelled ? [] : cards,
        cancelled
      });
      return;
    }
    if (message.type === 'sf-preview') {
      const previewSizes = [[1080, 1920], [1080, 1350], [1080, 1080], [1920, 1080], [160, 600], [728, 90]];
      work = subsetSettings(settings, previewSizes);
    }
    if (alt) {
      var _work$options$variant;
      const size = validateSizes([message.trialSize])[0];
      if (!settings.sizes.some(s => s[0] === size[0] && s[1] === size[1])) throw Error('Добавьте размер обратно в список форматов.');
      work = subsetSettings(settings, [size]);
      work.options.preserveMaster = false;
      const k = size.join('x');
      work.options.variantOverrides = {
        [k]: Object.assign({}, (_work$options$variant = work.options.variantOverrides) === null || _work$options$variant === void 0 ? void 0 : _work$options$variant[k], {
          preserveMaster: false,
          layoutKey: undefined,
          choice: message.alternative
        })
      };
    }
    if (message.type === 'trial') {
      const size = validateSizes([message.trialSize])[0];
      if (!settings.sizes.some(s => s[0] === size[0] && s[1] === size[1])) throw new Error('Выберите пробный размер из набора.');
      work = subsetSettings(settings, [size]);
      target = figma.currentPage.findAllWithCriteria({
        types: ['FRAME']
      }).find(n => {
        var _readBatch2;
        return ((_readBatch2 = readBatch(n, 'trial')) === null || _readBatch2 === void 0 ? void 0 : _readBatch2.masterId) === m.id;
      }) || null;
      if (target && isInside(m, target)) throw new Error('Пробный фрейм не должен содержать мастер.');
    }
    // Keep pixel grids in memory for this run. Settings and registered batches stay compact.
    const live = normalizeOptions(message.options);
    const forRun = Object.assign({}, work.options, {
      luma: live.luma,
      busy: live.busy,
      alternates: live.alternates
    });
    let widthLimit = Infinity;
    if (target && message.type === 'update') {
      const box = target.absoluteBoundingBox;
      if (box && target.parent && 'children' in target.parent) {
        for (const other of target.parent.children) {
          if (other.id === target.id || !other.visible) continue;
          const r = other.absoluteBoundingBox;
          if (r && r.x >= box.x + box.width - 1 && r.y < box.y + box.height && r.y + r.height > box.y) widthLimit = Math.min(widthLimit, Math.max(box.width, r.x - box.x - 100));
        }
      }
    }
    const result = await generate(m, work.roles, work.sizes, forRun, async (done, total) => {
      send({
        type: 'progress',
        done,
        total
      });
      await new Promise(resolve => setTimeout(resolve, 0));
    }, () => cancelled, widthLimit, message.type === 'sf-preview');
    if (message.type === 'sf-preview') {
      const cards = [];
      try {
        for (let i = 0; i < result.results.length && !cancelled; i++) {
          const r = result.results[i],
            node = result.output.children[i];
          const bytes = await node.exportAsync({
            format: 'PNG',
            constraint: {
              type: 'SCALE',
              value: Math.min(1, 640 / Math.max(r.w, r.h))
            }
          });
          cards.push({
            w: r.w,
            h: r.h,
            status: r.status,
            notes: r.qa.adjustments.join(' · '),
            issue: r.issues.map(t => t.text).join(' '),
            bytes
          });
        }
      } finally {
        previewTemp.delete(result.output);
        if (!result.output.removed) result.output.remove();
      }
      send({
        type: 'sf-cards',
        masterId: m.id,
        cards,
        cancelled
      });
      return;
    }
    let output = result.output,
      backupId = '';
    const actual = completedSettings(work, result.completed);
    if (target && result.results.every(r => r.status === 'failed')) {
      var _result$results$0$iss;
      output.remove();
      throw new Error('Все новые варианты с ошибкой. Сохранена прежняя версия. ' + (((_result$results$0$iss = result.results[0].issues[0]) === null || _result$results$0$iss === void 0 ? void 0 : _result$results$0$iss.text) || ''));
    }
    if ((target || message.type === 'trial') && (cancelled || result.cancelled)) {
      output.remove();
      send({
        type: 'status',
        text: 'Обновление отменено. Прежний набор сохранён без изменений.'
      });
      return;
    }
    const isTrial = message.type === 'trial',
      dataKey = isTrial ? 'trial' : 'batch';
    if (alt) output.name = 'Вариант · ' + m.name + ' · ' + work.sizes[0].join('×');
    if (isTrial) output.name = 'Проба 2.3 · ' + m.name + ' · ' + work.sizes[0].join('×');
    try {
      if (target) {
        const backup = commitUpdate(target, output, m, isTrial ? settings : actual, dataKey);
        backupId = isTrial ? '' : backup.id;
        output = target;
      } else registerBatch(output, m, isTrial ? settings : actual, dataKey);
    } catch (e) {
      if (!result.output.removed) result.output.remove();
      throw e;
    }
    if (!alt) try {
      saveSettings(m, settings);
    } catch (e) {
      result.warnings.push('Не удалось сохранить настройки мастера: ' + messageText(e));
    }
    figma.currentPage.selection = [output];
    send(selectionInfo());
    figma.viewport.scrollAndZoomIntoView([output]);
    if (!isTrial) send({
      type: 'batches',
      items: listBatches(m.id),
      selectedId: output.id
    });
    send({
      type: 'done',
      alternative: alt,
      count: result.completed,
      warnings: result.warnings,
      general: result.general,
      results: result.results,
      cancelled: result.cancelled,
      updated: !!target,
      trial: isTrial,
      backupId,
      outputId: output.id
    });
  } catch (e) {
    send({
      type: message.type === 'save-settings' ? 'save-error' : 'error',
      masterId: message.masterId,
      text: messageText(e)
    });
  } finally {
    if (ownsBusy) {
      busy = false;
      send({
        type: 'busy',
        value: false
      });
    }
  }
};
