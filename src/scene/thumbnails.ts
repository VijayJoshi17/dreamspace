import {
  Box3,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  NeutralToneMapping,
  OrthographicCamera,
  PMREMGenerator,
  Scene,
  Sphere,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ItemType } from '../catalog/furniture';
import { itemGeometries } from './itemGeometry';
import { materialFor } from './materials';

const WIDTH = 176;
const HEIGHT = 160;

function createStudio() {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(WIDTH, HEIGHT);
  renderer.toneMapping = NeutralToneMapping;
  const scene = new Scene();
  const generator = new PMREMGenerator(renderer);
  scene.environment = generator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  generator.dispose();
  const sun = new DirectionalLight('#fff3e0', 2);
  sun.position.set(-2, 4, 3);
  scene.add(sun, new HemisphereLight('#ffffff', '#c0b8ac', 0.6));
  return { renderer, scene, camera: new OrthographicCamera() };
}

let studio: ReturnType<typeof createStudio> | null = null;

/** Renders a picture of an item in its default finishes. */
export function renderThumbnail(type: ItemType): string {
  studio ??= createStudio();
  const { renderer, scene, camera } = studio;
  const group = new Group();
  for (const { slot, geometry } of itemGeometries(type, ...type.size)) {
    group.add(new Mesh(geometry, materialFor(type.slots[slot]!.finish)));
  }
  scene.add(group);

  const { center, radius } = new Box3().setFromObject(group).getBoundingSphere(new Sphere());
  camera.position.set(center.x + radius * 2, center.y + radius * 1.7, center.z + radius * 3);
  camera.near = 0.01;
  camera.far = radius * 10;
  camera.lookAt(center);
  const reach = radius * 0.95;
  camera.top = reach;
  camera.bottom = -reach;
  camera.right = (reach * WIDTH) / HEIGHT;
  camera.left = -camera.right;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const image = renderer.domElement.toDataURL();

  scene.remove(group);
  group.children.forEach((child) => (child as Mesh).geometry.dispose());
  return image;
}
