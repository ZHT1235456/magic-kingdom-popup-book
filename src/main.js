import * as T from 'three';
import { isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { WIDTH, HEIGHT } from './artwork.js';
import { buildBook, bookUp, bookCenterZ, leafDepth, leafWidth, pageLevel, VIEW_DISTANCE, VIEW_HEIGHT } from './book.js';
import { buildDisplay } from './display.js';
import jacketReference from '../magic-kingdom-jacket-landscape.png';
import restorationReference from '../magic-landscape.png';
import paperReference from '../magic-paper-grain.png';
import walnutReference from '../library-walnut.png';
import './style.css';

if (isTauri()) {
  const exit = document.querySelector('.desktop-exit');
  exit.hidden = false;
  const close = () => getCurrentWindow().close().catch(error => console.error('Could not close the window.', error));
  exit.addEventListener('click', close);
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented) close();
  });
}

const stage = document.querySelector('#stage');
const reader = document.querySelector('.reader');
const image = document.querySelector('#artwork');
const help = document.querySelector('#help');
const helpText = help.textContent;

const chapters = [
  { title: '月瀑城堡', frame: [WIDTH / 2, HEIGHT / 2, 1] },
  { title: '萤火森林', frame: [299, 261, .70] },
  { title: '星门彼岸', frame: [553, 277, .69] },
];

let page = 0;
let moveToChapter = () => {};
let chapterLocked = false;
function showChapter(index) {
  if (chapterLocked || index < 0 || index >= chapters.length) return;
  page = index;
  document.querySelector('#chapter-status').textContent = `${chapters[page].title}，第 ${page + 1} 章，共 ${chapters.length} 章`;
  moveToChapter();
}

let actOnBook = () => {};
reader.addEventListener('keydown', event => {
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    actOnBook();
  } else if (event.key === 'Home') {
    event.preventDefault();
    moveToChapter();
  }
});
document.addEventListener('keydown', event => {
  if (chapterLocked || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    showChapter(page + (event.key === 'ArrowRight' ? 1 : -1));
  }
});

showChapter(0);
function loadImage(url) {
  const asset = new Image();
  asset.src = url;
  return asset.decode().then(() => asset);
}

const spriteFiles = import.meta.glob('../sprites/*.png', { eager: true, import: 'default', query: '?url' });
const spritesLoaded = Promise.all(Object.entries(spriteFiles).map(async ([path, url]) => {
  return [path.split('/').pop().slice(0, -4), await loadImage(url)];
})).then(Object.fromEntries);

Promise.all([image.decode(), loadImage(jacketReference),
  loadImage(restorationReference), loadImage(paperReference), loadImage(walnutReference), spritesLoaded])
  .then(([, jacket, restoration, paper, walnut, sprites]) => mountBook(jacket, restoration, { paper, walnut, sprites }))
  .catch(error => {
  console.error('The 3D book could not be initialized.', error);
  help.textContent = '当前设备无法启用 3D 视角';
});

function mountBook(jacketImage, restoration, assets) {
  const painted = document.createElement('canvas');
  painted.width = 1220;
  painted.height = 809;
  const sx = restoration.width / 1434;
  const sy = restoration.height / 1097;
  painted.getContext('2d').drawImage(restoration, 107 * sx, 122 * sy, 1220 * sx, 809 * sy,
    0, 0, painted.width, painted.height);
  assets.restoration = painted;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setClearColor('#352219');
  renderer.domElement.setAttribute('aria-hidden', 'true');
  stage.append(renderer.domElement);

  const scene = new T.Scene();
  const { world, supports, setFold } = buildBook(assets, renderer);
  const foldedArtwork = new T.WebGLRenderTarget(1280, Math.round(1280 * leafDepth / (2 * leafWidth)), { samples: 4 });
  const { display, setCover, coverSurfaces } = buildDisplay(assets.walnut, foldedArtwork.texture, jacketImage, assets.paper);
  scene.add(world, display);
  const fov = T.MathUtils.radToDeg(2 * Math.atan(VIEW_HEIGHT / (2 * VIEW_DISTANCE)));
  const camera = new T.PerspectiveCamera(fov, WIDTH / HEIGHT, .2, 60);
  camera.up.copy(bookUp);
  const front = new T.Vector3(0, 0, VIEW_DISTANCE);
  camera.position.copy(front);

  const controls = new OrbitControls(camera, renderer.domElement);
  const orbitFrame = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), bookUp);
  const toOrbit = orbitFrame.clone().invert();
  const offset = new T.Vector3();
  const nextTarget = new T.Vector3();
  const polar = Math.acos(bookUp.z);
  const orbit = new T.Spherical();
  controls.minPolarAngle = .18;
  controls.maxPolarAngle = Math.PI / 2;
  controls.minDistance = VIEW_DISTANCE * .63;
  controls.maxDistance = VIEW_DISTANCE * 1.45;
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = .13;
  controls.rotateSpeed = .5;
  controls.zoomSpeed = .52;
  controls.update();

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = chapters[page].frame;
  let journey = null;
  let redraw = true;
  let wantClosed = false;
  let closing = 0;
  let playing = false;
  let lastFrame = null;
  let foldedArtworkReady = false;
  let interactive = true;

  function prepareFoldedArtwork() {
    const atlas = new T.OrthographicCamera(-leafWidth, leafWidth, leafDepth / 2, -leafDepth / 2, .1, 25);
    const center = new T.Vector3(0, pageLevel, bookCenterZ).applyQuaternion(orbitFrame);
    atlas.up.set(0, 0, -1).applyQuaternion(orbitFrame);
    atlas.position.copy(center).addScaledVector(bookUp, 9);
    atlas.lookAt(center);
    const supportsVisible = supports.visible;
    display.visible = supports.visible = false;
    setFold(1, true);
    renderer.setRenderTarget(foldedArtwork);
    renderer.setClearColor('#e9ca94');
    renderer.render(scene, atlas);
    renderer.setRenderTarget(null);
    renderer.setClearColor('#352219');
    display.visible = true;
    supports.visible = supportsVisible;
    setFold(T.MathUtils.smoothstep(closing, 0, .59));
    foldedArtworkReady = true;
    redraw = true;
  }

  function compose(openness, azimuth) {
    const x = T.MathUtils.lerp(frame[0], WIDTH / 2, openness);
    const y = T.MathUtils.lerp(frame[1], HEIGHT / 2, openness);
    const rear = T.MathUtils.smoothstep(Math.abs(azimuth), Math.PI / 2, Math.PI);
    const hinge = T.MathUtils.smoothstep(closing, .62, 1);
    const clearance = reduceMotion.matches ? 0 : .18 * Math.sin(Math.PI * hinge);
    const crop = T.MathUtils.lerp(frame[2], 1.10 + rear * .2, openness) + clearance;
    const width = WIDTH * crop;
    const height = HEIGHT * crop;
    camera.setViewOffset(WIDTH, HEIGHT, x - width / 2, y - height / 2, width, height);
  }

  controls.addEventListener('change', () => { redraw = true; });
  controls.addEventListener('start', () => {
    if (journey) journey.restoreOrbit = false;
  });
  moveToChapter = (animated = true) => {
    const destination = chapters[page].frame;
    const targetOrbit = new T.Spherical(VIEW_DISTANCE, polar, 0);
    if (!animated || reduceMotion.matches) {
      journey = null;
      camera.position.setFromSpherical(targetOrbit).applyQuaternion(orbitFrame).add(controls.target);
      frame = destination;
      redraw = true;
      controls.update();
      return;
    }
    journey = {
      start: performance.now(),
      fromOrbit: new T.Spherical().setFromVector3(offset.subVectors(camera.position, controls.target).applyQuaternion(toOrbit)),
      targetOrbit,
      fromFrame: frame,
      destination,
      restoreOrbit: true,
    };
  };
  actOnBook = () => {
    if (!interactive || playing) return;
    if (!foldedArtworkReady) prepareFoldedArtwork();
    wantClosed = !wantClosed;
    playing = true;
    chapterLocked = true;
    reader.classList.remove('open', 'closed');
    journey = null;
  };
  for (const side of reader.querySelectorAll('.side-rail')) {
    side.addEventListener('click', () => {
      if (!wantClosed) actOnBook();
    });
  }
  const coverRay = new T.Raycaster();
  const pointer = new T.Vector2();
  let pressed = null;
  stage.addEventListener('pointerdown', event => {
    pressed = event.isPrimary && event.button === 0 ? [event.clientX, event.clientY] : null;
  });
  stage.addEventListener('pointercancel', () => { pressed = null; });
  stage.addEventListener('click', event => {
    const start = pressed;
    pressed = null;
    if (!interactive || playing || !wantClosed || !start ||
      Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 6) return;
    const bounds = stage.getBoundingClientRect();
    pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1,
      1 - (event.clientY - bounds.top) / bounds.height * 2);
    coverRay.setFromCamera(pointer, camera);
    if (coverRay.intersectObjects(coverSurfaces).length) actOnBook();
  });

  function showFoldPose() {
    const hinge = T.MathUtils.smoothstep(closing, .62, 1);
    setFold(T.MathUtils.smoothstep(closing, 0, .59));
    setCover(hinge, closing >= .59);
    // Follow the changing silhouette with the camera while the spine stays on the desk.
    if (!reduceMotion.matches) {
      const blend = (1 - Math.cos(Math.PI * hinge)) / 2;
      nextTarget.set(leafWidth / 2 * blend,
        (pageLevel + .22) * blend + 1.25 * Math.sin(Math.PI * hinge),
        bookCenterZ * blend).applyQuaternion(orbitFrame);
    } else {
      nextTarget.set(0, 0, 0);
    }
    camera.position.add(offset.subVectors(nextTarget, controls.target));
    controls.target.copy(nextTarget);
    chapterLocked = closing !== 0 || playing;
    redraw = true;
  }

  function resize() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    redraw = true;
  }

  function tick(now) {
    const destination = Number(wantClosed);
    if (playing) {
      const step = Math.min(48, Math.max(0, now - (lastFrame ?? now))) / 3500;
      closing += Math.sign(destination - closing) * Math.min(step, Math.abs(destination - closing));
      playing = closing !== destination;
      showFoldPose();
      if (!playing) reader.classList.add(wantClosed ? 'closed' : 'open');
    }
    lastFrame = now;
    controls.enableDamping = !reduceMotion.matches && !journey?.restoreOrbit;
    if (journey) {
      const t = Math.min(1, (now - journey.start) / 720);
      const eased = T.MathUtils.smoothstep(t, 0, 1);
      frame = journey.fromFrame.map((value, i) => T.MathUtils.lerp(value, journey.destination[i], eased));
      if (journey.restoreOrbit) {
        const { radius, phi, theta } = journey.fromOrbit;
        const end = journey.targetOrbit;
        orbit.set(T.MathUtils.lerp(radius, end.radius, eased), T.MathUtils.lerp(phi, end.phi, eased), T.MathUtils.lerp(theta, end.theta, eased));
        camera.position.setFromSpherical(orbit).applyQuaternion(orbitFrame).add(controls.target);
      }
      redraw = true;
      if (t === 1) journey = null;
    }
    controls.update();
    if (redraw) {
      const azimuth = controls.getAzimuthalAngle();
      const angle = Math.hypot(azimuth, controls.getPolarAngle() - polar);
      const dolly = Math.abs(camera.position.distanceTo(controls.target) - VIEW_DISTANCE) / VIEW_DISTANCE;
      const orbitOpenness = T.MathUtils.smoothstep(Math.max(angle, dolly * 1.25), .17, .61);
      supports.visible = orbitOpenness > .32 || closing > .075 || Math.max(angle, dolly) > .065;
      compose(orbitOpenness, azimuth);
      renderer.render(scene, camera);
      redraw = false;
    }
  }

  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    renderer.setAnimationLoop(null);
    stage.classList.remove('ready');
    interactive = false;
    reader.classList.remove('open', 'closed');
    help.textContent = '3D 视角正在恢复';
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    if (foldedArtworkReady) prepareFoldedArtwork();
    resize();
    tick(performance.now());
    stage.classList.add('ready');
    interactive = true;
    if (!playing) reader.classList.add(wantClosed ? 'closed' : 'open');
    help.textContent = helpText;
    renderer.setAnimationLoop(tick);
  });

  resize();
  setCover(0, false);
  moveToChapter(false);
  tick(performance.now());
  new ResizeObserver(resize).observe(stage);
  stage.classList.add('ready');
  reader.classList.add('open');
  renderer.setAnimationLoop(tick);
}
