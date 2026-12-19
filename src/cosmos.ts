import * as THREE from "three";

const VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform vec2 uPointer;
uniform vec2 uResolution;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv;
  vec2 p = (uv - 0.5) * vec2(uResolution.x / uResolution.y, 1.0);
  p += uPointer * 0.08;
  float t = uTime * 0.015;
  float n = fbm(p * 1.6 + vec2(t, -t * 0.6));
  float n2 = fbm(p * 3.1 - vec2(t * 0.4, t));
  vec3 voidCol = vec3(0.027, 0.024, 0.071);
  vec3 violet = vec3(0.42, 0.18, 0.55);
  vec3 ion = vec3(0.18, 0.42, 0.62);
  vec3 rose = vec3(0.55, 0.28, 0.42);
  vec3 col = voidCol;
  col += violet * smoothstep(0.35, 0.85, n) * 0.55;
  col += ion * smoothstep(0.4, 0.9, n2) * 0.38;
  col += rose * pow(n * n2, 1.4) * 0.45;
  float band = exp(-pow((p.y + 0.08 + p.x * 0.18) * 2.4, 2.0));
  col += vec3(0.55, 0.48, 0.72) * band * (0.18 + n * 0.22);
  float vignette = smoothstep(1.15, 0.25, length(p));
  col *= 0.72 + vignette * 0.38;
  gl_FragColor = vec4(col, 1.0);
}
`;

type Cosmos = {
  resize: () => void;
  dispose: () => void;
};

export function startCosmos(canvas: HTMLCanvasElement): Cosmos {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x070612, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    uTime: { value: 0 },
    uPointer: { value: new THREE.Vector2(0, 0) },
    uResolution: { value: new THREE.Vector2(1, 1) },
  };
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthWrite: false,
    }),
  );
  scene.add(quad);

  const starCount = 2200;
  const positions = new Float32Array(starCount * 3);
  const sizes = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    positions[i * 3] = Math.random() * 2 - 1;
    positions[i * 3 + 1] = Math.random() * 2 - 1;
    positions[i * 3 + 2] = 0;
    sizes[i] = Math.random() ** 6 * 2.8 + 0.4;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  const stars = new THREE.Points(
    starGeo,
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: uniforms.uTime,
        uPointer: uniforms.uPointer,
        uPixelRatio: { value: 1 },
      },
      vertexShader: `
        attribute float aSize;
        uniform float uTime;
        uniform vec2 uPointer;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          p.xy += uPointer * (0.02 + aSize * 0.012);
          p.x += sin(uTime * 0.03 + position.y * 4.0) * 0.004;
          vAlpha = 0.35 + aSize * 0.22;
          gl_Position = vec4(p.xy, 0.0, 1.0);
          gl_PointSize = aSize * uPixelRatio;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          if (d > 0.5) discard;
          float glow = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(0.93, 0.91, 0.98, glow * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  scene.add(stars);

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointer = (event: PointerEvent) => {
    pointer.tx = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = -((event.clientY / window.innerHeight) * 2 - 1);
  };
  window.addEventListener("pointermove", onPointer);

  const resize = () => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, true);
    uniforms.uResolution.value.set(width, height);
    (stars.material as THREE.ShaderMaterial).uniforms.uPixelRatio.value = dpr;
  };
  resize();

  let frame = 0;
  let raf = 0;
  const tick = (now: number) => {
    pointer.x += (pointer.tx - pointer.x) * 0.04;
    pointer.y += (pointer.ty - pointer.y) * 0.04;
    uniforms.uPointer.value.set(pointer.x, pointer.y);
    uniforms.uTime.value = reduce ? 0 : now * 0.001;
    renderer.render(scene, camera);
    if (!reduce) raf = requestAnimationFrame(tick);
    frame += 1;
  };
  raf = requestAnimationFrame(tick);
  if (reduce) renderer.render(scene, camera);

  return {
    resize,
    dispose: () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointer);
      renderer.dispose();
    },
  };
}
