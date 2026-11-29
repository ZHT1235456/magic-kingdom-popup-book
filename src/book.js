import * as T from 'three';
import { WIDTH, HEIGHT, bookOutline, cards } from './artwork.js';

export const VIEW_DISTANCE = 16;
export const VIEW_HEIGHT = 7.7;
const pixel = VIEW_HEIGHT / HEIGHT;
const tilt = T.MathUtils.degToRad(24);
export const bookUp = new T.Vector3(0, Math.cos(tilt), Math.sin(tilt));
const cardNormal = new T.Vector3(0, -bookUp.z, bookUp.y);
const cardTilt = tilt - T.MathUtils.degToRad(10);
const uprightNormal = new T.Vector3(0, -Math.sin(cardTilt), Math.cos(cardTilt));
const creaseY = 305;
const creaseDepth = -2.22;
export const bookCenterZ = 1.05;
export const leafWidth = 5.08;
export const leafDepth = 6.60;

function illustrationPoint(x, y, depth) {
  const scale = pixel * (1 - depth / VIEW_DISTANCE);
  return new T.Vector3((x - WIDTH / 2) * scale, (HEIGHT / 2 - y) * scale, depth);
}

function backingPoint(x, y, depth) {
  const p = illustrationPoint(x, y, depth);
  const lineWidth = WIDTH / 2 * pixel * (1 - depth / VIEW_DISTANCE);
  const halfWidth = leafWidth - .09;
  const ground = T.MathUtils.smoothstep(y, creaseY + 4, creaseY + 33);
  p.x *= T.MathUtils.lerp(Math.min(1, halfWidth / lineWidth), halfWidth / lineWidth, ground);
  const front = bookCenterZ + leafDepth / 2 - .10;
  const excess = Math.max(0, p.dot(cardNormal) - front);
  p.addScaledVector(cardNormal, -excess * ground);
  return p;
}

export const pageLevel = illustrationPoint(WIDTH / 2, creaseY, creaseDepth).dot(bookUp);

function depthOnPlane(y, normal, anchorY, anchorDepth) {
  const anchor = illustrationPoint(WIDTH / 2, anchorY, anchorDepth);
  const height = (HEIGHT / 2 - y) * pixel;
  return (anchor.dot(normal) - height * normal.y) / (normal.z - height * normal.y / VIEW_DISTANCE);
}

function pageDepth(y) {
  return depthOnPlane(y, bookUp, creaseY, creaseDepth);
}

function spreadDepth(_x, y) {
  const wall = depthOnPlane(y, cardNormal, creaseY, creaseDepth);
  const page = pageDepth(y);
  // Round the crease toward the viewer so the paper stays above the binding.
  const rounding = .45;
  const overlap = Math.max(0, 1 - Math.abs(wall - page) / rounding);
  return Math.max(wall, page) + overlap * overlap * rounding * .25;
}

function makeCanvas(width, height, read = false) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d', { willReadFrequently: read });
}

function trace(data) {
  const svgPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  svgPath.setAttribute('d', data);
  const length = svgPath.getTotalLength();
  const count = Math.max(8, Math.ceil(length / 2.5));
  const points = Array.from({ length: count }, (_, i) => svgPath.getPointAtLength(i * length / count));
  const bounds = {
    x: Math.max(0, Math.floor(Math.min(...points.map(p => p.x))) - 2),
    y: Math.max(0, Math.floor(Math.min(...points.map(p => p.y))) - 2),
    right: Math.min(WIDTH, Math.ceil(Math.max(...points.map(p => p.x))) + 2),
    bottom: Math.min(HEIGHT, Math.ceil(Math.max(...points.map(p => p.y))) + 2),
  };
  return { mask: new Path2D(data), points, bounds };
}

function setArtworkTransform(context, bounds) {
  const sx = context.canvas.width / (bounds.right - bounds.x);
  const sy = context.canvas.height / (bounds.bottom - bounds.y);
  context.setTransform(sx, 0, 0, sy, -bounds.x * sx, -bounds.y * sy);
}

function drawIllustration(context, image, bounds) {
  setArtworkTransform(context, bounds);
  context.drawImage(image, 0, 0, WIDTH, HEIGHT);
}

function artworkTexture(image, bounds, shape, anisotropy) {
  const context = makeCanvas(image.width, image.height);
  drawIllustration(context, image, bounds);
  if (shape) {
    context.globalCompositeOperation = 'destination-in';
    context.fill(shape);
  }
  const texture = new T.CanvasTexture(context.canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}
function spriteArtwork(image, box, anisotropy) {
  const scale = Math.min(1, 768 / Math.max(image.width, image.height));
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);
  const raw = makeCanvas(width, height, true);
  raw.drawImage(image, 0, 0, width, height);
  const rgba = raw.getImageData(0, 0, width, height).data;
  let left = width, top = height, right = 0, bottom = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3] < 145) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x + 1);
      bottom = Math.max(bottom, y + 1);
    }
  }
  const cropWidth = right - left;
  const cropHeight = bottom - top;
  if (cropWidth <= 0 || cropHeight <= 0) throw new Error('Empty paper sprite');
  const crop = makeCanvas(cropWidth, cropHeight);
  crop.drawImage(raw.canvas, left, top, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
  const [x0, y0, x1, y1] = box;
  const fit = Math.min((x1 - x0) / cropWidth, (y1 - y0) / cropHeight);
  const x = (x0 + x1 - cropWidth * fit) / 2;
  const y = y1 - cropHeight * fit;
  const bounds = { x, y, right: x + cropWidth * fit, bottom: y1 };
  const texture = new T.CanvasTexture(crop.canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  const contains = (px, py) => px >= x && px < bounds.right && py >= y && py < y1 &&
    rgba[((top + Math.floor((py - y) / fit)) * width + left + Math.floor((px - x) / fit)) * 4 + 3] > 220;
  return { bounds, texture, contains };
}

function surfaceGeometry(bounds, textureBounds, depth, cols, rows, positionAt = illustrationPoint) {
  const geometry = new T.PlaneGeometry(1, 1, cols, rows);
  const positions = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const originalDepth = new Float32Array(positions.count);
  for (let i = 0; i < positions.count; i++) {
    const x = T.MathUtils.lerp(bounds.x, bounds.right, uv.getX(i));
    const y = T.MathUtils.lerp(bounds.y, bounds.bottom, 1 - uv.getY(i));
    const p = positionAt(x, y, depth(x, y));
    originalDepth[i] = p.z;
    positions.setXYZ(i, p.x, p.y, p.z);
    uv.setXY(i,
      (x - textureBounds.x) / (textureBounds.right - textureBounds.x),
      (textureBounds.bottom - y) / (textureBounds.bottom - textureBounds.y),
    );
  }
  geometry.setAttribute('referenceDepth', new T.BufferAttribute(originalDepth, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

function paperMaterial(texture, grain, cutout) {
  const material = new T.MeshBasicMaterial({
    map: texture,
    alphaTest: cutout ? .43 : 0,
    alphaToCoverage: cutout,
    side: cutout ? T.DoubleSide : T.FrontSide,
    transparent: !cutout,
    depthWrite: cutout,
    toneMapped: false,
  });
  // Projective coordinates keep the source artwork aligned across the curved open pages.
  material.onBeforeCompile = shader => {
    const varying = 'varying vec3 vIllustrationUv;';
    shader.uniforms.paperGrain = { value: grain };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${varying}\nattribute float referenceDepth;`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        float referenceW = ${VIEW_DISTANCE.toFixed(1)} - referenceDepth;
        vIllustrationUv = vec3(vMapUv * referenceW, referenceW);
      `);
    const sampling = T.ShaderChunk.map_fragment
      .replace('vMapUv', 'illustrationUV')
      .replace('diffuseColor *= sampledDiffuseColor;', `
        if (!gl_FrontFacing) {
          vec3 ink = sampledDiffuseColor.rgb;
          float detail = dot(ink, vec3(0.21, 0.72, 0.07));
          vec3 cardstock = texture2D(paperGrain, illustrationUV * 2.0).rgb;
          sampledDiffuseColor.rgb = cardstock * (0.54 + detail * 0.31);
        }
        diffuseColor *= sampledDiffuseColor;
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        ${varying}
        uniform sampler2D paperGrain;
      `)
      .replace('#include <map_fragment>', `
        vec2 illustrationUV = vIllustrationUv.xy / vIllustrationUv.z;
        illustrationUV.y = max(illustrationUV.y, illustrationUV.y * -.37);
        ${sampling}
      `);
  };
  return material;
}

function paperEdge(points, depth, thickness, color) {
  const positions = [];
  const indices = [];
  const rows = [];
  for (const [i, point] of points.entries()) {
    const z = depth(point.x, point.y);
    const stock = typeof thickness === 'number' ? thickness : thickness(point.y);
    const front = backingPoint(point.x, point.y, z);
    const rear = backingPoint(point.x, point.y, z - stock);
    rear.x = front.x;
    positions.push(...front, ...rear);
    rows.push(point.y, point.y);
    const k = i * 2;
    const next = ((i + 1) % points.length) * 2;
    indices.push(k, next, k + 1, next, next + 1, k + 1);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.userData.rows = rows;
  return new T.Mesh(geometry, new T.MeshBasicMaterial({ color, side: T.DoubleSide }));
}

function attachmentPoint(card, preferred = card.tab) {
  const { x, y, right, bottom } = card.spriteLayer.bounds;
  const { contains } = card.spriteLayer;
  const hint = preferred ?? [(x + right) / 2, (y + bottom) / 2];
  if (contains(...hint)) return hint;
  let best = null;
  let closest = Infinity;
  for (let row = y + 1; row < bottom; row += 2) {
    for (let col = x + 1; col < right; col += 2) {
      const distance = (col - hint[0]) ** 2 + (row - hint[1]) ** 2;
      if (distance >= closest || !contains(col, row)) continue;
      closest = distance;
      best = [col, row];
    }
  }
  return best;
}

function fitSupport(card, backing, context, material, host = null) {
  const anchor = attachmentPoint(card);
  if (!anchor) return null;
  const [x, y] = anchor;
  const top = card.point(x, y, card.depth(x, y));
  if (host || (card.suspended && context.isPointInPath(backing, x, y))) {
    const [rootX, rootY] = host ? attachmentPoint(host, [x, y]) : [x, y];
    const root = host ? host.point(rootX, rootY, host.depth(rootX, rootY)) : backingPoint(x, y, spreadDepth(x, y));
    const span = top.clone().sub(root);
    const connector = new T.Mesh(new T.CylinderGeometry(.022, .022, span.length() + .036, 8), material);
    connector.position.copy(root).addScaledVector(span, .5);
    connector.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), span.normalize());
    connector.name = `${card.name} · 背板连接`;
    connector.userData.attachment = { top, root, y: rootY };
    return connector;
  }
  const height = top.dot(bookUp) - pageLevel + .05;
  const footZ = T.MathUtils.clamp(top.dot(cardNormal), bookCenterZ - leafDepth / 2 + .61, bookCenterZ + leafDepth / 2 - .2);
  const limit = leafWidth - .25;
  const footX = T.MathUtils.clamp(top.x, -limit, limit);
  const foot = new T.Vector3(footX, 0, 0).addScaledVector(bookUp, pageLevel - .05).addScaledVector(cardNormal, footZ);
  const rear = foot.clone().addScaledVector(cardNormal, -Math.min(.47, .11 + Math.abs(height) * .37));
  const halfWidth = Math.min(.14, .045 + height * .084);
  const points = [top, foot, rear].flatMap((point, i) => {
    const width = i === 0 ? .023 : Math.max(.04, halfWidth);
    return [point.x - width, point.y, point.z, point.x + width, point.y, point.z];
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute([0,.92,1,.92,0,.1,1,.1,0,0,1,0], 2));
  geometry.setIndex([0, 2, 4, 1, 5, 3, 0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4, 4, 5, 1, 4, 1, 0]);
  geometry.computeVertexNormals();
  const support = new T.Mesh(geometry, material);
  support.name = `${card.name} · 书页折撑`;
  support.userData.attachment = { top };
  return support;
}

const foldAxis = new T.Vector3(1, 0, 0);
const cylinderAxis = new T.Vector3(0, 1, 0);

function movingVertices(mesh) {
  mesh.frustumCulled = false;
  const position = mesh.geometry.getAttribute('position');
  return { position, rest: position.array.slice(), uv: mesh.geometry.getAttribute('uv'), rows: mesh.geometry.userData.rows };
}

function foldMechanism(scenery, spread, edge, rigs) {
  const bookHinge = illustrationPoint(WIDTH / 2, creaseY, creaseDepth);
  const sheets = [movingVertices(spread), movingVertices(edge)];
  const backingRotation = new T.Quaternion();
  const point = new T.Vector3();
  const moved = new T.Vector3();
  const target = new T.Vector3();
  const root = new T.Vector3();
  const span = new T.Vector3();
  const rearLimit = bookCenterZ - leafDepth / 2 + .12;
  const frontLimit = bookCenterZ + leafDepth / 2 - .12;
  let tuck = 0;

  function moveBacking(original, y, result) {
    const hingeWeight = 1 - T.MathUtils.smoothstep(y, creaseY - 3, creaseY + 21);
    result.copy(original).sub(bookHinge).applyQuaternion(backingRotation).add(bookHinge)
      .lerp(original, 1 - hingeWeight);
    const depth = result.dot(cardNormal);
    return result.addScaledVector(cardNormal, (T.MathUtils.clamp(depth, rearLimit, frontLimit) - depth) * tuck);
  }

  return (amount, showFolded = false) => {
    scenery.visible = showFolded || amount < 1;
    if (!scenery.visible) return;
    tuck = T.MathUtils.smoothstep(amount, .72, 1);
    const backTurn = T.MathUtils.smoothstep(amount, .31, 1);
    backingRotation.setFromAxisAngle(foldAxis, backTurn * Math.PI / 2);
    for (const { position, rest, uv, rows } of sheets) {
      for (let i = 0; i < position.count; i++) {
        point.fromArray(rest, i * 3);
        moveBacking(point, rows ? rows[i] : (1 - uv.getY(i)) * HEIGHT, moved);
        position.setXYZ(i, moved.x, moved.y, moved.z);
      }
      position.needsUpdate = true;
    }
    for (const rig of rigs) {
      const { carrier, hinge, angle, support, attachment, vertices, delay, stack, footprint } = rig;
      const turn = attachment?.root ? backTurn : T.MathUtils.smoothstep(amount, delay, delay + .55);
      carrier.quaternion.setFromAxisAngle(foldAxis, angle * turn);
      target.copy(hinge);
      if (attachment?.root) {
        moveBacking(attachment.root, attachment.y, root);
        target.sub(attachment.root).applyQuaternion(backingRotation).multiplyScalar(1 - .98 * turn).add(root);
        target.x = hinge.x;
      }
      target.addScaledVector(bookUp, stack * turn);
      carrier.position.copy(target).sub(moved.copy(hinge).applyQuaternion(carrier.quaternion));
      if (tuck > 0) {
        let min = Infinity, max = -Infinity;
        for (const corner of footprint) {
          const depth = point.copy(corner).applyQuaternion(carrier.quaternion).add(carrier.position).dot(cardNormal);
          min = Math.min(min, depth);
          max = Math.max(max, depth);
        }
        const shift = (Math.max(0, rearLimit - min) - Math.max(0, max - frontLimit)) * tuck;
        carrier.position.addScaledVector(cardNormal, shift);
        target.addScaledVector(cardNormal, shift);
      }

      if (attachment?.root) {
        span.subVectors(target, root);
        const length = span.length();
        support.position.copy(root).lerp(target, .5);
        support.scale.y = (length + .036) / support.geometry.parameters.height;
        if (length > 1e-5) support.quaternion.setFromUnitVectors(cylinderAxis, span.multiplyScalar(1 / length));
      } else if (vertices) {
        const { position, rest } = vertices;
        for (let i = 0; i < 2; i++) {
          point.fromArray(rest, i * 3).applyQuaternion(carrier.quaternion).add(carrier.position);
          position.setXYZ(i, point.x, point.y, point.z);
        }
        position.needsUpdate = true;
        support.geometry.computeVertexNormals();
      }
    }
  };
}

export function buildBook(assets, renderer) {
  const world = new T.Group();
  const scenery = new T.Group();
  world.add(scenery);
  const supports = new T.Group();
  const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const grain = new T.Texture(assets.paper);
  grain.colorSpace = T.SRGBColorSpace;
  grain.wrapS = grain.wrapT = T.MirroredRepeatWrapping;
  grain.needsUpdate = true;
  const supportStock = new T.MeshStandardMaterial({ map: grain, color: '#d2b18a', roughness: 1, side: T.DoubleSide });
  const silhouette = trace(bookOutline);
  const cutouts = cards.map(card => {
    const atFoot = card.host ? 0 : pageDepth(card.foot) + card.lift;
    const depth = (_x, y) => depthOnPlane(y, uprightNormal, card.foot, atFoot);
    const spriteLayer = spriteArtwork(assets.sprites[card.sprite], card.box, anisotropy);
    return { ...card, depth, spriteLayer };
  });
  const carriers = new Map();
  for (const card of cutouts) {
    const host = cutouts.find(other => other.name === card.host);
    if (host) {
      card.depth = (x, y) => host.depth(x, y) + .075;
      if (card.mount === 'top') {
        const [x0, y0, x1, y1] = card.box;
        const shift = host.spriteLayer.bounds.y + 8 - y1;
        card.spriteLayer = spriteArtwork(assets.sprites[card.sprite], [x0, y0 + shift, x1, y1 + shift], anisotropy);
        card.tab = [(x0 + x1) / 2, y1 + shift - 3];
      }
    }
    carriers.set(card.name, new T.Group());
  }
  function corners(card, at = illustrationPoint) {
    const { x, y, right, bottom } = card.spriteLayer.bounds;
    return [[x, y], [right, y], [x, bottom], [right, bottom]]
      .map(([px, py]) => at(px, py, card.depth(px, py)));
  }
  for (const card of cutouts.filter(piece => !piece.host)) {
    const assembly = [card, ...cutouts.filter(piece => piece.host === card.name)];
    const xs = assembly.flatMap(piece => corners(piece).map(point => point.x));
    const limit = leafWidth - .1;
    const shift = Math.max(0, -limit - Math.min(...xs)) - Math.max(0, Math.max(...xs) - limit);
    for (const piece of assembly) {
      piece.point = (x, y, z) => {
        const p = illustrationPoint(x, y, z);
        p.x += shift;
        return p;
      };
    }
  }
  const imageBounds = { x: 0, y: 0, right: WIDTH, bottom: HEIGHT };
  const pages = artworkTexture(assets.restoration, imageBounds, silhouette.mask, anisotropy);
  const spread = new T.Mesh(
    surfaceGeometry(imageBounds, imageBounds, spreadDepth, 96, 112, backingPoint),
    paperMaterial(pages, grain, true),
  );
  spread.name = '书页和夜空';
  spread.castShadow = true;
  const bookEdge = y => .036 + .046 * T.MathUtils.smoothstep(y, 330, 485);
  const visibleOutline = silhouette.points.map(({ x, y }) => ({
    x: T.MathUtils.clamp(x, 0, WIDTH),
    y: T.MathUtils.clamp(y, 0, HEIGHT),
  }));
  const spreadEdge = paperEdge(visibleOutline, spreadDepth, bookEdge, '#a38177');
  scenery.add(spread, spreadEdge);

  const hitTest = makeCanvas(1, 1);
  const rigs = [];
  cutouts.forEach((card, i) => {
    const { bounds, texture } = card.spriteLayer;
    const material = paperMaterial(texture, grain, true);
    material.alphaTest = .58;
    const surface = new T.Mesh(
      surfaceGeometry(bounds, bounds, card.depth, 1, 1, card.point),
      material,
    );
    surface.name = card.name;
    surface.castShadow = true;
    const carrier = carriers.get(card.name);
    carrier.add(surface);
    const host = cutouts.find(other => other.name === card.host);
    const support = fitSupport(card, silhouette.mask, hitTest, supportStock, host);
    if (host) {
      const hostCarrier = carriers.get(host.name);
      hostCarrier.add(carrier);
      if (support) hostCarrier.add(support);
      return;
    }
    scenery.add(carrier);
    if (support) supports.add(support);
    const attachment = support?.userData.attachment;
    const x = (bounds.x + bounds.right) / 2;
    const topY = bounds.y;
    const base = card.point(x, card.foot, card.depth(x, card.foot));
    const up = card.point(x, topY, card.depth(x, topY)).sub(base);
    const lean = Math.atan2(up.dot(cardNormal), up.dot(bookUp));
    const hinge = attachment?.root ? attachment.top : base.clone().addScaledVector(up, (pageLevel - base.dot(bookUp)) / up.dot(bookUp));
    const depthFromCenter = hinge.dot(cardNormal) - bookCenterZ;
    const forward = up.length() <= leafDepth / 2 - depthFromCenter - .13 || depthFromCenter <= 0;
    const depthOrder = T.MathUtils.clamp((card.foot - 345) / 130, 0, 1);
    rigs.push({
      carrier, hinge, support, attachment,
      footprint: [card, ...cutouts.filter(piece => piece.host === card.name)].flatMap(piece => corners(piece, piece.point)),
      angle: (forward || attachment?.root ? Math.PI / 2 : -Math.PI / 2) - lean,
      delay: (1 - depthOrder) * .32,
      stack: .019 + (cutouts.length - i) * .004,
      vertices: support && !attachment.root ? movingVertices(support) : null,
    });
  });

  scenery.add(supports);
  const setFold = foldMechanism(scenery, spread, spreadEdge, rigs);
  return { world, supports, setFold };
}
