import "./styles.css";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { STLExporter } from "three/addons/exporters/STLExporter.js";

const canvas = document.querySelector("#scene");
const generateButton = document.querySelector("#generate");
const exportButton = document.querySelector("#export");
const complexityInput = document.querySelector("#complexity");
const thicknessInput = document.querySelector("#thickness");
const meltInput = document.querySelector("#melt");
const seedOutput = document.querySelector("#seed");
const polygonsOutput = document.querySelector("#polygons");
const sizeOutput = document.querySelector("#size");
const familyOutput = document.querySelector("#family");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x10110f);

const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 1000);
camera.position.set(0, -105, 74);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;

const pmremGenerator = new THREE.PMREMGenerator(renderer);
scene.environment = pmremGenerator.fromCubemap(createStudioEnvironment()).texture;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.minDistance = 55;
controls.maxDistance = 210;
controls.target.set(0, 0, 0);

const pendantGroup = new THREE.Group();
scene.add(pendantGroup);

const silverMaterial = new THREE.MeshPhysicalMaterial({
  color: 0xd8dad9,
  metalness: 1,
  roughness: 0.16,
  clearcoat: 0.38,
  clearcoatRoughness: 0.12,
  reflectivity: 1,
  envMapIntensity: 2.35,
  side: THREE.DoubleSide,
});

const keyLight = new THREE.DirectionalLight(0xffffff, 5.2);
keyLight.position.set(42, -54, 90);
scene.add(keyLight);

const sideLight = new THREE.DirectionalLight(0x9ecbff, 2.1);
sideLight.position.set(-70, 40, 62);
scene.add(sideLight);

const rimLight = new THREE.DirectionalLight(0xffffff, 3.4);
rimLight.position.set(0, 78, 30);
scene.add(rimLight);
scene.add(new THREE.HemisphereLight(0xf4efe5, 0x0b0c0b, 1.2));

let currentMesh = null;
let currentSeed = 1;

const familyNames = ["Molten drop", "Slime mass", "Twin pour", "Liquid nugget", "Silver splash"];

function createStudioEnvironment() {
  const size = 256;
  const palettes = [
    ["#202326", "#dfe4e7", "#676f75", "#b8c3c9"],
    ["#e4e2dc", "#2a2d30", "#7a848b", "#ccd5dc"],
    ["#262a2e", "#eef0ed", "#8d969c", "#bac7d0"],
    ["#303438", "#f1f1ee", "#5f6870", "#aeb7bd"],
    ["#d8d6cf", "#34383c", "#b9c9d8", "#626b72"],
    ["#25282c", "#d7dee5", "#646c74", "#f0f0ec"],
  ];

  const faces = palettes.map((colors, face) => {
    const envCanvas = document.createElement("canvas");
    envCanvas.width = size;
    envCanvas.height = size;
    const context = envCanvas.getContext("2d");
    const gradient = context.createLinearGradient(0, 0, size, size);
    gradient.addColorStop(0, colors[0]);
    gradient.addColorStop(0.34, colors[1]);
    gradient.addColorStop(0.7, colors[2]);
    gradient.addColorStop(1, colors[3]);
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);

    context.fillStyle = face % 2 === 0 ? "rgba(255,255,255,0.24)" : "rgba(20,24,27,0.18)";
    context.fillRect(size * 0.08, 0, size * 0.34, size);
    context.fillStyle = face % 2 === 0 ? "rgba(84,96,108,0.18)" : "rgba(255,255,255,0.18)";
    context.fillRect(size * 0.64, 0, size * 0.22, size);
    return envCanvas;
  });

  const cubeTexture = new THREE.CubeTexture(faces);
  cubeTexture.colorSpace = THREE.SRGBColorSpace;
  cubeTexture.needsUpdate = true;
  return cubeTexture;
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothNoise(angle, layers, randoms) {
  let value = 0;
  let weight = 0;
  for (let i = 0; i < layers.length; i += 1) {
    const layer = layers[i];
    const phase = randoms[i] * Math.PI * 2;
    const amp = layer.amp;
    value += Math.sin(angle * layer.freq + phase) * amp;
    value += Math.cos(angle * (layer.freq + 1) - phase * 0.63) * amp * 0.42;
    weight += amp * 1.42;
  }
  return value / weight;
}

function angularDistance(a, b) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

function createPendantGeometry(settings) {
  const rng = seededRandom(settings.seed);
  const longitudeSegments = 260 + Math.round(settings.complexity * 190);
  const latitudeSegments = 128 + Math.round(settings.complexity * 86);
  const bodyRadius = 18 + rng() * 10;
  const depthRadius = 20 + rng() * 15;
  const height = 54 + rng() * 38 + settings.thickness * 18;
  const melt = settings.melt;
  const family = Math.floor(rng() * familyNames.length);
  const lobeCount = 4 + Math.floor(rng() * 5);
  const stretchX = 0.7 + rng() * 0.5;
  const stretchZ = 0.95 + rng() * 0.75;
  const skewX = (rng() - 0.5) * 0.22;
  const skewZ = (rng() - 0.5) * 0.2;
  const lowerBulb = 0.44 + rng() * 0.58;
  const neckPinch = 0.28 + rng() * 0.42;
  const layers = [
    { freq: lobeCount, amp: 0.9 },
    { freq: lobeCount + 2 + Math.floor(rng() * 3), amp: 0.54 },
    { freq: 12 + Math.floor(rng() * 8), amp: 0.28 },
    { freq: 31 + Math.floor(rng() * 16), amp: 0.12 },
  ];
  const noiseSeeds = Array.from({ length: layers.length }, () => rng());
  const protrusions = Array.from({ length: 9 + Math.floor(rng() * 9) }, () => ({
    theta: rng() * Math.PI * 2,
    phi: Math.PI * (0.18 + rng() * 0.72),
    width: 0.018 + rng() * 0.055,
    strength: 0.1 + rng() * 0.42,
  }));
  const dripDirections = Array.from({ length: 2 + Math.floor(rng() * 4) }, () => ({
    theta: rng() * Math.PI * 2,
    width: 0.02 + rng() * 0.05,
    length: 0.24 + rng() * 0.5,
  }));

  function sphereDistance(thetaA, phiA, thetaB, phiB) {
    const cosDistance =
      Math.sin(phiA) * Math.sin(phiB) * Math.cos(thetaA - thetaB) +
      Math.cos(phiA) * Math.cos(phiB);
    return Math.acos(THREE.MathUtils.clamp(cosDistance, -1, 1));
  }

  function surfacePoint(theta, phi) {
    const vertical = Math.cos(phi);
    const radial = Math.sin(phi);
    const poleDamp = Math.pow(Math.max(0, radial), 0.55);
    const top = Math.max(0, vertical);
    const bottom = Math.max(0, -vertical);
    const edge = smoothNoise(theta + phi * 0.8, layers, noiseSeeds);
    const meltedNoise = 1 + edge * melt * 0.13;
    const profile =
      radial *
      (0.72 +
        lowerBulb * Math.pow(bottom, 1.8) -
        neckPinch * Math.pow(top, 1.7) +
        (family === 1 ? Math.pow(bottom, 4) * 0.3 : 0) +
        (family === 3 ? Math.pow(bottom, 8) * 0.45 : 0));
    const bump = protrusions.reduce((total, protrusion) => {
      const distance = sphereDistance(theta, phi, protrusion.theta, protrusion.phi);
      return total + Math.exp(-(distance * distance) / protrusion.width) * protrusion.strength;
    }, 0);
    const drip = dripDirections.reduce((total, direction) => {
      const horizontalDistance = angularDistance(theta, direction.theta);
      const lowerBias = Math.max(0, (phi - Math.PI * 0.54) / (Math.PI * 0.46));
      return total + Math.exp(-(horizontalDistance * horizontalDistance) / direction.width) * lowerBias * direction.length;
    }, 0);
    const organicScale = Math.max(radial * 0.015, profile * meltedNoise + (bump + drip) * poleDamp);
    const x = Math.cos(theta) * organicScale * bodyRadius * stretchX + vertical * height * skewX;
    const z = Math.sin(theta) * organicScale * depthRadius * stretchZ + vertical * height * skewZ;
    const y =
      vertical * height * 0.5 -
      Math.pow(bottom, 2.4) * height * (0.12 + lowerBulb * 0.08) +
      bump * height * 0.08 -
      drip * height * 0.16;

    return { x, y, z };
  }

  const positions = [];
  const uvs = [];
  for (let lat = 0; lat <= latitudeSegments; lat += 1) {
    const phi = (lat / latitudeSegments) * Math.PI;
    for (let lon = 0; lon <= longitudeSegments; lon += 1) {
      const theta = (lon / longitudeSegments) * Math.PI * 2;
      const point = surfacePoint(theta, phi);
      positions.push(point.x, point.y, point.z);
      uvs.push(lon / longitudeSegments, lat / latitudeSegments);
    }
  }

  const indices = [];
  const row = longitudeSegments + 1;
  for (let lat = 0; lat < latitudeSegments; lat += 1) {
    for (let lon = 0; lon < longitudeSegments; lon += 1) {
      const a = lat * row + lon;
      const b = a + 1;
      const c = (lat + 1) * row + lon;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const coreGeometry = new THREE.BufferGeometry();
  coreGeometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  coreGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  coreGeometry.setIndex(indices);
  coreGeometry.computeVertexNormals();
  coreGeometry.computeBoundingBox();

  const exportGroup = new THREE.Group();
  const displayGroup = new THREE.Group();
  const coreMesh = new THREE.Mesh(coreGeometry, silverMaterial);
  const displayMesh = new THREE.Mesh(coreGeometry.clone(), silverMaterial);
  displayMesh.castShadow = true;
  displayMesh.receiveShadow = true;
  exportGroup.add(coreMesh);
  displayGroup.add(displayMesh);

  const beadCount = 2 + Math.floor(rng() * 4 + settings.complexity * 3);
  for (let i = 0; i < beadCount; i += 1) {
    const theta = rng() * Math.PI * 2;
    const phi = Math.PI * (0.22 + rng() * 0.68);
    const anchor = surfacePoint(theta, phi);
    const beadSize = 2.8 + rng() * 6.2;
    const beadGeometry = new THREE.SphereGeometry(beadSize, 48, 32);
    beadGeometry.scale(0.68 + rng() * 0.5, 0.68 + rng() * 0.54, 0.68 + rng() * 0.5);
    beadGeometry.translate(anchor.x * 0.96, anchor.y * 0.96, anchor.z * 0.96);

    const displayBead = new THREE.Mesh(beadGeometry.clone(), silverMaterial);
    const exportBead = new THREE.Mesh(beadGeometry, silverMaterial);
    displayGroup.add(displayBead);
    exportGroup.add(exportBead);
  }

  const satelliteCount = 1 + Math.floor(rng() * 2);
  for (let i = 0; i < satelliteCount; i += 1) {
    const theta = rng() * Math.PI * 2;
    const phi = Math.PI * (0.58 + rng() * 0.33);
    const edge = surfacePoint(theta, phi);
    const satelliteGeometry = new THREE.SphereGeometry(5.4 + rng() * 7.4, 64, 40);
    satelliteGeometry.scale(0.72 + rng() * 0.54, 1 + rng() * 0.86, 0.72 + rng() * 0.54);
    satelliteGeometry.translate(edge.x * 0.98, edge.y * 0.98, edge.z * 0.98);

    const displaySatellite = new THREE.Mesh(satelliteGeometry.clone(), silverMaterial);
    const exportSatellite = new THREE.Mesh(satelliteGeometry, silverMaterial);
    displayGroup.add(displaySatellite);
    exportGroup.add(exportSatellite);
  }

  return {
    displayGroup,
    exportGroup,
    familyName: familyNames[family],
    width: bodyRadius * 2.7 * stretchX,
    height: height * 1.25,
    depth: depthRadius * 2.7 * stretchZ,
  };
}

function formatNumber(value) {
  return new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 }).format(value);
}

function updateStats(meshData) {
  const triangleCount = meshData.exportGroup.children.reduce((total, child) => {
    const geometry = child.geometry;
    return total + (geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3);
  }, 0);

  seedOutput.textContent = String(currentSeed);
  polygonsOutput.textContent = new Intl.NumberFormat("it-IT").format(Math.round(triangleCount));
  sizeOutput.textContent = `${formatNumber(meshData.width)} × ${formatNumber(meshData.height)} × ${formatNumber(meshData.depth)} mm`;
  familyOutput.textContent = meshData.familyName;
}

function generatePendant(seed = Math.floor(Math.random() * 99999999)) {
  currentSeed = seed;
  const settings = {
    seed,
    complexity: Number(complexityInput.value) / 100,
    thickness: Number(thicknessInput.value) / 100,
    melt: Number(meltInput.value) / 100,
  };

  if (currentMesh) {
    pendantGroup.remove(currentMesh.displayGroup);
    currentMesh.displayGroup.traverse((node) => {
      if (node.geometry) node.geometry.dispose();
    });
  }

  currentMesh = createPendantGeometry(settings);
  currentMesh.displayGroup.rotation.x = 0;
  currentMesh.displayGroup.rotation.y = 0;
  currentMesh.displayGroup.rotation.z = 0;
  pendantGroup.add(currentMesh.displayGroup);
  framePendant(currentMesh.displayGroup);
  updateStats(currentMesh);
}

function framePendant(object) {
  const box = new THREE.Box3().setFromObject(object);
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const fov = THREE.MathUtils.degToRad(camera.fov);
  const distance = (sphere.radius / Math.sin(fov / 2)) * 1.2;
  const direction = new THREE.Vector3(0, -0.24, 1).normalize();

  controls.target.copy(sphere.center);
  camera.position.copy(sphere.center).addScaledVector(direction, distance);
  camera.near = Math.max(0.1, distance / 100);
  camera.far = distance * 5;
  camera.updateProjectionMatrix();
}

function exportStl() {
  if (!currentMesh) return;
  currentMesh.exportGroup.updateMatrixWorld(true);
  const exporter = new STLExporter();
  const stl = exporter.parse(currentMesh.exportGroup, { binary: true });
  const blob = new Blob([stl], { type: "model/stl" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `melted-silver-pendant-${currentSeed}.stl`;
  link.click();
  URL.revokeObjectURL(url);
}

function resize() {
  const { clientWidth, clientHeight } = canvas.parentElement;
  renderer.setSize(clientWidth, clientHeight, false);
  camera.aspect = clientWidth / clientHeight;
  camera.updateProjectionMatrix();
}

function animate() {
  requestAnimationFrame(animate);
  if (currentMesh) {
    currentMesh.displayGroup.rotation.y = Math.sin(performance.now() * 0.00045) * 0.08;
  }
  controls.update();
  renderer.render(scene, camera);
}

generateButton.addEventListener("click", () => generatePendant());
exportButton.addEventListener("click", exportStl);
[complexityInput, thicknessInput, meltInput].forEach((input) => {
  input.addEventListener("input", () => generatePendant(currentSeed));
});

window.addEventListener("resize", resize);
resize();
generatePendant();
animate();
