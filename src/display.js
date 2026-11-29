import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { bookUp, pageLevel, bookCenterZ, leafDepth, leafWidth } from './book.js';

function woodGrain(image) {
  const texture = new T.Texture(image);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.MirroredRepeatWrapping;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function contactShadow(surfaceHeight) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  const fade = context.createRadialGradient(64, 64, 21, 64, 64, 64);
  fade.addColorStop(0, 'rgba(36,13,8,.78)');
  fade.addColorStop(.59, 'rgba(36,13,8,.49)');
  fade.addColorStop(1, 'rgba(36,13,8,0)');
  context.fillStyle = fade;
  context.fillRect(0, 0, 128, 128);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  const shadow = new T.Mesh(new T.PlaneGeometry(13.3, 9.6), material);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, surfaceHeight + .008, .94);
  shadow.renderOrder = 1;
  return shadow;
}

function pageEdges(grain) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  context.drawImage(grain, 0, 0, 512, 128);
  for (let row = 9; row < 125; row += 9) {
    context.fillStyle = row % 18 ? '#b98c6078' : '#8057318a';
    context.fillRect(0, row, 512, 1.3);
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({ map: texture, roughness: .98 });
}

function flexibleSpine(texture, pivotY) {
  const geometry = new T.PlaneGeometry(1, 1, 32, 1);
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const flat = uv.array.slice();
  const strip = new T.Mesh(geometry, new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide }));
  strip.name = '连续皮革书脊';
  strip.frustumCulled = false;

  function bend(angle) {
    const fixedX = .13;
    const fixedY = pageLevel - .336;
    const coverX = -.13;
    const coverY = fixedY - pivotY;
    const c = Math.cos(angle), s = Math.sin(angle);
    const movingX = c * coverX - s * coverY;
    const movingY = pivotY + s * coverX + c * coverY;
    const handle = .15 + Math.sin(-angle / 2) * .23;
    for (let i = 0; i < position.count; i++) {
      const t = flat[i * 2], v = flat[i * 2 + 1];
      const u = 1 - t;
      const x = u ** 3 * fixedX + 3 * u * u * t * (fixedX - handle)
        + 3 * u * t * t * (movingX + c * handle) + t ** 3 * movingX;
      const y = u ** 3 * fixedY + 3 * u * u * t * fixedY
        + 3 * u * t * t * (movingY + s * handle) + t ** 3 * movingY;
      position.setXYZ(i, x, Math.max(pageLevel - .341, y), bookCenterZ + (v - .5) * (leafDepth - .07));
      uv.setXY(i, .004 + t * .147, 1 - v);
    }
    position.needsUpdate = true;
    uv.needsUpdate = true;
  }

  bend(0);
  return { strip, bend };
}
function bookBinding(display, spineParent, foldedArtwork, jacket, paperGrain) {
  const cover = new T.MeshStandardMaterial({ color: '#552747', roughness: .83 });
  const gold = new T.MeshStandardMaterial({ color: '#bd8a44', roughness: .57, metalness: .21 });
  const fiber = new T.Texture(paperGrain);
  fiber.colorSpace = T.SRGBColorSpace;
  fiber.needsUpdate = true;
  fiber.anisotropy = 8;
  const paper = new T.MeshStandardMaterial({ color: '#dcc39a', map: fiber, roughness: .98 });
  const edge = pageEdges(paperGrain);
  const flyleaf = new T.MeshStandardMaterial({ map: fiber, color: '#fff5df', roughness: 1 });
  const printed = new T.MeshBasicMaterial({ map: foldedArtwork, side: T.DoubleSide });
  const jacketTexture = new T.Texture(jacket);
  jacketTexture.colorSpace = T.SRGBColorSpace;
  jacketTexture.anisotropy = 8;
  jacketTexture.needsUpdate = true;
  const spineY = pageLevel + .034;
  const hinge = new T.Group();
  hinge.position.y = spineY;
  hinge.name = '沿书脊翻转的左半册';
  display.add(hinge);

  function board(parent, width, height, depth, radius, material, x, y, z) {
    const geometry = new RoundedBoxGeometry(width, height, depth, 3, radius);
    const piece = new T.Mesh(geometry, material);
    piece.position.set(x, y - parent.position.y, z);
    piece.castShadow = true;
    piece.receiveShadow = true;
    parent.add(piece);
    return piece;
  }

  const liners = [];
  const coverSurfaces = [];
  for (const direction of [-1, 1]) {
    const parent = direction === -1 ? hinge : display;
    const x = direction * leafWidth / 2;
    const shell = board(parent, leafWidth, .1, leafDepth, .042, cover, x, pageLevel - .292, bookCenterZ);
    if (direction === -1) coverSurfaces.push(shell);
    board(parent, leafWidth - .068, .023, leafDepth - .11, .011, gold, x, pageLevel - .233, bookCenterZ);
    const stackGeometry = new T.BoxGeometry(leafWidth - .18, .21, leafDepth - .28);
    const stack = new T.Mesh(stackGeometry, [edge, edge, paper, paper, edge, edge]);
    stack.position.set(x, pageLevel - .125 - parent.position.y, bookCenterZ);
    parent.add(stack);
    board(parent, leafWidth - .35, .09, .19, .034, paper, x, pageLevel - .024, bookCenterZ - leafDepth / 2 + .34);
    const lining = board(parent, leafWidth - .20, .026, leafDepth - .32, .011, flyleaf, x, pageLevel + .012, bookCenterZ);
    liners.push(lining);
  }
  // A single printed sheet passes across the gutter as the moving half rises.
  const imprint = new T.PlaneGeometry(leafWidth * 2 - .24, leafDepth - .36, 128, 1);
  const paperPosition = imprint.getAttribute('position');
  const uv = imprint.getAttribute('uv');
  const flat = paperPosition.array.slice();
  const print = new T.Mesh(imprint, printed);
  print.frustumCulled = false;
  display.add(print);
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, .5 + flat[i * 3] / (leafWidth * 2), .5 + flat[i * 3 + 1] / leafDepth);
  }
  const coverPrint = new T.PlaneGeometry(leafWidth - .09, leafDepth - .09);
  const coverUV = coverPrint.getAttribute('uv');
  for (let i = 0; i < coverUV.count; i++) coverUV.setX(i, .158 + .839 * coverUV.getX(i));
  const title = new T.Mesh(coverPrint, new T.MeshStandardMaterial({ map: jacketTexture, roughness: .9 }));
  title.rotation.set(Math.PI / 2, 0, Math.PI);
  title.position.set(-leafWidth / 2, pageLevel - .344 - spineY, bookCenterZ);
  hinge.add(title);
  coverSurfaces.push(title);
  const { strip, bend } = flexibleSpine(jacketTexture, spineY);
  spineParent.add(strip);
  function turnCover(turn, showLiners) {
    hinge.rotation.z = -Math.PI * turn;
    bend(hinge.rotation.z);
    for (const liner of liners) liner.visible = showLiners;
    print.visible = showLiners && turn < .999;
    if (!print.visible) return;
    const innerFace = pageLevel + .027 - spineY;
    for (let i = 0; i < paperPosition.count; i++) {
      const x = flat[i * 3];
      const angle = hinge.rotation.z * (1 - T.MathUtils.smoothstep(x, -.22, 0));
      const y = Math.sin(angle) * x + Math.cos(angle) * innerFace;
      paperPosition.setXYZ(i, Math.cos(angle) * x - Math.sin(angle) * innerFace,
        spineY + y, bookCenterZ - flat[i * 3 + 1]);
    }
    paperPosition.needsUpdate = true;
  }
  return { turnCover, coverSurfaces };
}

function shelfLeather(paper) {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 256;
  const ink = canvas.getContext('2d');
  ink.drawImage(paper, 0, 0, 96, 256);
  ink.fillStyle = '#93816c88';
  ink.fillRect(0, 0, 96, 256);
  ink.strokeStyle = '#c5ae82';
  ink.lineWidth = 2;
  ink.strokeRect(9, 15, 78, 226);
  for (const y of [26, 53, 107, 174, 220, 234]) {
    ink.fillStyle = '#382b25';
    ink.fillRect(3, y, 90, 4);
    ink.fillStyle = '#e7c99a';
    ink.fillRect(3, y + 4, 90, 2);
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function libraryRoom(image, paperGrain) {
  const room = new T.Group();
  room.name = '三维书房';
  const tabletop = pageLevel - .342;
  const floorY = tabletop - 6.6;
  const walnut = woodGrain(image);
  const joinery = walnut.clone();
  joinery.repeat.set(1, 2);
  joinery.needsUpdate = true;
  const wood = new T.MeshStandardMaterial({ map: joinery, color: '#b09175', roughness: .56 });
  const edge = new T.MeshStandardMaterial({ map: joinery, color: '#6f4f40', roughness: .61 });
  const top = new T.MeshStandardMaterial({ map: walnut, bumpMap: walnut, bumpScale: .038, color: '#ddc7ac', roughness: .41 });
  const plaster = new T.MeshStandardMaterial({ color: '#302526', roughness: 1 });
  function box(parent, name, w, h, d, x, y, z, material) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  const floor = box(room, '书房地面', 59, .35, 59, 0, floorY - .175, 0, wood);
  floor.receiveShadow = true;
  const table = new T.Mesh(new RoundedBoxGeometry(17.7, .46, 13.8, 4, .16), [wood, wood, top, wood, wood, wood]);
  table.name = '实木桌面';
  table.position.set(0, tabletop - .23, .25);
  table.castShadow = table.receiveShadow = true;
  room.add(table, contactShadow(tabletop));
  for (const z of [-6.56, 7.06]) box(room, '桌面压边', 17.25, .10, .14, 0, tabletop - .44, z, edge);
  for (const x of [-8.62, 8.62]) box(room, '桌面压边', .14, .10, 13.28, x, tabletop - .44, .25, edge);
  for (const x of [-7.5, 7.5]) for (const z of [-5.6, 6.1]) {
    box(room, '桌腿', .72, 6.2, .72, x, floorY + 3.1, z, edge);
  }
  for (const z of [-5.98, 6.48]) box(room, '桌围板', 16.9, .8, .27, 0, tabletop - .73, z, wood);
  for (const x of [-8.15, 8.15]) box(room, '桌围板', .27, .8, 12.2, x, tabletop - .73, .25, wood);

  const shelf = new T.Group();
  box(shelf, '墙面', 55, 19, .35, 0, 9.45, 0, plaster);
  const colors = ['#864b48', '#56596b', '#925f41', '#535e49', '#916b42', '#67404d'].map(color => new T.Color(color));
  const leather = new T.MeshStandardMaterial({ map: shelfLeather(paperGrain), roughness: .69 });
  const books = new T.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 1, .07), leather, 630);
  books.name = '书架藏书';
  const pose = new T.Object3D();
  let index = 0;
  for (let bay = 0; bay < 7; bay++) {
    const x = (bay - 3) * 6.68;
    box(shelf, '书架背板', 6.58, 13, .18, x, 6.5, .31, edge);
    for (const side of [-1, 1]) box(shelf, '书架立柱', .28, 13, 1.2, x + side * 3.16, 6.5, .91, wood);
    box(shelf, '书柜顶檐', 6.64, .28, 1.52, x, 13.05, .93, wood);
    box(shelf, '书柜踢脚线', 6.64, .26, 1.46, x, .23, .89, edge);
    for (let row = 0; row < 6; row++) {
      const y = 1 + row * 2.05;
      box(shelf, '书架层板', 6.58, .22, 1.3, x, y, .87, wood);
      box(shelf, '层板压线', 6.29, .047, .09, x, y + .018, 1.55, edge);
      for (let col = 0; col < 15; col++) {
        const i = bay * 90 + row * 15 + col;
        if ((col + row * 4 + bay * 3) % 15 >= 10 + (row + bay) % 4) continue;
        const h = 1.12 + (i * 17 % 11) * .057;
        const w = .22 + (i * 13 % 9) * .022;
        pose.position.set(x - 2.76 + col * .38, y + .11 + h / 2, .88 + (i % 3) * .05);
        pose.scale.set(w, h, .58);
        pose.rotation.z = col % 5 === 4 ? ((i % 7) - 3) * .014 : 0;
        pose.updateMatrix();
        books.setMatrixAt(index, pose.matrix);
        books.setColorAt(index++, colors[(Math.floor(col / 4) + row + bay * 2) % colors.length]);
      }
    }
  }
  books.count = index;
  shelf.add(books);
  for (let wall = 0; wall < 4; wall++) {
    const angle = wall * Math.PI / 2;
    const panel = wall === 0 ? shelf : shelf.clone();
    panel.name = '环绕书架';
    panel.rotation.y = angle;
    panel.position.set(-27 * Math.sin(angle), floorY, -27 * Math.cos(angle));
    room.add(panel);
  }
  const brass = new T.MeshStandardMaterial({ color: '#a37137', metalness: .6, roughness: .35 });
  const amber = new T.MeshStandardMaterial({ color: '#ffce82', emissive: '#ff9d35', emissiveIntensity: 1.4 });
  for (const x of [-12, 12]) {
    const fixture = new T.Group();
    fixture.position.set(x, floorY + 10.4, -25.65);
    box(fixture, '壁灯底座', .57, 1.04, .15, 0, 0, .05, brass);
    const shade = new T.Mesh(new T.CylinderGeometry(.27, .45, .68, 24), amber);
    shade.position.set(0, .62, .43);
    const pool = new T.PointLight('#ffaa64', 18, 7.5, 2);
    pool.position.set(0, .37, .88);
    fixture.add(shade, pool);
    room.add(fixture);
  }
  const lamp = new T.Group();
  lamp.name = '桌面黄铜灯';
  lamp.position.set(-7.28, tabletop, -4.65);
  const base = new T.Mesh(new T.CylinderGeometry(.48, .58, .14, 32), brass);
  const collar = new T.Mesh(new T.CylinderGeometry(.13, .34, .24, 24), brass);
  const arm = new T.CatmullRomCurve3([
    new T.Vector3(0, .15, 0), new T.Vector3(0, 1.48, 0),
    new T.Vector3(.14, 2.14, 0), new T.Vector3(.57, 2.39, .03),
    new T.Vector3(1.05, 2.29, .06),
  ]);
  const post = new T.Mesh(new T.TubeGeometry(arm, 24, .075, 10), brass);
  const shade = new T.Mesh(new T.SphereGeometry(.60, 32, 16, 0, 2 * Math.PI, 0, Math.PI / 2), brass);
  const rim = new T.Mesh(new T.TorusGeometry(.60, .033, 8, 32), brass);
  const diffuser = new T.Mesh(new T.CylinderGeometry(.546, .546, .018, 36), amber);
  base.position.y = .07;
  collar.position.y = .22;
  shade.position.set(1.05, 1.76, .06);
  rim.rotation.x = Math.PI / 2;
  rim.position.copy(shade.position);
  diffuser.position.set(1.05, 1.748, .06);
  const glow = new T.SpotLight('#ffd0a2', 86, 10, .83, .67, 2);
  glow.position.set(1.05, 1.7, .06);
  glow.target.position.set(1.82, .02, .83);
  lamp.add(base, collar, post, shade, rim, diffuser, glow, glow.target);
  room.add(lamp);
  return room;
}

export function buildDisplay(image, foldedArtwork, jacket, paperGrain) {
  const display = new T.Group();
  display.name = '木桌与立体书装帧';
  display.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), bookUp);
  display.add(libraryRoom(image, paperGrain));
  const binding = new T.Group();
  display.add(binding);
  const boards = new T.Group();
  binding.add(boards);
  const { turnCover: setCover, coverSurfaces } = bookBinding(boards, binding, foldedArtwork, jacket, paperGrain);

  const ambient = new T.HemisphereLight('#f2e5d7', '#67534f', 1.15);
  const key = new T.DirectionalLight('#fff0df', 2.25);
  key.position.set(-8, 13, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 34 });
  key.shadow.normalBias = .027;
  key.shadow.bias = -.0003;
  key.target.position.set(0, pageLevel, 0);
  display.add(ambient, key, key.target);
  return { display, setCover, coverSurfaces };
}
