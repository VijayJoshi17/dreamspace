import type { RootState } from '@react-three/fiber';
import {
  CubeCamera,
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  type PerspectiveCamera,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  WebGLCubeRenderTarget,
  type WebGLRenderer,
} from 'three';

/** Width of a picture in pixels. */
const PICTURE = 3840;
const PANORAMA = 4096;
const PHOTO = 1920;

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The picture could not be made.'))),
      type,
      0.92,
    );
  });
}

/** Uses the canvas at another size for a moment. */
async function resized(
  { gl, invalidate }: RootState,
  width: number,
  height: number,
  render: (gl: WebGLRenderer) => void,
  type: string,
) {
  const size = gl.getSize(new Vector2());
  const ratio = gl.getPixelRatio();
  try {
    gl.setPixelRatio(1);
    gl.setSize(width, height, false);
    render(gl);
    return await toBlob(gl.domElement, type);
  } finally {
    gl.setPixelRatio(ratio);
    gl.setSize(size.x, size.y, false);
    invalidate();
  }
}

/** What the 3D view shows now, in high resolution. */
export function takePicture(state: RootState): Promise<Blob> {
  const { scene, camera, size } = state;
  const height = Math.round((PICTURE * size.height) / size.width);
  return resized(state, PICTURE, height, (gl) => gl.render(scene, camera), 'image/png');
}

/** The view in the shape of a photo, whatever the shape of the window is. */
export async function takePhoto(state: RootState, fov?: number): Promise<Blob> {
  const { scene } = state;
  const camera = state.camera as PerspectiveCamera;
  const before = { fov: camera.fov, aspect: camera.aspect };
  const aspect = 16 / 9;
  // Shows as much from left to right as before, unless that makes the home tiny.
  const narrower = Math.max(0.6, Math.min(1, before.aspect / aspect));
  const half = Math.atan(Math.tan((before.fov * Math.PI) / 360) * narrower);
  camera.fov = fov ?? (half * 360) / Math.PI;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  try {
    return await resized(
      state,
      PHOTO,
      Math.round(PHOTO / aspect),
      (gl) => gl.render(scene, camera),
      'image/jpeg',
    );
  } finally {
    Object.assign(camera, before);
    camera.updateProjectionMatrix();
    state.invalidate();
  }
}

/** Everything around the camera, in the form that 360° viewers read. */
export async function takePanorama(state: RootState): Promise<Blob> {
  const { scene, camera, gl } = state;
  const target = new WebGLCubeRenderTarget(PANORAMA / 2, {
    type: HalfFloatType,
    magFilter: LinearFilter,
    minFilter: LinearFilter,
  });
  const material = new ShaderMaterial({
    uniforms: { cube: { value: target.texture } },
    vertexShader: `
      varying vec2 at;
      void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform samplerCube cube;
      varying vec2 at;
      void main() {
        float turn = (at.x - 0.5) * 2.0 * PI;
        float height = (at.y - 0.5) * PI;
        vec3 d = vec3(sin(turn) * cos(height), sin(height), -cos(turn) * cos(height));
        gl_FragColor = vec4(textureCube(cube, d).rgb, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`.replace('uniform', '#include <common>\nuniform'),
    depthTest: false,
    depthWrite: false,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  try {
    const eye = new CubeCamera(0.03, 500, target);
    eye.position.copy(camera.position);
    eye.updateMatrixWorld();
    eye.update(gl, scene);
    const flat = new OrthographicCamera();
    const jpeg = await resized(
      state,
      PANORAMA,
      PANORAMA / 2,
      (renderer) => renderer.render(quad, flat),
      'image/jpeg',
    );
    return markPanorama(jpeg);
  } finally {
    quad.geometry.dispose();
    material.dispose();
    target.dispose();
  }
}

/** Adds the note that tells viewers this picture wraps all the way round. */
export async function markPanorama(jpeg: Blob): Promise<Blob> {
  const note = new TextEncoder().encode(
    'http://ns.adobe.com/xap/1.0/\0' +
      '<x:xmpmeta xmlns:x="adobe:ns:meta/">' +
      '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">' +
      '<rdf:Description xmlns:GPano="http://ns.google.com/photos/1.0/panorama/"' +
      ' GPano:ProjectionType="equirectangular"' +
      ` GPano:FullPanoWidthPixels="${PANORAMA}" GPano:FullPanoHeightPixels="${PANORAMA / 2}"` +
      ` GPano:CroppedAreaImageWidthPixels="${PANORAMA}"` +
      ` GPano:CroppedAreaImageHeightPixels="${PANORAMA / 2}"` +
      ' GPano:CroppedAreaLeftPixels="0" GPano:CroppedAreaTopPixels="0"/>' +
      '</rdf:RDF></x:xmpmeta>',
  );
  const length = note.length + 2;
  const header = new Uint8Array([0xff, 0xe1, length >> 8, length & 255]);
  // It goes right after the two bytes that start every JPEG.
  return new Blob([jpeg.slice(0, 2), header, note, jpeg.slice(2)], { type: 'image/jpeg' });
}

/** The home as a glTF file, which most 3D programs open. */
export async function exportModel({ scene }: RootState): Promise<Blob> {
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
  const home = scene.getObjectByName('home');
  if (!home) throw new Error('There is nothing to export yet.');
  const result = await new GLTFExporter().parseAsync(home, { binary: true, onlyVisible: true });
  return new Blob([result as ArrayBuffer], { type: 'model/gltf-binary' });
}
