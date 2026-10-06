// Renderer, lights, asphalt floor and the camera rig. PS1-ish on purpose: low internal
// resolution, no antialiasing, flat shading. The camera is first person, looking down at the
// ground, and glides to wherever the action is (both zones while laying cards, the target
// figurita while someone slaps).
import * as THREE from 'three';
import { CAMERA, FEEDBACK, RENDER } from '../config.js';

/** Asphalt: grain, gravel speckles and darker patches painted on a small canvas, tiled. */
function makeAsphalt() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

  const img = g.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const n = 74 + rnd() * 30;
    img.data[i * 4] = n;
    img.data[i * 4 + 1] = n + 1;
    img.data[i * 4 + 2] = n + 4;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);

  for (let i = 0; i < 9; i++) {
    g.fillStyle = 'rgba(18,18,22,0.12)';
    g.beginPath();
    g.arc(rnd() * size, rnd() * size, 10 + rnd() * 20, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 520; i++) {
    const v = rnd();
    g.fillStyle =
      v < 0.45 ? `rgba(28,28,30,${0.4 + rnd() * 0.4})` : v < 0.9 ? `rgba(168,168,170,${0.35 + rnd() * 0.4})` : 'rgba(150,128,96,0.6)';
    const s = 1 + Math.floor(rnd() * 2.2);
    g.fillRect(Math.floor(rnd() * size), Math.floor(rnd() * size), s, s);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter; // chunky texels
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  return tex;
}

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
  renderer.setPixelRatio(RENDER.pixelScale); // low internal resolution, upscaled with nearest-neighbour
  renderer.shadowMap.enabled = true; // contact shadows are what make the lift readable
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x26272b);

  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 0.7, 0.02, 10);

  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a4a50, 1.25));
  const sun = new THREE.DirectionalLight(0xfff1de, 2.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -0.45, right: 0.45, top: 0.45, bottom: -0.45, near: 0.1, far: 2 });
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.0005;
  scene.add(sun, sun.target);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 2.4),
    new THREE.MeshLambertMaterial({ map: makeAsphalt() }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // ------------------------------------------------------------ camera rig --
  const rig = { x: 0, z: 0, dist: CAMERA.wide, tx: 0, tz: 0, tdist: CAMERA.wide, trauma: 0, clock: 0 };
  const pitch = (CAMERA.pitch * Math.PI) / 180;

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  function update(dt) {
    const k = 1 - Math.exp(-CAMERA.follow * dt);
    rig.x += (rig.tx - rig.x) * k;
    rig.z += (rig.tz - rig.z) * k;
    rig.dist += (rig.tdist - rig.dist) * k;

    // the framing is tuned for a ~0.7 (portrait) aspect; narrower screens pull back to keep the width
    const d = rig.dist * Math.max(1, 0.7 / camera.aspect);
    camera.position.set(rig.x, Math.sin(pitch) * d, rig.z + Math.cos(pitch) * d);

    // decaying trauma shake, quadratic so small slaps barely move the view
    rig.trauma = Math.max(0, rig.trauma - dt * 2);
    rig.clock += dt * 60;
    const s = rig.trauma * rig.trauma * FEEDBACK.shakeMax;
    camera.position.x += s * Math.sin(rig.clock * 1.7);
    camera.position.y += s * Math.sin(rig.clock * 2.3);
    camera.lookAt(rig.x, 0.01, rig.z);
    camera.updateMatrixWorld();

    // keep the shadow map tight around the action; light comes from upper left, behind the player
    sun.position.set(rig.x - 0.3, 0.65, rig.z + 0.25);
    sun.target.position.set(rig.x, 0, rig.z);
    sun.target.updateMatrixWorld();
  }

  // ------------------------------------------------------ pointer <-> floor --
  const raycaster = new THREE.Raycaster();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ndc = new THREE.Vector2();
  const hit = new THREE.Vector3();

  function floorFromNdc(nx, ny) {
    ndc.set(nx, ny);
    raycaster.setFromCamera(ndc, camera);
    return raycaster.ray.intersectPlane(floorPlane, hit) ? { x: hit.x, z: hit.z } : null;
  }

  /** Screen position -> point on the floor (x, z), or null if the ray misses. */
  function floorPoint(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return floorFromNdc(((clientX - r.left) / r.width) * 2 - 1, -(((clientY - r.top) / r.height) * 2 - 1));
  }

  /** World point -> screen position (used by automated tests to aim the mouse). */
  function toClient(x, y, z) {
    camera.updateMatrixWorld();
    const v = new THREE.Vector3(x, y, z).project(camera);
    const r = canvas.getBoundingClientRect();
    return { x: r.left + (v.x * 0.5 + 0.5) * r.width, y: r.top + (-v.y * 0.5 + 0.5) * r.height };
  }

  return {
    renderer,
    scene,
    camera,
    setFocus(x, z, dist) {
      rig.tx = x;
      rig.tz = z;
      rig.tdist = dist;
    },
    shake(amount) {
      rig.trauma = Math.min(1, rig.trauma + amount);
    },
    update,
    render: () => renderer.render(scene, camera),
    floorPoint,
    floorFromNdc,
    toClient,
  };
}
