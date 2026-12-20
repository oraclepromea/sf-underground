// Three.js access for the game source.
// index.html loads vendor/three-bundle.js with a classic <script> tag first.
// That bundle sets window.SFU_THREE (Three.js core + post-processing passes).
// This module re-exports it, so the game works from file:// with no ES module imports of Three.js.
const T = globalThis.SFU_THREE;
export const {
  ACESFilmicToneMapping, AdditiveBlending, AmbientLight, BackSide, BoxGeometry, BufferAttribute, BufferGeometry,
  CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide,
  EquirectangularReflectionMapping, Euler, ExtrudeGeometry, Float32BufferAttribute, FogExp2, FrontSide, GridHelper, Group,
  HemisphereLight, IcosahedronGeometry, InstancedMesh, LatheGeometry, LinearFilter, LineBasicMaterial, LineSegments,
  Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, OctahedronGeometry, PCFSoftShadowMap, PMREMGenerator,
  PerspectiveCamera, PlaneGeometry, PointLight, Points, PointsMaterial, Quaternion, RepeatWrapping, RingGeometry,
  SRGBColorSpace, Scene, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, SpotLight, Texture, TorusGeometry,
  TextureLoader, TubeGeometry, Vector2, Vector3, WebGLRenderer,
  EffectComposer, RenderPass, UnrealBloomPass, OutputPass, ShaderPass, SMAAPass, GTAOPass,
} = T;
