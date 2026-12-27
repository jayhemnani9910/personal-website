import {
  AmbientLight,
  DirectionalLight,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { SOLVED, applyMove, faceletAt, parseMove, type Vec } from "../home-desk/cube";
import { PLASTIC, STICKER } from "./colors";

// The full app's cube (rubiks-cube, src/js/three-cube), cut down to a 3x3.
// It draws a facelet string rather than tracking pieces: a turn rotates one
// layer, then the stickers are repainted in their new places and the layer
// snaps back, so nothing can drift.

const FIELD_OF_VIEW = 40;
const PIECE = 0.96;
const CORNER = 0.11;
const MAX_TILT = Math.PI / 2;
// Top, front and right face in view, like holding the cube to read a scramble.
const VIEW = { x: 0.5, y: -0.6 };

// BoxGeometry's material order.
const SIDES: Vec[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const AXES = ["x", "y", "z"] as const;

export type Cube3D = {
  /** Paints a position at once. */
  show: (state: string) => void;
  /** Turns one layer over `ms`. A turn already under way lands at once. */
  turn: (move: string, ms: number) => Promise<void>;
  /** Turns the whole cube, in radians. */
  orbit: (tilt: number, spin: number) => void;
  dispose: () => void;
};

/** Throws when the browser has no WebGL. */
export function createCube3D(box: HTMLElement): Cube3D {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.domElement.style.display = "block";
  box.appendChild(renderer.domElement);

  const scene = new Scene();
  scene.add(new AmbientLight(0xffffff, 1.7));
  for (const [strength, x, y, z] of [[1.6, 2, 6, 8], [0.4, -4, 4, -4], [0.3, 0, -5, -8]]) {
    const light = new DirectionalLight(0xffffff, strength);
    light.position.set(x, y, z);
    scene.add(light);
  }

  // Far enough that no corner is cut off, whichever way the cube is turned.
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 100);
  camera.position.z = (3 * Math.sqrt(3)) / 2 / Math.sin(MathUtils.degToRad(FIELD_OF_VIEW / 2));

  const geometry = new RoundedBoxGeometry(PIECE, PIECE, PIECE, 3, CORNER);
  const plastic = new MeshStandardMaterial({ color: PLASTIC, roughness: 0.5 });
  const stickers = Object.fromEntries(
    Object.entries(STICKER).map(([face, color]) => [face, new MeshStandardMaterial({ color, roughness: 0.25 })]),
  );

  const cube = new Group();
  cube.rotation.set(VIEW.x, VIEW.y, 0);
  scene.add(cube);
  const pieces: { pos: Vec; mesh: Mesh; facelets: number[] }[] = [];
  for (const x of [-1, 0, 1]) {
    for (const y of [-1, 0, 1]) {
      for (const z of [-1, 0, 1]) {
        if (!x && !y && !z) continue;
        const pos: Vec = [x, y, z];
        const mesh = new Mesh(geometry);
        mesh.position.set(x, y, z);
        cube.add(mesh);
        pieces.push({ pos, mesh, facelets: SIDES.map((side) => faceletAt(pos, side)) });
      }
    }
  }

  let state = SOLVED;
  let frame = 0;
  let layer: Group | null = null;
  // Where the turn under way ends, and who waits for it.
  let landing = SOLVED;
  let landed: (() => void) | null = null;

  // Nothing runs while the cube stands still.
  const draw = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      renderer.render(scene, camera);
    });
  };

  const paint = (next: string) => {
    state = next;
    for (const { mesh, facelets } of pieces) {
      mesh.material = facelets.map((f) => (f < 0 ? plastic : stickers[state[f]]));
    }
    draw();
  };

  const land = () => {
    if (!layer) return;
    cube.add(...layer.children);
    cube.remove(layer);
    layer = null;
    paint(landing);
    landed?.();
    landed = null;
  };

  const turn = (move: string, ms: number) => {
    land();
    const next = applyMove(state, move);
    if (ms <= 0) {
      paint(next);
      return Promise.resolve();
    }
    const { axis, layer: at, angle } = parseMove(move);
    const turning = new Group();
    turning.add(...pieces.filter((p) => p.pos[axis] === at).map((p) => p.mesh));
    cube.add(turning);
    layer = turning;
    landing = next;
    return new Promise<void>((resolve) => {
      landed = resolve;
      const start = performance.now();
      const step = (now: number) => {
        if (layer !== turning) return;
        const t = Math.min(Math.max((now - start) / ms, 0), 1);
        turning.rotation[AXES[axis]] = MathUtils.degToRad(angle) * (1 - (1 - t) ** 3);
        if (t < 1) {
          draw();
          requestAnimationFrame(step);
        } else {
          land();
        }
      };
      requestAnimationFrame(step);
    });
  };

  const orbit = (tilt: number, spin: number) => {
    cube.rotation.x = MathUtils.clamp(cube.rotation.x + tilt, -MAX_TILT, MAX_TILT);
    cube.rotation.y += spin;
    draw();
  };

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = box;
    if (!width || !height) return;
    camera.aspect = width / height;
    // The field of view is vertical, so a box narrower than it is tall needs a
    // wider one to keep the corners in.
    const half = Math.tan(MathUtils.degToRad(FIELD_OF_VIEW / 2)) / Math.min(camera.aspect, 1);
    camera.fov = MathUtils.radToDeg(2 * Math.atan(half));
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    // Resizing clears the canvas; draw now so it does not blink.
    renderer.render(scene, camera);
  };
  const resized = new ResizeObserver(resize);
  resized.observe(box);

  // Phones take a background page's drawing memory; three.js sets itself up
  // again when it comes back, but the picture is gone.
  renderer.domElement.addEventListener("webglcontextrestored", draw);

  paint(SOLVED);
  resize();

  return {
    show: (next) => {
      land();
      paint(next);
    },
    turn,
    orbit,
    dispose: () => {
      land();
      cancelAnimationFrame(frame);
      resized.disconnect();
      geometry.dispose();
      plastic.dispose();
      Object.values(stickers).forEach((m) => m.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
