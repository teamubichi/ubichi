/**
 * Native WebGPU BGPU v2 command-stream executor for BeamNG.drive (Torque3D GFXWebGPUDevice).
 *
 * Replaces gexbox's D3D11/DXGI graphics stack (XboxGraphics / graphics.js) when
 * a webport enables `xbox.gfx = "webgpu"`. Reads raw binary BGPU packets written
 * to guest tmpfs (/tmp/bgpu-<slot>.bin) via `fs.readFile` (zero JSON, zero base64),
 * renders to a persistent offscreen backbuffer copied to the swapchain only on
 * `OP.PRESENT` (so mid-frame flushes never split a frame), uses a linear per-frame
 * staging and dynamic uniform ring, honors per-bind vertex strides, merges
 * sequential clears, handles 2-byte aligned 16-bit index uploads without
 * copyBufferToBuffer misalignment, and provides BC1/BC3/BC4/BC5 software RGBA8
 * transcoding for mobile GPUs lacking `texture-compression-bc`.
 */

const BGPU_MAGIC = 0x55504742;
const BGPU_VERSION = 2;
const BGPU_HEADER_BYTES = 32;

const OP = {
	NOP: 0x00,
	INIT_SWAPCHAIN: 0x01,
	RESIZE_SWAPCHAIN: 0x02,
	BEGIN_FRAME: 0x03,
	CLEAR: 0x04,
	PRESENT: 0x05,
	SET_VIEWPORT: 0x06,
	SET_SCISSOR: 0x07,

	CREATE_BUFFER: 0x10,
	DESTROY_BUFFER: 0x11,
	UPLOAD_BUFFER: 0x12,
	UPDATE_UNIFORM_RING: 0x13,
	COPY_BUFFER: 0x14,

	CREATE_TEXTURE: 0x20,
	DESTROY_TEXTURE: 0x21,
	UPLOAD_TEXTURE: 0x22,
	GENERATE_MIPS: 0x23,
	COPY_TEXTURE: 0x24,
	RESOLVE_TEXTURE: 0x25,
	SET_TEXTURE_ROLE: 0x26,

	CREATE_TARGET: 0x30,
	SET_TARGET: 0x31,
	DESTROY_TARGET: 0x32,

	CREATE_SHADER: 0x40,
	DESTROY_SHADER: 0x41,
	CREATE_STATE_BLOCK: 0x42,
	DESTROY_STATE_BLOCK: 0x43,
	CREATE_VERTEX_DECL: 0x44,
	DESTROY_VERTEX_DECL: 0x45,

	BIND_SHADER: 0x50,
	BIND_STATE_BLOCK: 0x51,
	BIND_VERTEX_BUFFER: 0x52,
	BIND_INDEX_BUFFER: 0x53,
	BIND_TEXTURE: 0x54,
	BIND_VERTEX_DECL: 0x55,
	SET_TERRAIN_LAYERS: 0x56,

	DRAW: 0x60,
	DRAW_INDEXED: 0x61,
	DISPATCH: 0x62,

	OCCLUSION_BEGIN: 0x70,
	OCCLUSION_END: 0x71,
	FENCE_SIGNAL: 0x72,
};

const CLEAR_TARGET = 1;
const CLEAR_ZBUFFER = 2;
const CLEAR_STENCIL = 4;

const BUF_VERTEX = 1;
const BUF_INDEX = 2;
const BUF_UNIFORM = 4;
const BUF_STORAGE = 8;

/* DISPATCH kernels the native device can name; vehicleCS is the only compute BeamNG runs that Stage B needs */
const KERNEL_VEHICLE_DEFORM = 1;

/* Sentinel OP.BIND_SHADER IDs for classified Torque3D shaders (matches wire_protocol.h) */
const SHADER_DEFAULT = 0;
const SHADER_SKY = 0xfffffff1;
const SHADER_DEFERRED_LIGHT = 0xfffffff2;
const SHADER_POSTFX = 0xfffffff3;
const SHADER_TERRAIN_BLEND = 0xfffffff4;

/* Semantic PBR texture roles (matches wire_protocol.h) */
const TEX_ROLE = {
	UNKNOWN: 0,
	ALBEDO: 1,
	AO: 2,
	ROUGHNESS: 3,
	METALLIC: 4,
	CLEARCOAT: 5,
	NORMAL: 6,
	PALETTE: 7,
	OPACITY: 8,
	SPECULAR: 9,
	EMISSIVE: 10,
};

/*
 * WGSL port of shaders/common/vehicle/vehicleCS.hlsl and updateVehicleVertex in vehicle.h: each flexbody
 * vertex is rebuilt from the frame its locator names (a reference node and the nodes along x, y and z),
 * and position, normal and tangent are written into the stride-64 vertex at floats 0, 4 and 7. The
 * locator struct is 64 bytes, the same layout as VehicleVertexLocator. HLSL turns the float node indices
 * into uint, so a negative index reads node 0, and a read past the end of a structured buffer is zero
 */
const VEHICLE_DEFORM_WGSL = `
struct Locator {
	coords: vec3<f32>,
	refNode: f32,
	normal: vec3<f32>,
	nx: f32,
	tangent: vec3<f32>,
	ny: f32,
	nz: f32,
	noDeformation: f32,
	pad0: f32,
	pad1: f32,
}

override NODE_STRIDE: u32 = 3u;

@group(0) @binding(0) var<storage, read> locators: array<Locator>;
@group(0) @binding(1) var<storage, read> nodes: array<f32>;
@group(0) @binding(2) var<storage, read_write> verts: array<f32>;

fn nodePos(index: f32) -> vec3<f32> {
	let k = u32(max(index, 0.0)) * NODE_STRIDE;
	if (k + 2u >= arrayLength(&nodes)) {
		return vec3<f32>(0.0);
	}
	return vec3<f32>(nodes[k], nodes[k + 1u], nodes[k + 2u]);
}

fn safeNormalize(v: vec3<f32>, fallback: vec3<f32>) -> vec3<f32> {
	let len = length(v);
	if (len > 1e-6) {
		return v / len;
	}
	return fallback;
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
	let v = gid.x;
	if (v >= arrayLength(&locators) || v * 16u + 9u >= arrayLength(&verts)) {
		return;
	}
	let loc = locators[v];
	let refPos = nodePos(loc.refNode);
	let nx = nodePos(loc.nx) - refPos;
	let ny = nodePos(loc.ny) - refPos;
	let nzNormal = safeNormalize(cross(nx, ny), vec3<f32>(0.0, 0.0, 1.0));
	var nz = nzNormal;
	if (loc.nz != -1.0) {
		nz = nodePos(loc.nz) - refPos;
	}
	let normal = safeNormalize(nx * loc.normal.x + ny * loc.normal.y + nzNormal * loc.normal.z, vec3<f32>(0.0, 0.0, 1.0));
	let tangent = safeNormalize(nx * loc.tangent.x + ny * loc.tangent.y + nzNormal * loc.tangent.z, vec3<f32>(1.0, 0.0, 0.0));
	let pos = nx * loc.coords.x + ny * loc.coords.y + nz * loc.coords.z + refPos;
	let o = v * 16u;
	verts[o] = pos.x;
	verts[o + 1u] = pos.y;
	verts[o + 2u] = pos.z;
	verts[o + 4u] = normal.x;
	verts[o + 5u] = normal.y;
	verts[o + 6u] = normal.z;
	verts[o + 7u] = tangent.x;
	verts[o + 8u] = tangent.y;
	verts[o + 9u] = tangent.z;
}
`;

const FORMAT_MAP = {
	1: "rgba8unorm",
	2: "rgba8unorm-srgb",
	3: "bgra8unorm",
	4: "bgra8unorm-srgb",
	5: "rgba16float",
	6: "rgba32float",
	7: "r8unorm",
	8: "rg8unorm",
	9: "r16float",
	10: "rg16float",
	11: "r32float",
	12: "rg32float",
	13: "depth24plus-stencil8",
	14: "depth32float",
	15: "depth16unorm",
	16: "bc1-rgba-unorm",
	17: "bc1-rgba-unorm-srgb",
	18: "bc3-rgba-unorm",
	19: "bc3-rgba-unorm-srgb",
	20: "bc4-r-unorm",
	21: "bc5-rg-unorm",
	22: "bc6h-rgb-ufloat",
	23: "bc7-rgba-unorm",
	24: "bc7-rgba-unorm-srgb",
	25: "rgb10a2unorm",
	26: "bc2-rgba-unorm",
	27: "bc2-rgba-unorm-srgb",
};

const TOPO_MAP = {
	0: "point-list",
	1: "line-list",
	2: "line-strip",
	3: "triangle-list",
	4: "triangle-strip",
};

const DECL_FMT_MAP = [
	{ format: "float32", bytes: 4 },
	{ format: "float32x2", bytes: 8 },
	{ format: "float32x3", bytes: 12 },
	{ format: "float32x4", bytes: 16 },
	{ format: "unorm8x4", bytes: 4 },
];

/*
 * Build decl-matched WGSL shader supporting POSITION, NORMAL, TEXCOORD0, COLOR, TEXCOORD1, TANGENT, and TANGENTW.
 * Mask bits:
 *    1 (0x001): hasNormal (cleared on 2D/PostFX so blits stay unlit passthrough)
 *    2 (0x002): hasUv
 *    4 (0x004): hasColor
 *    8 (0x008): forceSky
 *   16 (0x010): hasUv1
 *   32 (0x020): paletteUseUv1 (only set when hasUv1 is also set)
 *   64 (0x040): isTranslucent (stateBlock blend enabled)
 *  128 (0x080): isAlbedoSrgb (albedo texture is hardware-linearized sRGB)
 *  256 (0x100): targetNeedsGamma (render target is non-sRGB and needs linear-to-sRGB encode)
 *  512 (0x200): hasTangent (tangent-space normal mapping active)
 * 1024 (0x400): hasTangentW (separate float32 handedness attribute at location 6)
 * 2048 (0x800): normalIsDxtnm (BC3 DXT5nm .ag channel swizzle)
 * 4096 (0x1000): isEmissiveSrgb (emissive texture is hardware-linearized sRGB)
 * 8192 (0x2000): forcePostFx (fullscreen clip-space combine / passthrough quad)
 * 16384 (0x4000): hasShadowMap (4-cascade PSSM sun shadow depth texture bound at binding 10)
 * 32768 (0x8000): hasTerrain (GPU heightmap displacement + hole clipping + heightmap normals)
 * 65536 (0x10000): forceTerrainBlend (blendV/blendP base terrain texture compositor)
 */
function calcBlendWgsl() {
	return `
fn calcBlend(texId: f32, layerCoord: vec2<f32>, layerSize: f32, layerSample: vec4<f32>) -> f32 {
  let diff = clamp(abs(layerSample - vec4<f32>(texId)), vec4<f32>(0.0), vec4<f32>(1.0));
  let anyMatch = (1.0 - diff.x) + (1.0 - diff.y) + (1.0 - diff.z) + (1.0 - diff.w);
  let noBlend = select(0.0, 1.0, anyMatch > 0.001);
  /* Matches BeamNG 0.23 shaders/common/terrain/terrain.hlsl:15 for ascending alpha-over layer compositing */
  let factors = step(vec4<f32>(texId), layerSample);
  let uv = layerCoord * layerSize;
  let ratio = uv - floor(uv);
  let opposite = vec2<f32>(1.0) - ratio;
  let blend = (factors.b * opposite.x + factors.g * ratio.x) * opposite.y +
              (factors.r * opposite.x + factors.a * ratio.x) * ratio.y;
  return noBlend * blend;
}
`;
}

function linearToSrgb3Wgsl() {
	return `
fn linearToSrgb3(c: vec3<f32>) -> vec3<f32> {
  let x = clamp(c, vec3<f32>(0.0), vec3<f32>(1.0));
  let lo = x * 12.92;
  let hi = 1.055 * pow(max(x, vec3<f32>(0.0031308)), vec3<f32>(1.0 / 2.4)) - vec3<f32>(0.055);
  return select(hi, lo, x <= vec3<f32>(0.0031308));
}
`;
}

function buildDefaultWgsl(mask) {
	const forcePostFx = (mask & 8192) !== 0;
	const forceTerrainBlend = !forcePostFx && (mask & 65536) !== 0;
	const hasNormal = !forcePostFx && !forceTerrainBlend && (mask & 1) !== 0;
	const hasUv = !forcePostFx && (mask & 2) !== 0;
	const hasColor = !forcePostFx && !forceTerrainBlend && (mask & 4) !== 0;
	const forceSky = !forcePostFx && !forceTerrainBlend && (mask & 8) !== 0;
	const hasTerrain = !forcePostFx && !forceTerrainBlend && !forceSky && (mask & 32768) !== 0;
	const usePbr = (hasNormal || hasTerrain) && !forceSky;
	const hasUv1 = !forcePostFx && !forceTerrainBlend && (mask & 16) !== 0;
	const paletteUseUv1 = (mask & 32) !== 0 && hasUv1;
	const isTranslucent = (mask & 64) !== 0;
	const isAlbedoSrgb = (mask & 128) !== 0;
	const targetNeedsGamma = (mask & 256) !== 0;
	const hasTangent = (mask & 512) !== 0 && hasNormal && !forceSky;
	const hasTangentW = (mask & 1024) !== 0 && hasTangent;
	const normalIsDxtnm = (mask & 2048) !== 0 && hasTangent;
	const isEmissiveSrgb = (mask & 4096) !== 0;
	const hasShadowMap = (mask & 16384) !== 0 && usePbr;
	if (mask & 131072) return `
struct Camera { regs: array<vec4<f32>,64> };
@group(0) @binding(0) var<uniform> camera: Camera;
struct WaterOut {
  @builtin(position) clip: vec4<f32>,
  @location(0) xy: vec2<f32>,
  @location(1) height: f32,
  @location(2) horizon: f32,
};
@vertex fn vs_main(@location(0) position:vec3<f32>, @location(4) edge:vec4<f32>) -> WaterOut {
  let m = mat4x4<f32>(camera.regs[0],camera.regs[1],camera.regs[2],camera.regs[3]);
  // Camera-relative ocean grid. Project the translation onto the vertical axis.
  let up = vec4<f32>(m[0].w,m[1].w,m[2].w,m[3].w);
  let side = vec4<f32>(m[0].x,m[1].x,m[2].x,m[3].x);
  let vertical = vec4<f32>(m[0].y,m[1].y,m[2].y,m[3].y);
  let eyeZ = -(up.z*up.w + side.z*side.w/max(dot(side.xyz,side.xyz),0.0001)
      + vertical.z*vertical.w/max(dot(vertical.xyz,vertical.xyz),0.0001));
  let h = clamp(edge.x,0.0,1.0);
  var clip = m*vec4<f32>(position.xy,mix(position.z,eyeZ,h),1.0);
  clip.z = max(clip.z,0.00001*clip.w);
  return WaterOut(clip,position.xy,abs(eyeZ-position.z),h);
}
@fragment fn fs_main(w:WaterOut) -> @location(0) vec4<f32> {
  let d = length(w.xy);
  let fade = max(w.horizon,smoothstep(600.0,8500.0,d));
  let slope = w.height/max(length(vec3<f32>(w.xy,w.height)),0.01);
  let wave = sin(dot(w.xy,vec2<f32>(0.29,0.55))) * sin(dot(w.xy,vec2<f32>(0.45,-0.37)));
  let fresnel = pow(1.0-clamp(slope+wave*0.035*(1.0-fade),0.0,1.0),5.0);
  let sea = mix(vec3<f32>(0.09,0.31,0.42),vec3<f32>(0.52,0.72,0.86),fresnel);
  return vec4<f32>(mix(sea,vec3<f32>(0.59,0.75,0.87),fade),1.0);
}`;
	if (forceTerrainBlend) {
		return `
struct FlattenedCBuffer {
  regs: array<vec4<f32>, 64>,
};

@group(0) @binding(0) var<uniform> cb0: FlattenedCBuffer;
@group(1) @binding(0) var samp0: sampler;
@group(1) @binding(1) var layerTex: texture_2d<f32>;
@group(1) @binding(2) var textureMap: texture_2d<f32>;

struct VsIn {
  @location(0) pos: vec4<f32>,
  ${hasUv ? "@location(2) uv: vec2<f32>," : ""}
};

struct VsOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) layerCoord: vec2<f32>,
  @location(1) texCoord: vec2<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) i: u32) -> VsOut {
  var out: VsOut;
  let uv = vec2<f32>(f32(i & 1u), f32((i >> 1u) & 1u));
  out.clipPos = vec4<f32>(uv.x*2.0-1.0, 1.0-uv.y*2.0, 0.5, 1.0);
  out.layerCoord = uv;
  out.texCoord = uv * cb0.regs[32].xy;
  return out;
}
${calcBlendWgsl()}
@fragment
fn fs_main(in: VsOut) -> @location(0) vec4<f32> {
  let texCol = textureSample(textureMap, samp0, in.texCoord);
  let lDims = vec2<i32>(textureDimensions(layerTex));
  let lUv = fract(in.layerCoord);
  let lc = clamp(vec2<i32>(floor(lUv * vec2<f32>(lDims))), vec2<i32>(0), max(lDims - vec2<i32>(1), vec2<i32>(0)));
  let layerSample = round(textureLoad(layerTex, lc, 0) * 255.0);
  let texId = cb0.regs[32].z;
  let layerSize = max(cb0.regs[32].w, 1.0);
  let blend = calcBlend(texId, in.layerCoord, layerSize, layerSample);
  if (blend < 0.0001) {
    discard;
  }
  let outRgb = ${isAlbedoSrgb ? "pow(clamp(texCol.rgb, vec3<f32>(0.0), vec3<f32>(1.0)), vec3<f32>(1.0 / 2.2))" : "texCol.rgb"};
  return vec4<f32>(outRgb, blend);
}
`;
	}
	if (forcePostFx) {
		return `
struct FlattenedCBuffer {
  regs: array<vec4<f32>, 64>,
};

@group(0) @binding(0) var<uniform> cb0: FlattenedCBuffer;
@group(1) @binding(0) var samp0: sampler;
@group(1) @binding(1) var tex0: texture_2d<f32>;

struct VsIn {
  @location(0) pos: vec4<f32>,
};

struct VsOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vs_main(v: VsIn) -> VsOut {
  var out: VsOut;
  /* postFxV.hlsl passes IN.pos directly as clip space [-1..+1] with no MVP transform */
  out.clipPos = vec4<f32>(v.pos.xyz, 1.0);
  out.uv = vec2<f32>(v.pos.x * 0.5 + 0.5, 0.5 - v.pos.y * 0.5);
  return out;
}

@fragment
fn fs_main(in: VsOut) -> @location(0) vec4<f32> {
  let sampled = textureSample(tex0, samp0, in.uv);
  return vec4<f32>(sampled.rgb, 1.0);
}
`;
	}
	const pbrBindings = usePbr
		? `
@group(1) @binding(2) var texAO: texture_2d<f32>;
@group(1) @binding(3) var texRough: texture_2d<f32>;
@group(1) @binding(4) var texMetal: texture_2d<f32>;
@group(1) @binding(5) var texClearCoat: texture_2d<f32>;
@group(1) @binding(6) var texPalette: texture_2d<f32>;
@group(1) @binding(7) var texOpacity: texture_2d<f32>;
@group(1) @binding(8) var texNormal: texture_2d<f32>;
@group(1) @binding(9) var texEmissive: texture_2d<f32>;
@group(1) @binding(10) var texShadow: texture_2d<f32>;${
			hasTerrain
				? `
struct TerrainLayerEntry {
  detSlice: i32,
  macSlice: i32,
  detId: f32,
  detStrength: f32,
  detScaleFade: vec4<f32>,
  macId: f32,
  macStrength: f32,
  detParallax: f32,
  flags: u32,
  macScaleFade: vec4<f32>,
};

struct TerrainParamsUniform {
  count: u32,
  layerSize: f32,
  pad0: u32,
  pad1: u32,
  layers: array<TerrainLayerEntry, 16>,
};

@group(1) @binding(11) var texTerrainHeight: texture_2d<f32>;
@group(1) @binding(12) var texTerrainEmpty: texture_2d<f32>;
@group(1) @binding(13) var texTerrainLayer: texture_2d<f32>;
@group(1) @binding(14) var texTerrainAtlas: texture_2d_array<f32>;
@group(1) @binding(15) var terrainSampler: sampler;
@group(1) @binding(16) var<uniform> terrainParams: TerrainParamsUniform;`
				: ""
		}`
		: "";
	return `
struct FlattenedCBuffer {
  regs: array<vec4<f32>, 64>,
};
${forceSky ? "" : "override ALPHA_REF: f32 = 0.0;"}
${!forceSky && !usePbr ? "override OPAQUE_ALPHA: f32 = 0.0;" : ""}
${!forceSky && isTranslucent ? "override ZERO_ALPHA_DISCARD: f32 = 0.0;" : ""}

@group(0) @binding(0) var<uniform> cb0: FlattenedCBuffer;
@group(1) @binding(0) var samp0: sampler;
@group(1) @binding(1) var tex0: texture_2d<f32>;${pbrBindings}

struct VsIn {
  @location(0) pos: vec4<f32>,
  ${hasNormal ? "@location(1) normal: vec3<f32>," : ""}
  ${hasUv ? "@location(2) uv: vec2<f32>," : ""}
  ${hasColor ? "@location(3) color: vec4<f32>," : ""}
  ${hasUv1 ? "@location(4) uv1: vec2<f32>," : ""}
  ${hasTangent ? "@location(5) tangent: vec4<f32>," : ""}
  ${hasTangentW ? "@location(6) tangentW: f32," : ""}
};

struct VsOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) uv: vec2<f32>,
  @location(1) color: vec4<f32>,
  @location(2) light: vec3<f32>,
  @location(3) isSky: f32,
  ${usePbr ? "@location(4) wsPos: vec3<f32>,\n  @location(5) wsNormal: vec3<f32>,\n  @location(6) uv1: vec2<f32>," : ""}
  ${hasTangent ? "@location(7) wsTangent: vec4<f32>," : ""}
};

@vertex
fn vs_main(v: VsIn) -> VsOut {
  let mvp = mat4x4<f32>(cb0.regs[0], cb0.regs[1], cb0.regs[2], cb0.regs[3]);
  var out: VsOut;
  var localPos = v.pos.xyz;
  var localNorm = ${hasNormal ? "v.normal" : "vec3<f32>(0.0, 0.0, 1.0)"};
  var baseUv = ${hasUv ? "v.uv" : "vec2<f32>(v.pos.x * 0.5 + 0.5, 0.5 - v.pos.y * 0.5)"};
  ${
		hasTerrain
			? `if (cb0.regs[33].w > 0.5) {
    let cellOffset = cb0.regs[32].xy;
    let cellScale = cb0.regs[32].z;
    let hmDims = vec2<i32>(textureDimensions(texTerrainHeight));
    let hmDimsF = max(vec2<f32>(hmDims), vec2<f32>(1.0));
    let worldScale = cb0.regs[33].x;
    let terrHeight = cb0.regs[33].y;
    let heightAspect = cb0.regs[33].z;
    var tPos = localPos * cellScale + vec3<f32>(cellOffset, 0.0);
    baseUv = clamp((tPos.xy * hmDimsF + vec2<f32>(0.5)) / hmDimsF, vec2<f32>(0.0), vec2<f32>(1.0));
    let hmMax = max(hmDims - vec2<i32>(1), vec2<i32>(0));
    let hf = baseUv * hmDimsF - vec2<f32>(0.5);
    let h0 = vec2<i32>(floor(hf));
    let hfr = clamp(hf - vec2<f32>(h0), vec2<f32>(0.0), vec2<f32>(1.0));
    let c00 = clamp(h0, vec2<i32>(0), hmMax);
    let c10 = clamp(h0 + vec2<i32>(1, 0), vec2<i32>(0), hmMax);
    let c01 = clamp(h0 + vec2<i32>(0, 1), vec2<i32>(0), hmMax);
    let c11 = clamp(h0 + vec2<i32>(1, 1), vec2<i32>(0), hmMax);
    let h00 = textureLoad(texTerrainHeight, c00, 0).r;
    let h10 = textureLoad(texTerrainHeight, c10, 0).r;
    let h01 = textureLoad(texTerrainHeight, c01, 0).r;
    let h11 = textureLoad(texTerrainHeight, c11, 0).r;
    let h = mix(mix(h00, h10, hfr.x), mix(h01, h11, hfr.x), hfr.y) * (65535.0 / 65536.0);
    tPos.z += h;
    let hc = clamp(vec2<i32>(round(hf)), vec2<i32>(0), hmMax);
    let hU = textureLoad(texTerrainHeight, clamp(hc + vec2<i32>(0, -1), vec2<i32>(0), hmMax), 0).r * heightAspect;
    let hL = textureLoad(texTerrainHeight, clamp(hc + vec2<i32>(-1, 0), vec2<i32>(0), hmMax), 0).r * heightAspect;
    let hR = textureLoad(texTerrainHeight, clamp(hc + vec2<i32>(1, 0), vec2<i32>(0), hmMax), 0).r * heightAspect;
    let hD = textureLoad(texTerrainHeight, clamp(hc + vec2<i32>(0, 1), vec2<i32>(0), hmMax), 0).r * heightAspect;
    localNorm = normalize(vec3<f32>(hL - hR, hU - hD, 2.0));
    localPos = tPos * vec3<f32>(worldScale, worldScale, terrHeight);
  }`
			: ""
	}
  out.clipPos = mvp * vec4<f32>(localPos, 1.0);
  out.uv = baseUv;
  let isSky = ${forceSky ? "true" : hasTerrain ? "false" : "abs(cb0.regs[3].x) < 0.0001 && abs(cb0.regs[3].y) < 0.0001 && abs(cb0.regs[3].w) < 0.0001 && cb0.regs[3].z > 0.0"};
  if (isSky) {
    /* Pin sky dome vertices to reversed-Z far plane so upper dome triangles are never clipped by z < 0 */
    out.clipPos.z = 0.00001 * out.clipPos.w;
    let dir = normalize(v.pos.xyz + vec3<f32>(0.0, 0.0, 0.0001));
    let elev = clamp(dir.z, 0.0, 1.0);
    let horizon = vec3<f32>(0.76, 0.86, 0.96);
    let zenith = vec3<f32>(0.22, 0.48, 0.84);
    let sunDir = select(normalize(vec3<f32>(0.45, 0.8, 0.55)), normalize(cb0.regs[16].xyz), cb0.regs[16].w > 0.5);
    let sunAmt = pow(max(dot(dir, sunDir), 0.0), 64.0);
    let sunGlow = pow(max(dot(dir, sunDir), 0.0), 8.0);
    let skyCol = mix(horizon, zenith, pow(elev, 0.55)) + vec3<f32>(1.0, 0.94, 0.78) * (sunAmt * 0.75 + sunGlow * 0.14);
    out.color = vec4<f32>(skyCol, 1.0);
    out.light = vec3<f32>(1.0, 1.0, 1.0);
    out.isSky = 1.0;
    ${usePbr ? "out.wsPos = vec3<f32>(0.0); out.wsNormal = vec3<f32>(0.0, 0.0, 1.0); out.uv1 = out.uv;" : ""}
    ${hasTangent ? "out.wsTangent = vec4<f32>(1.0, 0.0, 0.0, 1.0);" : ""}
  } else {
    out.color = ${hasColor ? "select(select(v.color, vec4<f32>(1.0, 1.0, 1.0, 1.0), (v.color.r + v.color.g + v.color.b) < 0.005), vec4<f32>(1.0, 1.0, 1.0, 1.0), cb0.regs[31].z > 0.5)" : "vec4<f32>(1.0, 1.0, 1.0, 1.0)"};
    ${
		usePbr
			? `let nLoc = localNorm / max(length(localNorm), 1e-5);
    let sunLoc = select(normalize(vec3<f32>(0.45, 0.8, 0.55)), normalize(cb0.regs[16].xyz), cb0.regs[16].w > 0.5);
    let ndlLoc = clamp(dot(nLoc, sunLoc), 0.0, 1.0);
    let hemiLoc = mix(vec3<f32>(0.28, 0.27, 0.26), vec3<f32>(0.42, 0.46, 0.54), nLoc.z * 0.5 + 0.5);
    out.light = hemiLoc + vec3<f32>(0.72, 0.70, 0.65) * ndlLoc;
    let r0 = cb0.regs[5];
    let r1 = cb0.regs[6];
    let r2 = cb0.regs[7];
    let p4 = vec4<f32>(localPos, 1.0);
    out.wsPos = vec3<f32>(dot(r0, p4), dot(r1, p4), dot(r2, p4));
    let cof0 = cross(r1.xyz, r2.xyz);
    let cof1 = cross(r2.xyz, r0.xyz);
    let cof2 = cross(r0.xyz, r1.xyz);
    let detSign = select(1.0, -1.0, dot(r0.xyz, cof0) < 0.0);
    let wn = vec3<f32>(dot(cof0, localNorm), dot(cof1, localNorm), dot(cof2, localNorm)) * detSign;
    out.wsNormal = wn / max(length(wn), 1e-5);
    out.uv1 = ${hasTerrain ? "vec2<f32>(select(out.uv.x, -localPos.z / max(cb0.regs[33].x, 1.0), cb0.regs[33].w > 0.5), 0.0)" : hasUv1 ? "v.uv1" : "out.uv"};${
		hasTangent
			? `
    let wtRaw = vec3<f32>(dot(r0.xyz, v.tangent.xyz), dot(r1.xyz, v.tangent.xyz), dot(r2.xyz, v.tangent.xyz));
    let wt = wtRaw / max(length(wtRaw), 1e-5);
    let twRaw = ${hasTangentW ? "v.tangentW" : "v.tangent.w"};
    let twSign = select(sign(twRaw), 1.0, abs(twRaw) < 0.001) * detSign;
    out.wsTangent = vec4<f32>(wt, twSign);`
			: ""
	}`
			: "out.light = vec3<f32>(1.0, 1.0, 1.0);"
	}
    out.isSky = 0.0;
  }
  return out;
}
${
	usePbr
		? `
fn srgbToLinear3(c: vec3<f32>) -> vec3<f32> {
  let x = clamp(c, vec3<f32>(0.0), vec3<f32>(1.0));
  return x * (x * (x * 0.305306011 + 0.682171111) + 0.012522878);
}
${
	hasTerrain
		? `${linearToSrgb3Wgsl()}${calcBlendWgsl()}
fn sampleTerrainAtlas(
  sliceIdx: i32,
  coord: vec3<f32>,
  dDx: vec3<f32>,
  dDy: vec3<f32>,
  sideDirW: f32,
  planarW: f32,
) -> vec3<f32> {
  if (planarW >= 0.99) {
    return textureSampleGrad(texTerrainAtlas, terrainSampler, coord.xy, sliceIdx, dDx.xy, dDy.xy).rgb;
  }
  let sYZ = textureSampleGrad(texTerrainAtlas, terrainSampler, coord.yz, sliceIdx, dDx.yz, dDy.yz).rgb;
  let sXZ = textureSampleGrad(texTerrainAtlas, terrainSampler, coord.xz, sliceIdx, dDx.xz, dDy.xz).rgb;
  let sideCol = mix(sYZ, sXZ, sideDirW);
  if (planarW <= 0.01) {
    return sideCol;
  }
  let planCol = textureSampleGrad(texTerrainAtlas, terrainSampler, coord.xy, sliceIdx, dDx.xy, dDy.xy).rgb;
  return mix(sideCol, planCol, planarW);
}
`
		: ""
}

fn ggxD(rough: f32, ndh: f32) -> f32 {
  let a = rough * rough;
  let a2 = a * a;
  let d = ndh * ndh * (a2 - 1.0) + 1.0;
  return a2 / (3.14159265 * d * d + 1e-5);
}

fn ggxG(rough: f32, ndv: f32, ndl: f32) -> f32 {
  let a = rough * rough;
  let a2 = a * a;
  let gv = ndv + sqrt(a2 + (1.0 - a2) * ndv * ndv);
  let gl = ndl + sqrt(a2 + (1.0 - a2) * ndl * ndl);
  return 1.0 / max(gv * gl, 1e-4);
}

fn fresnelSchlick(f0: vec3<f32>, vdh: f32) -> vec3<f32> {
  let t = clamp(1.0 - vdh, 0.0, 1.0);
  let t2 = t * t;
  return f0 + (vec3<f32>(1.0) - f0) * (t2 * t2 * t);
}

fn fresnelSchlickRoughness(f0: vec3<f32>, cosTheta: f32, rough: f32) -> vec3<f32> {
  let t = clamp(1.0 - cosTheta, 0.0, 1.0);
  let t2 = t * t;
  return f0 + (max(vec3<f32>(1.0 - rough), f0) - f0) * (t2 * t2 * t);
}

fn evalSkyEnv(dir: vec3<f32>, rough: f32, sunDir: vec3<f32>) -> vec3<f32> {
  let z = dir.z;
  let horizon = vec3<f32>(0.68, 0.78, 0.90);
  let zenith = vec3<f32>(0.16, 0.38, 0.76);
  let ground = vec3<f32>(0.18, 0.18, 0.19);
  let sky = mix(horizon, zenith, pow(clamp(z, 0.0, 1.0), 0.55));
  let envCol = select(mix(horizon * 0.55, ground, clamp(-z * 2.5, 0.0, 1.0)), sky, z >= 0.0);
  let specPow = mix(96.0, 4.0, rough);
  let sunSpec = pow(max(dot(dir, sunDir), 0.0), specPow) * mix(1.4, 0.12, rough);
  return envCol + vec3<f32>(1.0, 0.95, 0.85) * sunSpec;
}

fn acesToneMap(x: vec3<f32>) -> vec3<f32> {
  let v = max(x, vec3<f32>(0.0));
  return clamp((v * (2.51 * v + vec3<f32>(0.03))) / (v * (2.43 * v + vec3<f32>(0.59)) + vec3<f32>(0.14)), vec3<f32>(0.0), vec3<f32>(1.0));
}
`
		: ""
}
@fragment
fn fs_main(in: VsOut${usePbr ? ", @builtin(front_facing) isFront: bool" : ""}) -> @location(0) vec4<f32> {
  ${
		forceSky
			? `return vec4<f32>(in.color.rgb, 1.0);`
			: usePbr
				? `/* Sample all PBR maps unconditionally before any varying branch for WebGPU derivative uniformity */
  let sampled = textureSample(tex0, samp0, in.uv);
  let aoSample = textureSample(texAO, samp0, in.uv).r;
  let roughSample = textureSample(texRough, samp0, in.uv).r;
  let metalSample = textureSample(texMetal, samp0, in.uv).r;
  let ccSample = textureSample(texClearCoat, samp0, in.uv).r;
  let palSample = textureSample(texPalette, samp0, ${paletteUseUv1 ? "in.uv1" : "in.uv"});
  let opSample = textureSample(texOpacity, samp0, in.uv).r;
  let normSample = textureSample(texNormal, samp0, in.uv);
  let emissiveSample = textureSample(texEmissive, samp0, in.uv);
  ${
		hasTerrain
			? `let baseTexCoord = vec3<f32>(in.uv, in.uv1.x);
  let dBaseDx = dpdx(baseTexCoord);
  let dBaseDy = dpdy(baseTexCoord);`
			: ""
	}
  if (in.isSky > 0.5) {
    return vec4<f32>(in.color.rgb, 1.0);
  }
  ${
		hasTerrain
			? `if (cb0.regs[33].w > 0.5) {
    let empDims = vec2<i32>(textureDimensions(texTerrainEmpty));
    if (empDims.x > 1 || empDims.y > 1) {
      let empMax = max(empDims - vec2<i32>(1), vec2<i32>(0));
      let ec = clamp(vec2<i32>(floor(in.uv * vec2<f32>(empDims) - vec2<f32>(0.5))), vec2<i32>(0), empMax);
      if (textureLoad(texTerrainEmpty, ec, 0).r > 0.5) {
        discard;
      }
    }
  }`
			: ""
	}
  let tint = cb0.regs[4];
  ${
		hasTerrain
			? ""
			: `if (ALPHA_REF > 0.0 && sampled.a * in.color.a * tint.a ${isTranslucent ? "* opSample" : ""} < ALPHA_REF) {
    discard;
  }`
	}
  if (cb0.regs[8].w < 0.5) {
    /* Legacy 3D path without world/eye matrices (terrain, forest, legacy shaders) */
    let legRaw = sampled.rgb * in.color.rgb * tint.rgb * in.light * aoSample;
    let legRgb = ${
			isAlbedoSrgb && targetNeedsGamma
				? "pow(clamp(legRaw, vec3<f32>(0.0), vec3<f32>(1.0)), vec3<f32>(1.0 / 2.2))"
				: !isAlbedoSrgb && !targetNeedsGamma
					? "srgbToLinear3(clamp(legRaw, vec3<f32>(0.0), vec3<f32>(1.0)))"
					: "legRaw"
		};
    let legAlpha = ${hasTerrain || !isTranslucent ? "1.0" : "sampled.a * in.color.a * tint.a * opSample"};
    ${!hasTerrain && isTranslucent ? "if (ZERO_ALPHA_DISCARD > 0.5 && legAlpha <= 0.001) { discard; }" : ""}
    return vec4<f32>(legRgb, legAlpha);
  }
  let baseLinear = ${isAlbedoSrgb ? "sampled.rgb" : "srgbToLinear3(sampled.rgb)"} * srgbToLinear3(in.color.rgb) * max(tint.rgb, vec3<f32>(0.0));
  var baseCol = baseLinear;
  var rough = clamp(roughSample, 0.06, 1.0);
  var metal = clamp(metalSample, 0.0, 1.0);
  var cc = clamp(ccSample, 0.0, 1.0);
  if (cb0.regs[12].x > 0.5 && palSample.a > 0.002) {
    let pSum = palSample.r + palSample.g + palSample.b + 1e-6;
    let wRGB = (palSample.rgb / pSum) * palSample.a;
    let wBase = 1.0 - palSample.a;
    let paintRgb = wRGB.r * cb0.regs[9].rgb + wRGB.g * cb0.regs[10].rgb + wRGB.b * cb0.regs[11].rgb + vec3<f32>(wBase);
    let paintMask = ${isTranslucent ? "palSample.a" : "clamp(palSample.a * opSample, 0.0, 1.0)"};
    baseCol = mix(baseLinear, baseLinear * paintRgb, ${isTranslucent ? "1.0" : "opSample"});
    if (cb0.regs[12].y + cb0.regs[12].z + cb0.regs[12].w > 0.005) {
      metal = mix(metal, clamp(cb0.regs[12].y, 0.0, 1.0), paintMask * 0.85);
      rough = mix(rough, clamp(cb0.regs[12].z, 0.08, 0.95), paintMask * 0.65);
      cc = max(cc, clamp(cb0.regs[12].w, 0.0, 1.0) * paintMask);
    }
  }
  let ao = clamp(aoSample, 0.08, 1.0);
  var N = in.wsNormal / max(length(in.wsNormal), 1e-5);
  ${
		hasTerrain
			? `if (cb0.regs[33].w > 0.5) {
    let hmDims = vec2<i32>(textureDimensions(texTerrainHeight));
    let hmDimsF = max(vec2<f32>(hmDims), vec2<f32>(1.0));
    let hmMax = max(hmDims - vec2<i32>(1), vec2<i32>(0));
    let hf = in.uv * hmDimsF - vec2<f32>(0.5);
    let h0 = vec2<i32>(floor(hf));
    let hfr = clamp(hf - vec2<f32>(h0), vec2<f32>(0.0), vec2<f32>(1.0));
    let hAspect = cb0.regs[33].z;
    let c00 = clamp(h0, vec2<i32>(0), hmMax);
    let c10 = clamp(h0 + vec2<i32>(1, 0), vec2<i32>(0), hmMax);
    let c01 = clamp(h0 + vec2<i32>(0, 1), vec2<i32>(0), hmMax);
    let c11 = clamp(h0 + vec2<i32>(1, 1), vec2<i32>(0), hmMax);
    let hL0 = textureLoad(texTerrainHeight, clamp(h0 + vec2<i32>(-1, 0), vec2<i32>(0), hmMax), 0).r;
    let hL1 = textureLoad(texTerrainHeight, clamp(h0 + vec2<i32>(-1, 1), vec2<i32>(0), hmMax), 0).r;
    let hR0 = textureLoad(texTerrainHeight, clamp(h0 + vec2<i32>(2, 0), vec2<i32>(0), hmMax), 0).r;
    let hR1 = textureLoad(texTerrainHeight, clamp(h0 + vec2<i32>(2, 1), vec2<i32>(0), hmMax), 0).r;
    let hU0 = textureLoad(texTerrainHeight, clamp(h0 + vec2<i32>(0, -1), vec2<i32>(0), hmMax), 0).r;
    let hU1 = textureLoad(texTerrainHeight, clamp(h0 + vec2<i32>(1, -1), vec2<i32>(0), hmMax), 0).r;
    let hD0 = textureLoad(texTerrainHeight, clamp(h0 + vec2<i32>(0, 2), vec2<i32>(0), hmMax), 0).r;
    let hD1 = textureLoad(texTerrainHeight, clamp(h0 + vec2<i32>(1, 2), vec2<i32>(0), hmMax), 0).r;
    let h00 = textureLoad(texTerrainHeight, c00, 0).r;
    let h10 = textureLoad(texTerrainHeight, c10, 0).r;
    let h01 = textureLoad(texTerrainHeight, c01, 0).r;
    let h11 = textureLoad(texTerrainHeight, c11, 0).r;
    let dX0 = mix(hL0 - h10, h00 - hR0, hfr.x);
    let dX1 = mix(hL1 - h11, h01 - hR1, hfr.x);
    let dY0 = mix(hU0 - h01, h00 - hD0, hfr.y);
    let dY1 = mix(hU1 - h11, h10 - hD1, hfr.y);
    let tLocN = normalize(vec3<f32>(mix(dX0, dX1, hfr.y) * hAspect, mix(dY0, dY1, hfr.x) * hAspect, 2.0));
    let r0 = cb0.regs[5];
    let r1 = cb0.regs[6];
    let r2 = cb0.regs[7];
    let cof0 = cross(r1.xyz, r2.xyz);
    let cof1 = cross(r2.xyz, r0.xyz);
    let cof2 = cross(r0.xyz, r1.xyz);
    let detSign = select(1.0, -1.0, dot(r0.xyz, cof0) < 0.0);
    let tWn = vec3<f32>(dot(cof0, tLocN), dot(cof1, tLocN), dot(cof2, tLocN)) * detSign;
    N = tWn / max(length(tWn), 1e-5);
    rough = 0.86;
    metal = 0.0;
    cc = 0.0;
    if (terrainParams.count > 0u) {
      let lDims = vec2<i32>(textureDimensions(texTerrainLayer));
      if (lDims.x > 1 || lDims.y > 1) {
        let lMax = max(lDims - vec2<i32>(1), vec2<i32>(0));
        let lc = clamp(vec2<i32>(floor(fract(in.uv) * vec2<f32>(lDims))), vec2<i32>(0), lMax);
        let layerSample = round(textureLoad(texTerrainLayer, lc, 0) * 255.0);
        let effLayerSize = max(terrainParams.layerSize, f32(lDims.x));
        let eyeDist = length(cb0.regs[8].xyz - in.wsPos);
        let sideDirW = pow(abs(dot(normalize(vec3<f32>(tLocN.x, tLocN.y, 1e-7)), vec3<f32>(0.0, 1.0, 0.0))), 10.0);
        let planarW = smoothstep(0.45, 0.72, abs(tLocN.z));
        let base0 = ${isAlbedoSrgb ? "linearToSrgb3(sampled.rgb)" : "sampled.rgb"};
        var baseSrgb = base0;
        let layerLim = min(terrainParams.count, 16u);
        for (var li: u32 = 0u; li < layerLim; li = li + 1u) {
          let L = terrainParams.layers[li];
          if (L.detSlice >= 0 && L.detStrength > 0.0001) {
            let detFade = clamp((L.detScaleFade.z - eyeDist) * L.detScaleFade.w, 0.0, 1.0);
            let detBlend = calcBlend(L.detId, in.uv, effLayerSize, layerSample);
            if (detBlend > 0.001 && detFade > 0.001) {
              let detCoord = baseTexCoord * L.detScaleFade.xyx;
              let detS = sampleTerrainAtlas(
                L.detSlice, detCoord, dBaseDx * L.detScaleFade.xyx, dBaseDy * L.detScaleFade.xyx, sideDirW, planarW,
              );
              let detDelta = (detS * 2.0 - vec3<f32>(1.0)) * (L.detStrength * detFade);
              baseSrgb = mix(baseSrgb, clamp(base0 + detDelta, vec3<f32>(0.0), vec3<f32>(1.0)), detBlend);
            }
          }
          if (L.macSlice >= 0 && L.macStrength > 0.0001) {
            let macFade = clamp((L.macScaleFade.z - eyeDist) * L.macScaleFade.w, 0.0, 1.0) * clamp(L.macStrength, 0.0, 1.0);
            let macBlend = calcBlend(L.macId, in.uv, effLayerSize, layerSample);
            let macW = min(macBlend, macFade);
            if (macW > 0.001) {
              let macCoord = baseTexCoord * L.macScaleFade.xyx;
              let macS = sampleTerrainAtlas(
                L.macSlice, macCoord, dBaseDx * L.macScaleFade.xyx, dBaseDy * L.macScaleFade.xyx, sideDirW, planarW,
              );
              baseSrgb = mix(baseSrgb, clamp(baseSrgb * macS, vec3<f32>(0.0), vec3<f32>(1.0)), macW);
            }
          }
        }
        baseCol = srgbToLinear3(baseSrgb) * srgbToLinear3(in.color.rgb) * max(tint.rgb, vec3<f32>(0.0));
      }
    }
  }`
			: ""
	}
  ${
		hasTangent
			? `/* Perturb geometric normal in tangent space before back-face flip so double-sided faces stay consistent */
  let nXY = (${normalIsDxtnm ? "normSample.ag" : "normSample.rg"}) * 2.0 - vec2<f32>(1.0);
  let nZ = sqrt(max(1.0 - clamp(dot(nXY, nXY), 0.0, 1.0), 0.0));
  let tProj = in.wsTangent.xyz - N * dot(in.wsTangent.xyz, N);
  let tLen = length(tProj);
  if (tLen > 1e-4) {
    let T = tProj / tLen;
    let B = cross(N, T) * select(1.0, -1.0, in.wsTangent.w < 0.0);
    let nPert = T * nXY.x + B * nXY.y + N * nZ;
    N = nPert / max(length(nPert), 1e-5);
  }`
			: ""
	}
  if (!isFront) {
    N = -N;
  }
  let toEye = cb0.regs[8].xyz - in.wsPos;
  let V = toEye / max(length(toEye), 1e-5);
  let L = select(normalize(vec3<f32>(0.45, 0.8, 0.55)), normalize(cb0.regs[16].xyz), cb0.regs[16].w > 0.5);
  let H = normalize(V + L);
  let ndl = max(dot(N, L), 0.0);
  let ndv = max(dot(N, V), 0.02);
  let ndh = max(dot(N, H), 0.0);
  let vdh = max(dot(V, H), 0.0);

  var shadowVis = 1.0;
  ${
		hasShadowMap
			? `if (cb0.regs[31].y > 0.5 && ndl > 0.0001) {
    let w2l = mat4x4<f32>(cb0.regs[18], cb0.regs[19], cb0.regs[20], cb0.regs[21]);
    var lp = w2l * vec4<f32>(in.wsPos, 1.0);
    lp.z = lp.w - lp.z;
    if (abs(lp.w) > 1e-6) {
      let baseCoord = lp.xy / lp.w;
      let distToLight = lp.z / lp.w;
      let sx = cb0.regs[22];
      let sy = cb0.regs[23];
      let ox = cb0.regs[24];
      let oy = cb0.regs[25];
      let ax = cb0.regs[26];
      let ay = cb0.regs[27];
      let fps = cb0.regs[28];
      var fScale = vec2<f32>(0.0);
      var fOff = vec2<f32>(0.0);
      var aOff = vec2<f32>(0.0);
      var fPlaneScale = 0.0;
      var picked = false;
      if (abs(sx.x) > 1e-6 && abs(sy.x) > 1e-6 && fps.x > 0.0 &&
          abs(baseCoord.x * sx.x + ox.x) < 0.99 && abs(baseCoord.y * sy.x + oy.x) < 0.99 &&
          distToLight * fps.x < 1.0) {
        fScale = vec2<f32>(sx.x, sy.x); fOff = vec2<f32>(ox.x, oy.x); aOff = vec2<f32>(ax.x, ay.x); fPlaneScale = fps.x; picked = true;
      } else if (abs(sx.y) > 1e-6 && abs(sy.y) > 1e-6 && fps.y > 0.0 &&
          abs(baseCoord.x * sx.y + ox.y) < 0.99 && abs(baseCoord.y * sy.y + oy.y) < 0.99 &&
          distToLight * fps.y < 1.0) {
        fScale = vec2<f32>(sx.y, sy.y); fOff = vec2<f32>(ox.y, oy.y); aOff = vec2<f32>(ax.y, ay.y); fPlaneScale = fps.y; picked = true;
      } else if (abs(sx.z) > 1e-6 && abs(sy.z) > 1e-6 && fps.z > 0.0 &&
          abs(baseCoord.x * sx.z + ox.z) < 0.99 && abs(baseCoord.y * sy.z + oy.z) < 0.99 &&
          distToLight * fps.z < 1.0) {
        fScale = vec2<f32>(sx.z, sy.z); fOff = vec2<f32>(ox.z, oy.z); aOff = vec2<f32>(ax.z, ay.z); fPlaneScale = fps.z; picked = true;
      } else if (abs(sx.w) > 1e-6 && abs(sy.w) > 1e-6 && fps.w > 0.0 &&
          abs(baseCoord.x * sx.w + ox.w) < 0.99 && abs(baseCoord.y * sy.w + oy.w) < 0.99 &&
          distToLight * fps.w < 1.0) {
        fScale = vec2<f32>(sx.w, sy.w); fOff = vec2<f32>(ox.w, oy.w); aOff = vec2<f32>(ax.w, ay.w); fPlaneScale = fps.w; picked = true;
      }
      if (picked) {
        let aScale = cb0.regs[30].xy;
        var sUv = (baseCoord * fScale + fOff) * 0.5 + vec2<f32>(0.5);
        sUv.y = 1.0 - sUv.y;
        let atlasUv = sUv * aScale + aOff;
        let texDimsI = vec2<i32>(textureDimensions(texShadow));
        let texDims = vec2<f32>(texDimsI);
        let row0 = vec3<f32>(w2l[0].x, w2l[1].x, w2l[2].x);
        let row2 = vec3<f32>(w2l[0].z, w2l[1].z, w2l[2].z);
        let texelsPerMetre = length(row0) * abs(fScale.x) * 0.5 * aScale.x * texDims.x;
        let texelWorldSize = 1.0 / max(texelsPerMetre, 1e-4);
        let depthPerMetre = length(row2) * fPlaneScale;
        let slopeTan = clamp(sqrt(max(1.0 - ndl * ndl, 0.0)) / max(ndl, 0.12), 0.0, 4.0);
        ${
					hasTerrain
						? `/* Normal-offset shadow lookup plus slope-tangent terrain bias eliminates coarse LOD hillside contour bands */
        let nOffWorld = N * clamp(texelWorldSize * (0.35 + 0.85 * slopeTan), 0.015, 1.6);
        var lpOff = w2l * vec4<f32>(in.wsPos + nOffWorld, 1.0);
        lpOff.z = lpOff.w - lpOff.z;
        let invWOff = select(1.0 / lpOff.w, 1.0, abs(lpOff.w) <= 1e-6);
        let baseCoordOff = lpOff.xy * invWOff;
        let distToLightOff = lpOff.z * invWOff;
        var sUvOff = (baseCoordOff * fScale + fOff) * 0.5 + vec2<f32>(0.5);
        sUvOff.y = 1.0 - sUvOff.y;
        let effAtlasUv = clamp(sUvOff, vec2<f32>(0.0), vec2<f32>(1.0)) * aScale + aOff;
        let biasMetres = clamp(texelWorldSize * (1.0 + 0.85 * slopeTan), 0.02, 2.0);
        let distBiased = distToLightOff * fPlaneScale - biasMetres * depthPerMetre;`
						: `let effAtlasUv = atlasUv;
        let biasMetres = clamp(texelWorldSize * mix(2.2, 0.85, ndl), 0.015, 1.5);
        let distBiased = distToLight * fPlaneScale - biasMetres * depthPerMetre;`
				}
        let maxDim = max(texDimsI - vec2<i32>(1), vec2<i32>(0));
        let minT = clamp(vec2<i32>(floor(aOff * texDims)), vec2<i32>(0), maxDim);
        let maxT = clamp(vec2<i32>(ceil((aOff + aScale) * texDims)) - vec2<i32>(1), minT, maxDim);
        let tc = effAtlasUv * texDims - vec2<f32>(0.5);
        let t0 = vec2<i32>(floor(tc));
        let fr = clamp(tc - vec2<f32>(t0), vec2<f32>(0.0), vec2<f32>(1.0));
        let c00 = clamp(t0, minT, maxT);
        let c10 = clamp(t0 + vec2<i32>(1, 0), minT, maxT);
        let c01 = clamp(t0 + vec2<i32>(0, 1), minT, maxT);
        let c11 = clamp(t0 + vec2<i32>(1, 1), minT, maxT);
        let s00 = select(0.0, 1.0, (1.0 - textureLoad(texShadow, c00, 0).r) >= distBiased);
        let s10 = select(0.0, 1.0, (1.0 - textureLoad(texShadow, c10, 0).r) >= distBiased);
        let s01 = select(0.0, 1.0, (1.0 - textureLoad(texShadow, c01, 0).r) >= distBiased);
        let s11 = select(0.0, 1.0, (1.0 - textureLoad(texShadow, c11, 0).r) >= distBiased);
        let rawVis = mix(mix(s00, s10, fr.x), mix(s01, s11, fr.x), fr.y);
        let fadeOut = clamp((length(toEye) - cb0.regs[30].z) * cb0.regs[30].w, 0.0, 1.0);
        shadowVis = mix(rawVis, 1.0, fadeOut);
      }
    }
  }`
			: ""
	}

  let f0 = mix(vec3<f32>(0.04), baseCol, metal);
  let F = fresnelSchlick(f0, vdh);
  let D = ggxD(rough, ndh);
  let G = ggxG(rough, ndv, max(ndl, 0.02));
  let specDirect = D * G * F;
  let kD = (vec3<f32>(1.0) - F) * (1.0 - metal);
  let sunCol = select(vec3<f32>(2.75, 2.65, 2.45), clamp(cb0.regs[17].rgb, vec3<f32>(0.0), vec3<f32>(12.0)) * 2.2, cb0.regs[17].w > 0.5);
  var lit = (kD * baseCol * (1.0 / 3.14159265) + specDirect) * sunCol * ndl * shadowVis;

  /* Clearcoat direct specular lobe */
  let ccF = fresnelSchlick(vec3<f32>(0.04), vdh);
  let ccSpec = ggxD(0.11, ndh) * ggxG(0.11, ndv, max(ndl, 0.02)) * ccF * cc;
  lit += ccSpec * sunCol * ndl * shadowVis;

  /* Hemisphere diffuse IBL + Fresnel sky/ground reflection IBL */
  var hemi = mix(vec3<f32>(0.24, 0.24, 0.25), vec3<f32>(0.48, 0.56, 0.68), N.z * 0.5 + 0.5);
  if (cb0.regs[15].w > 0.5) {
    let ambLin = clamp(cb0.regs[15].rgb, vec3<f32>(0.02), vec3<f32>(2.0));
    hemi = mix(hemi, hemi * 0.45 + ambLin * 0.85, 0.65);
  }
  lit += hemi * baseCol * (1.0 - metal) * ao;

  let R = reflect(-V, N);
  let envRefl = evalSkyEnv(R, rough, L);
  let fEnv = fresnelSchlickRoughness(f0, ndv, rough);
  let roughFade = (1.0 - rough) * (1.0 - rough);
  let envWeight = mix(roughFade, 0.22 + 0.78 * roughFade, metal);
  lit += envRefl * fEnv * envWeight * ao;
  if (cc > 0.01) {
    let ccEnv = evalSkyEnv(R, 0.08, L);
    let ccFEnv = fresnelSchlick(vec3<f32>(0.04), ndv);
    lit += ccEnv * ccFEnv * cc * 0.85 * ao;
  }

  /* Emissive glow contribution (headlights, taillights, gauges) */
  lit += ${isEmissiveSrgb ? "emissiveSample.rgb" : "srgbToLinear3(emissiveSample.rgb)"} * 1.6;
  ${
		!isTranslucent
			? `
  /* Atmospheric distance and height fog matching shaders/common/bge.hlsl computeSceneFog */
  if (cb0.regs[13].w > 0.5 && cb0.regs[13].x > 1e-7) {
    let fogDist = max(length(toEye) - cb0.regs[13].y, 0.0);
    let fogHeight = max(1.0 - in.wsPos.z * cb0.regs[13].z, 0.0);
    let fogVis = clamp(exp(-cb0.regs[13].x * fogDist * fogHeight), 0.0, 1.0);
    let fogCol = srgbToLinear3(cb0.regs[14].rgb);
    lit = mix(fogCol, lit, fogVis);
  }`
			: ""
	}

  let mapped = acesToneMap(lit);
  let outRgb = ${targetNeedsGamma ? "pow(mapped, vec3<f32>(1.0 / 2.2))" : "mapped"};
  let outAlpha = ${hasTerrain || !isTranslucent ? "1.0" : "sampled.a * in.color.a * tint.a * opSample"};
  ${!hasTerrain && isTranslucent ? "if (ZERO_ALPHA_DISCARD > 0.5 && outAlpha <= 0.001) { discard; }" : ""}
  return vec4<f32>(outRgb, outAlpha);`
				: `let sampled = textureSample(tex0, samp0, in.uv);
  if (in.isSky > 0.5) {
    return vec4<f32>(in.color.rgb, 1.0);
  }
  let tint = cb0.regs[4];
  if (ALPHA_REF > 0.0 && sampled.a * in.color.a * tint.a < ALPHA_REF) {
    discard;
  }
  let flatAlpha = select(sampled.a * in.color.a * tint.a, 1.0, OPAQUE_ALPHA > 0.5);
  ${isTranslucent ? "if (ZERO_ALPHA_DISCARD > 0.5 && flatAlpha <= 0.001) { discard; }" : ""}
  return vec4<f32>(sampled.rgb * in.color.rgb * tint.rgb * in.light, flatAlpha);`
	}
}
${
		forceSky
			? ""
			: `

@fragment
fn fs_alpha_only(in: VsOut) {
  let sampled = textureSample(tex0, samp0, in.uv);${usePbr && isTranslucent ? "\n  let opSample = textureSample(texOpacity, samp0, in.uv).r;" : ""}
  if (in.isSky > 0.5) {
    return;
  }
  ${
		hasTerrain
			? `if (cb0.regs[33].w > 0.5) {
    let empDims = vec2<i32>(textureDimensions(texTerrainEmpty));
    if (empDims.x > 1 || empDims.y > 1) {
      let empMax = max(empDims - vec2<i32>(1), vec2<i32>(0));
      let ec = clamp(vec2<i32>(floor(in.uv * vec2<f32>(empDims) - vec2<f32>(0.5))), vec2<i32>(0), empMax);
      if (textureLoad(texTerrainEmpty, ec, 0).r > 0.5) {
        discard;
      }
    }
  }`
			: ""
	}
  if (ALPHA_REF > 0.0 && sampled.a * in.color.a * cb0.regs[4].a ${usePbr && isTranslucent ? "* opSample" : ""} < ALPHA_REF) {
    discard;
  }
}`
	}
`;
}

const DEFAULT_WGSL = buildDefaultWgsl(0);

function alignUp(value, alignment) {
	return (value + alignment - 1) & ~(alignment - 1);
}

function isBcFormat(fmtId) {
	return (fmtId >= 16 && fmtId <= 24) || fmtId === 26 || fmtId === 27;
}

function isSrgbFormat(fmtId) {
	return fmtId === 2 || fmtId === 4 || fmtId === 17 || fmtId === 19 || fmtId === 24 || fmtId === 27;
}

function getFormatBlockInfo(fmtId) {
	switch (fmtId) {
		case 7:
			return { blockW: 1, blockH: 1, blockBytes: 1 };
		case 8:
		case 9:
		case 15:
			return { blockW: 1, blockH: 1, blockBytes: 2 };
		case 5:
		case 12:
			return { blockW: 1, blockH: 1, blockBytes: 8 };
		case 6:
			return { blockW: 1, blockH: 1, blockBytes: 16 };
		case 16:
		case 17:
		case 20:
			return { blockW: 4, blockH: 4, blockBytes: 8 };
		case 18:
		case 19:
		case 21:
		case 22:
		case 23:
		case 24:
		case 26:
		case 27:
			return { blockW: 4, blockH: 4, blockBytes: 16 };
		default:
			return { blockW: 1, blockH: 1, blockBytes: 4 };
	}
}

function populateWgslPack(packMap, raw) {
	if (!raw || typeof raw !== "object") return;
	const source = raw.shaders && typeof raw.shaders === "object" ? raw.shaders : raw;
	for (const [name, entry] of Object.entries(source)) {
		if (typeof entry === "string") {
			packMap.set(name, entry);
		} else if (entry && typeof entry.wgsl === "string") {
			packMap.set(name, entry.wgsl);
		}
	}
}

function primitiveToVertexCount(topo, primCount) {
	switch (topo) {
		case "triangle-list":
			return primCount * 3;
		case "triangle-strip":
			return primCount + 2;
		case "line-list":
			return primCount * 2;
		case "line-strip":
			return primCount + 1;
		default:
			return primCount;
	}
}

function unpackRgb565(c, out, off) {
	out[off] = ((c >> 11) & 31) * 255 / 31;
	out[off + 1] = ((c >> 5) & 63) * 255 / 63;
	out[off + 2] = (c & 31) * 255 / 31;
}

function decodeBc4Channel(src, boff, outChannel) {
	const a0 = src[boff];
	const a1 = src[boff + 1];
	const lo = src[boff + 2] | (src[boff + 3] << 8) | (src[boff + 4] << 16);
	const hi = src[boff + 5] | (src[boff + 6] << 8) | (src[boff + 7] << 16);
	for (let idx = 0; idx < 16; idx++) {
		const ab = idx < 8 ? (lo >>> (idx * 3)) & 7 : (hi >>> ((idx - 8) * 3)) & 7;
		if (ab === 0) outChannel[idx] = a0;
		else if (ab === 1) outChannel[idx] = a1;
		else if (a0 > a1) outChannel[idx] = ((8 - ab) * a0 + (ab - 1) * a1) / 7;
		else if (ab === 6) outChannel[idx] = 0;
		else if (ab === 7) outChannel[idx] = 255;
		else outChannel[idx] = ((6 - ab) * a0 + (ab - 1) * a1) / 5;
	}
}

/**
 * Software BC1 (DXT1), BC2 (DXT3), BC3 (DXT5), BC4 (ATI1, 8-byte blocks), and BC5 (ATI2N, 16-byte blocks)
 * to RGBA8 transcoder for GPUs lacking `texture-compression-bc` or non-4x4 base textures.
 */
function transcodeBcToRgba8(fmtId, src, width, height) {
	const out = new Uint8Array(width * height * 4);
	const bw = Math.max(1, (width + 3) >> 2);
	const bh = Math.max(1, (height + 3) >> 2);
	const isBc1 = fmtId === 16 || fmtId === 17;
	const isBc2 = fmtId === 26 || fmtId === 27;
	const isBc3 = fmtId === 18 || fmtId === 19;
	const isBc4 = fmtId === 20;
	const isBc5 = fmtId === 21;

	/* Neutral grey fallback for unsupported BC6H/BC7 on non-BC mobile GPUs */
	if (!isBc1 && !isBc2 && !isBc3 && !isBc4 && !isBc5) {
		for (let i = 0; i < out.length; i += 4) {
			out[i] = 128;
			out[i + 1] = 128;
			out[i + 2] = 128;
			out[i + 3] = 255;
		}
		return out;
	}

	const blockBytes = isBc1 || isBc4 ? 8 : 16;
	const dv = new DataView(src.buffer, src.byteOffset, src.byteLength);
	const pal = new Uint8Array(16);
	const ch0 = new Uint8Array(16);
	const ch1 = new Uint8Array(16);

	for (let by = 0; by < bh; by++) {
		for (let bx = 0; bx < bw; bx++) {
			const boff = (by * bw + bx) * blockBytes;
			if (boff + blockBytes > src.byteLength) continue;

			if (isBc4 || isBc5) {
				decodeBc4Channel(src, boff, ch0);
				if (isBc5) decodeBc4Channel(src, boff + 8, ch1);
				for (let py = 0; py < 4; py++) {
					const y = by * 4 + py;
					if (y >= height) continue;
					for (let px = 0; px < 4; px++) {
						const x = bx * 4 + px;
						if (x >= width) continue;
						const idx = py * 4 + px;
						const dst = (y * width + x) * 4;
						out[dst] = ch0[idx];
						out[dst + 1] = isBc5 ? ch1[idx] : ch0[idx];
						out[dst + 2] = isBc5 ? 255 : ch0[idx];
						out[dst + 3] = 255;
					}
				}
				continue;
			}

			const colorOff = isBc2 || isBc3 ? boff + 8 : boff;
			const c0 = dv.getUint16(colorOff, true);
			const c1 = dv.getUint16(colorOff + 2, true);
			const bits = dv.getUint32(colorOff + 4, true);

			unpackRgb565(c0, pal, 0);
			pal[3] = 255;
			unpackRgb565(c1, pal, 4);
			pal[7] = 255;

			if (!isBc1 || c0 > c1) {
				for (let k = 0; k < 3; k++) {
					pal[8 + k] = (2 * pal[k] + pal[4 + k]) / 3;
					pal[12 + k] = (pal[k] + 2 * pal[4 + k]) / 3;
				}
				pal[11] = 255;
				pal[15] = 255;
			} else {
				for (let k = 0; k < 3; k++) {
					pal[8 + k] = (pal[k] + pal[4 + k]) >> 1;
					pal[12 + k] = 0;
				}
				pal[11] = 255;
				pal[15] = 0;
			}

			if (isBc2) {
				for (let i = 0; i < 8; i++) {
					const b = src[boff + i];
					ch0[i * 2] = (b & 0xf) * 17;
					ch0[i * 2 + 1] = (b >> 4) * 17;
				}
			} else if (isBc3) {
				decodeBc4Channel(src, boff, ch0);
			}

			for (let py = 0; py < 4; py++) {
				const y = by * 4 + py;
				if (y >= height) continue;
				for (let px = 0; px < 4; px++) {
					const x = bx * 4 + px;
					if (x >= width) continue;
					const idx = py * 4 + px;
					const ci = ((bits >>> (idx * 2)) & 3) * 4;
					const dst = (y * width + x) * 4;
					out[dst] = pal[ci];
					out[dst + 1] = pal[ci + 1];
					out[dst + 2] = pal[ci + 2];
					out[dst + 3] = isBc2 || isBc3 ? ch0[idx] : pal[ci + 3];
				}
			}
		}
	}
	return out;
}

function isFloat32Format(gpuFmt) {
	return gpuFmt === "r32float" || gpuFmt === "rg32float" || gpuFmt === "rgba32float";
}

function isMipGenAllowlistedFormat(gpuFmt) {
	return (
		gpuFmt === "rgba8unorm" ||
		gpuFmt === "bgra8unorm" ||
		gpuFmt === "rgba8unorm-srgb" ||
		gpuFmt === "bgra8unorm-srgb"
	);
}

/* Empirically hit default WGSL variants across PostFX, sky, terrain, and PBR meshes (both sRGB and HDR non-sRGB targets) */
const PREWARM_VARIANT_MASKS = [
	8192,
	2,
	6,
	8,
	131,
	387,
	16515,
	16771,
	3715,
	3971,
	20099,
	20355,
	135,
	391,
	16519,
	16775,
	32898,
	33154,
	49282,
	49538,
	65666,
];

function getAttachmentView(texEntry, mip, slice) {
	const clampedMip = Math.max(0, Math.min(mip | 0, (texEntry.mipLevels || 1) - 1));
	const clampedSlice = Math.max(0, Math.min(slice | 0, (texEntry.layers || 1) - 1));
	const key = `${clampedMip}:${clampedSlice}`;
	let view = texEntry.attViews.get(key);
	if (!view) {
		view = texEntry.tex.createView({
			dimension: "2d",
			baseMipLevel: clampedMip,
			mipLevelCount: 1,
			baseArrayLayer: clampedSlice,
			arrayLayerCount: 1,
		});
		texEntry.attViews.set(key, view);
	}
	return {
		view,
		width: Math.max(1, texEntry.width >> clampedMip),
		height: Math.max(1, texEntry.height >> clampedMip),
	};
}

export function createBeamngWebGpuHost({ onFirstFrame, onLog, shaderPack, shadersUrl, statsSab, debugScopes, lowRam } = {}) {
	const isLowRam = (() => {
		if (typeof lowRam === "boolean") return lowRam;
		const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
		const mem = typeof navigator !== "undefined" && typeof navigator.deviceMemory === "number" ? navigator.deviceMemory : 0;
		return (mem > 0 && mem <= 4) || (mem === 0 && /CrOS/i.test(ua));
	})();
	const maxDpr = isLowRam ? 0.75 : 2;
	const statsU32 = statsSab ? new Uint32Array(statsSab, 0, 16) : null;
	const statsF64 = statsSab ? new Float64Array(statsSab, 64, 8) : null;
	const uniformDynOff = new Uint32Array(1);
	let lastPresentPerfMs = 0;
	let emaExecUs = 0;
	let canvas = null;
	let fs = null;
	let adapter = null;
	let device = null;
	let deviceInitPromise = null;
	let context = null;
	let swapFormat = "bgra8unorm";
	let hasBC = false;
	let hasDepthClipControl = false;
	let width = 1280;
	let height = 720;

	/* Persistent offscreen backbuffer copied to swapchain only on OP.PRESENT */
	let frameColorTex = null;
	let frameColorView = null;
	let depthTex = null;
	let depthView = null;
	let firstPresented = false;
	let disposed = false;

	const STAGING_SIZE = isLowRam ? 8 << 20 : 20 << 20;
	const UNIFORM_RING_SIZE = isLowRam ? 4 << 20 : 16 << 20;
	const UNIFORM_SLOT_BYTES = 1024;
	const MIN_CB_BYTES = 34 * 16;
	let stagingBuffer = null;
	let uniformRing = null;
	let uniformBindGroupLayout = null;
	let uniformBindGroup = null;
	let texBindGroupLayout = null;
	let blitBindGroupLayout = null;
	let defaultSampler = null;
	let terrainSampler = null;
	let fallbackTex = null;
	let fallbackTexView = null;
	let fallbackBlackTex = null;
	let fallbackBlackView = null;
	let fallbackRoughTex = null;
	let fallbackRoughView = null;
	let fallbackZeroTex = null;
	let fallbackZeroView = null;
	let fallbackFlatNormalTex = null;
	let fallbackFlatNormalView = null;
	let fallbackTerrainArrTex = null;
	let fallbackTerrainArrView = null;
	let fallbackTerrainParamsBuf = null;
	let fallbackTexBindGroup = null;
	let defaultShader = null;
	let texGenCounter = 1;
	const pbrBindGroupCache = new Map();
	const PBR_BG_CACHE_MAX = isLowRam ? 512 : 2048;
	let lastPbrCacheValid = false;
	let lastPbrBg = null;
	const lastPbrGens = new Int32Array(16);
	function clearLastPbrCache() {
		lastPbrCacheValid = false;
		lastPbrBg = null;
	}

	const TERRAIN_ATLAS_DIM = isLowRam ? 512 : 1024;
	const TERRAIN_ATLAS_MIPS = isLowRam ? 10 : 11;
	const TERRAIN_ATLAS_MAX_SLICES = 64;
	const TERRAIN_ATLAS_SLICE_BYTES = (() => {
		let sum = 0;
		for (let m = 0; m < TERRAIN_ATLAS_MIPS; m++) sum += (TERRAIN_ATLAS_DIM >> m) * (TERRAIN_ATLAS_DIM >> m) * 4;
		return sum;
	})();
	const TERRAIN_PARAMS_BYTES = 16 + 16 * 64;
	const TERRAIN_PARAMS_CACHE_MAX = 128;
	let terrainAtlasTex = null;
	let terrainAtlasView = null;
	let terrainAtlasCap = 0;
	let terrainAtlasGen = 1;
	let terrainNextSlice = 0;
	const terrainFreeSlices = [];
	const terrainSliceMap = new Map();
	let terrainBlitBgl = null;
	let terrainBlitPipelineUnorm = null;
	let terrainBlitPipelineSrgb = null;
	let terrainDownsamplePipeline = null;
	let terrainDownsampleSampler = null;
	const terrainParamsCache = new Map();
	let terrainParamsIdCounter = 1;
	let currentTerrainLayers = { layerCount: 0, layerSize: 0, layers: [] };
	let hasPendingTerrainCopy = false;

	const buffers = new Map();
	const textures = new Map();
	const knownShadowDepthTexIds = new Set();
	let lastShadowDepthTexId = 0;
	let lastShadowDepthTexGen = 0;
	let deviceGen = 0;
	let lastPacketEpoch = 0;
	let epochJumpWarnCount = 0;
	const sharedDepthTexes = new Map();
	const targets = new Map();
	const shaders = new Map();
	const defaultVariants = new Map();
	const familyShaders = new Map();
	const missingShaderFamilies = new Set();
	const terrainDiagnosticKeys = new Set();
	const renderDiagnosticsEnabled = typeof location === "object" && new URLSearchParams(location.search).get("render_diagnostics") === "1";
	function terrainDiagnostic(key, data) {
		if (!renderDiagnosticsEnabled || terrainDiagnosticKeys.has(key) || terrainDiagnosticKeys.size >= 64) return;
		terrainDiagnosticKeys.add(key);
		void fetch("/__beamng-render-diagnostic", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)}).catch(()=>{});
	}
	const terrainReadbacks = new Map();
	const stateBlocks = new Map();
	const vertexDecls = new Map();
	const vdeclAttrCache = new Map();
	const vdeclFilteredAttrCache = new Map();
	const pipelines = new Map();
	let lastPipeKey = "";
	let lastPipe = null;
	let lastPipeFastValid = false;
	const lastPipeFast = {
		shaderId: 0,
		stateBlockId: 0,
		vdeclId: 0,
		vbStride: 0,
		topoKey: "",
		colorFormatsKey: "",
		hasNonSrgbColor: false,
		hasColor: false,
		depthFormat: "",
		sampleCount: 0,
		indexFormat: "",
		is3dGeom: false,
		paletteUseUv1: false,
		albedoIsSrgb: false,
		hasNormalMap: false,
		normalIsDxtnm: false,
		emissiveIsSrgb: false,
		hasShadowMap: false,
		unclippedDepth: false,
		hasTerrainHeight: false,
		shaderAlphaTest: false,
		learnedAlphaRef: 0,
		isVehicleFlex: false,
		clearZBit: 0,
	};
	function invalidatePipelineCache() {
		lastPipeKey = "";
		lastPipe = null;
		lastPipeFastValid = false;
	}
	const UNALIGNED_STAGING_SIZE = 2 * 1024 * 1024;
	let unalignedStagingBuf = null;
	let unalignedStagingCursor = 0;
	const unalignedStagingShadow = new Uint8Array(UNALIGNED_STAGING_SIZE);
	let uniformShadow = new Uint8Array(2 << 20);
	function ensureUniformShadow(needed) {
		if (uniformShadow.byteLength >= needed) return;
		let nextCap = uniformShadow.byteLength;
		while (nextCap < needed && nextCap < UNIFORM_RING_SIZE) nextCap = Math.min(UNIFORM_RING_SIZE, nextCap * 2);
		const grown = new Uint8Array(nextCap);
		grown.set(uniformShadow, 0);
		uniformShadow = grown;
	}
	const STAGING_MAX_SPANS = 1024;
	const stagingSpanStarts = new Uint32Array(STAGING_MAX_SPANS);
	const stagingSpanEnds = new Uint32Array(STAGING_MAX_SPANS);
	let sabWriteDirect = false;
	let sabTexDirect = false;
	let sabCopyScratch = new Uint8Array(0);
	const shaderTextDecoder = new TextDecoder();
	const bgpuDebugScopes =
		typeof debugScopes === "boolean"
			? debugScopes
			: typeof location !== "undefined" && new URLSearchParams(location.search).get("bgpu_debug") === "1";
	let errorScopeArmedUntil = 64;
	let uncapturedErrLogged = 0;
	function ensureSabCopyScratch(len) {
		if (sabCopyScratch.byteLength < len) {
			let cap = Math.max(4096, sabCopyScratch.byteLength || 4096);
			while (cap < len) cap *= 2;
			sabCopyScratch = new Uint8Array(cap);
		}
		return sabCopyScratch;
	}
	function writeBufferSafe(dstBuf, dstOff, view, byteOff, byteLen) {
		if (sabWriteDirect || typeof SharedArrayBuffer === "undefined" || !(view.buffer instanceof SharedArrayBuffer)) {
			device.queue.writeBuffer(dstBuf, dstOff, view, byteOff, byteLen);
			return;
		}
		const scratch = ensureSabCopyScratch(byteLen);
		scratch.set(byteOff === 0 && byteLen === view.byteLength ? view : view.subarray(byteOff, byteOff + byteLen), 0);
		device.queue.writeBuffer(dstBuf, dstOff, scratch, 0, byteLen);
	}
	function writeTextureSafe(dst, src, layout, size) {
		if (sabTexDirect || typeof SharedArrayBuffer === "undefined" || !(src.buffer instanceof SharedArrayBuffer)) {
			device.queue.writeTexture(dst, src, layout, size);
			return;
		}
		const scratch = ensureSabCopyScratch(src.byteLength);
		scratch.set(src, 0);
		device.queue.writeTexture(dst, scratch.subarray(0, src.byteLength), layout, size);
	}
	const blitPipelines = new Map();
	let blitShaderMod = null;
	let mipGenSampler = null;
	let prewarmTimer = null;
	let vehicleDeformModule = null;
	const vehicleDeformPipelines = new Map();
	const vehicleDeformBindGroups = new Map();
	let frameColorBindGroup = null;
	const samplerCache = new Map();
	const wgslPack = new Map();
	populateWgslPack(wgslPack, shaderPack);

	let observedW = 0;
	let observedH = 0;
	let layoutFollowsBacking = false;
	let layoutWarned = false;
	let presentMismatchWarned = false;
	let resizeObserver = null;
	let resizeTimer = null;

	const stats = {
		frames: 0,
		flushes: 0,
		draws: 0,
		clears: 0,
		dispatches: 0,
		validationErrors: 0,
		bufferBytes: 0,
		textureBytes: 0,
		lastFence: 0,
		wbCalls: 0,
		wbBytes: 0,
		wbStagingCalls: 0,
		wbStagingBytes: 0,
		wbStagingSpans: 0,
		wbStagingOverflows: 0,
		wbUniformCalls: 0,
		wbUniformBytes: 0,
		wbUnalignedCalls: 0,
		wbUnalignedBytes: 0,
		wbOtherCalls: 0,
		wbOtherBytes: 0,
	};
	function syncSharedStats(presentedNow, execUs) {
		if (execUs > 0) {
			emaExecUs = emaExecUs === 0 ? execUs : emaExecUs * 0.9 + execUs * 0.1;
		}
		if (!statsU32 || !statsF64) return;
		if (presentedNow) {
			const now = performance.timeOrigin + performance.now();
			const dt = lastPresentPerfMs > 0 ? now - lastPresentPerfMs : 0;
			lastPresentPerfMs = now;
			statsF64[0] = now;
			statsF64[1] = dt;
		}
		statsF64[2] = stats.wbBytes;
		statsF64[3] = stats.wbStagingBytes;
		statsF64[4] = stats.wbUniformBytes;
		statsF64[5] = stats.wbUnalignedBytes;
		statsF64[6] = stats.wbOtherBytes;
		statsF64[7] = emaExecUs;
		statsU32[1] = stats.draws >>> 0;
		statsU32[2] = stats.flushes >>> 0;
		statsU32[3] = stats.validationErrors >>> 0;
		statsU32[4] = stats.wbCalls >>> 0;
		statsU32[5] = Math.round(stats.wbStagingBytes / 1024) >>> 0;
		statsU32[6] = Math.round(stats.wbUniformBytes / 1024) >>> 0;
		statsU32[7] = Math.round(stats.wbUnalignedBytes / 1024) >>> 0;
		statsU32[8] = Math.round(stats.wbOtherBytes / 1024) >>> 0;
		statsU32[9] = stats.wbStagingOverflows >>> 0;
		statsU32[10] = stats.wbStagingSpans >>> 0;
		statsU32[11] = stats.wbStagingCalls >>> 0;
		Atomics.store(statsU32, 0, stats.frames >>> 0);
	}

	/* Persistent cross-packet pipeline state (N2, A6): preserved across frames for dirty-driven C hooks */
	let activeTargetId = 0;
	let pendingClear = null;
	const depthClearZ = new Map();
	let boundShaderId = 0;
	let boundStateBlockId = 0;
	let boundVdeclId = 0;
	let boundVbId = 0;
	let boundVbOffset = 0;
	let boundVbStride = 32;
	const boundStreams = new Map();
	let boundIbId = 0;
	let boundIbOffset = 0;
	let boundIbFormat = "uint16";
	const boundTexIds = new Uint32Array(32);
	let boundTexMask = 0;
	let matCache3d = null;
	let matCache2d = null;
	let matCachePostFx = null;
	let frameColorHas3d = false;
	let uniformOffset = 0;
	let uniformCursor = 0;
	let latestCbAlphaTest = false;
	let viewport = [0, 0, width, height];
	let scissor = [0, 0, width, height];

	function getDepthClearKey(targetId, w = width, h = height) {
		if (targetId === 0) return `def:${w}x${h}`;
		const t = targets.get(targetId);
		const dId = t?.depthAttachment?.texId ?? 0;
		if (dId === 0xfffffffe) return `def:${w}x${h}`;
		if (dId) {
			const dt = textures.get(dId);
			return dt ? `tex:${dt.gen}` : `id:${dId}`;
		}
		return `tgt:${targetId}`;
	}

	function resetBoundState() {
		activeTargetId = 0;
		pendingClear = null;
		depthClearZ.clear();
		boundShaderId = 0;
		boundStateBlockId = 0;
		boundVdeclId = 0;
		boundVbId = 0;
		boundVbOffset = 0;
		boundVbStride = 32;
		boundStreams.clear();
		boundIbId = 0;
		boundIbOffset = 0;
		boundIbFormat = "uint16";
		boundTexIds.fill(0);
		boundTexMask = 0;
		matCache3d = null;
		matCache2d = null;
		matCachePostFx = null;
		lastShadowDepthTexId = 0;
		frameColorHas3d = false;
		uniformOffset = 0;
		uniformCursor = 0;
		latestCbAlphaTest = false;
		viewport = [0, 0, width, height];
		scissor = [0, 0, width, height];
	}

	function clampObservedSize(rawW, rawH) {
		if (!(rawW >= 64 && rawH >= 64)) return null;
		// Match the engine's boot backbuffer. The local UI scales separately.
		if (isLowRam) return [1280,720];
		let cw = Math.round(rawW);
		let ch = Math.round(rawH);
		const maxAxis = Math.max(cw, ch);
		if (maxAxis > 4096) {
			const scale = 4096 / maxAxis;
			cw = Math.max(64, Math.round(cw * scale));
			ch = Math.max(64, Math.round(ch * scale));
		}
		return [cw, ch];
	}

	function readCanvasDisplaySize(el, entry) {
		if (!el || layoutFollowsBacking) return;
		const dpBox = entry?.devicePixelContentBoxSize?.[0];
		const cssRect = entry?.contentRect ?? el.getBoundingClientRect?.();
		if (dpBox && dpBox.inlineSize >= 64 && dpBox.blockSize >= 64) {
			let rawW = dpBox.inlineSize;
			let rawH = dpBox.blockSize;
			if (cssRect && cssRect.width >= 64 && cssRect.height >= 64) {
				rawW = Math.min(rawW, cssRect.width * maxDpr);
				rawH = Math.min(rawH, cssRect.height * maxDpr);
			}
			const clamped = clampObservedSize(rawW, rawH);
			if (clamped) {
				observedW = clamped[0];
				observedH = clamped[1];
			}
			return;
		}
		if (!cssRect || cssRect.width < 64 || cssRect.height < 64) return;
		const dpr = Math.min(maxDpr, (typeof window === "object" && Number(window.devicePixelRatio)) || 1);
		const clamped = clampObservedSize(cssRect.width * dpr, cssRect.height * dpr);
		if (clamped) {
			observedW = clamped[0];
			observedH = clamped[1];
		}
	}

	function detachResizeObserver() {
		if (resizeTimer !== null) {
			clearTimeout(resizeTimer);
			resizeTimer = null;
		}
		if (resizeObserver) {
			try {
				resizeObserver.disconnect();
			} catch {}
			resizeObserver = null;
		}
	}

	function setHostContext(ctx) {
		if (ctx?.fs) fs = ctx.fs;
		if (ctx?.canvas && ctx.canvas !== canvas) {
			detachResizeObserver();
			canvas = ctx.canvas;
			observedW = 0;
			observedH = 0;
			layoutFollowsBacking = false;
			layoutWarned = false;
			readCanvasDisplaySize(canvas, null);
			if (typeof ResizeObserver === "function" && typeof Element === "function" && canvas instanceof Element) {
				const targetEl = canvas;
				resizeObserver = new ResizeObserver((entries) => {
					const entry = entries[entries.length - 1] ?? null;
					if (resizeTimer !== null) clearTimeout(resizeTimer);
					resizeTimer = setTimeout(() => {
						resizeTimer = null;
						if (!disposed && canvas === targetEl) {
							readCanvasDisplaySize(targetEl, entry);
						}
					}, 100);
				});
				try {
					resizeObserver.observe(targetEl, { box: "device-pixel-content-box" });
				} catch {
					try {
						resizeObserver.observe(targetEl);
					} catch {}
				}
			}
			/* Start adapter/device initialization and async variant pre-warming at boot */
			initDevice().catch(() => {});
		}
	}

	function getCanvas() {
		return canvas;
	}

	function setObservedSize(w, h) {
		if (w > 0 && h > 0) {
			const clamped = clampObservedSize(w, h);
			if (clamped) {
				observedW = clamped[0];
				observedH = clamped[1];
			}
		} else {
			observedW = 0;
			observedH = 0;
		}
	}

	function cancelPrewarm() {
		if (prewarmTimer !== null) {
			clearTimeout(prewarmTimer);
			prewarmTimer = null;
		}
	}

	function clearAllGpuResources() {
		cancelPrewarm();
		resetBoundState();
		for (const b of buffers.values()) b.buf?.destroy();
		for (const t of textures.values()) t.tex?.destroy();
		for (const d of sharedDepthTexes.values()) d.tex?.destroy();
		buffers.clear();
		textures.clear();
		knownShadowDepthTexIds.clear();
		sharedDepthTexes.clear();
		targets.clear();
		shaders.clear();
		defaultVariants.clear();
		familyShaders.clear();
		stateBlocks.clear();
		vertexDecls.clear();
		vdeclAttrCache.clear();
		vdeclFilteredAttrCache.clear();
		pipelines.clear();
		invalidatePipelineCache();
		if (unalignedStagingBuf) {
			try {
				unalignedStagingBuf.destroy();
			} catch {}
			unalignedStagingBuf = null;
		}
		unalignedStagingCursor = 0;
		blitPipelines.clear();
		blitShaderMod = null;
		mipGenSampler = null;
		vehicleDeformPipelines.clear();
		vehicleDeformBindGroups.clear();
		vehicleDeformModule = null;
		frameColorBindGroup = null;
		pbrBindGroupCache.clear();
		clearLastPbrCache();
		uniformShadow.fill(0);
		samplerCache.clear();
		for (const tp of terrainParamsCache.values()) tp.buf?.destroy();
		terrainParamsCache.clear();
		terrainAtlasTex?.destroy();
		terrainAtlasTex = null;
		terrainAtlasView = null;
		terrainAtlasCap = 0;
		terrainNextSlice = 0;
		terrainFreeSlices.length = 0;
		terrainSliceMap.clear();
		hasPendingTerrainCopy = false;
		terrainBlitBgl = null;
		terrainBlitPipelineUnorm = null;
		terrainBlitPipelineSrgb = null;
		terrainDownsamplePipeline = null;
		terrainDownsampleSampler = null;
		terrainSampler = null;
		fallbackTerrainArrTex?.destroy();
		fallbackTerrainArrTex = null;
		fallbackTerrainArrView = null;
		fallbackTerrainParamsBuf?.destroy();
		fallbackTerrainParamsBuf = null;
		frameColorTex?.destroy();
		depthTex?.destroy();
		stagingBuffer?.destroy();
		uniformRing?.destroy();
		fallbackTex?.destroy();
		fallbackBlackTex?.destroy();
		fallbackRoughTex?.destroy();
		fallbackZeroTex?.destroy();
		fallbackFlatNormalTex?.destroy();
		frameColorTex = null;
		frameColorView = null;
		depthTex = null;
		depthView = null;
		stagingBuffer = null;
		uniformRing = null;
		texBindGroupLayout = null;
		blitBindGroupLayout = null;
		fallbackTex = null;
		fallbackTexView = null;
		fallbackBlackTex = null;
		fallbackBlackView = null;
		fallbackRoughTex = null;
		fallbackRoughView = null;
		fallbackZeroTex = null;
		fallbackZeroView = null;
		fallbackFlatNormalTex = null;
		fallbackFlatNormalView = null;
		fallbackTexBindGroup = null;
		stats.bufferBytes = 0;
		stats.textureBytes = 0;
	}

	function recreateOffscreenTargets(w, h, deferred) {
		if (frameColorTex) {
			if (deferred) deferred.push(frameColorTex);
			else frameColorTex.destroy();
			stats.textureBytes = Math.max(0, stats.textureBytes - width * height * 4);
		}
		if (depthTex) {
			if (deferred) deferred.push(depthTex);
			else depthTex.destroy();
			stats.textureBytes = Math.max(0, stats.textureBytes - width * height * 4);
		}
		frameColorTex = device.createTexture({
			label: "frameColorTex",
			size: [w, h, 1],
			format: swapFormat,
			usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING,
		});
		frameColorView = frameColorTex.createView();
		frameColorBindGroup = null;
		depthTex = device.createTexture({
			label: "frameDepthTex",
			size: [w, h, 1],
			format: "depth24plus-stencil8",
			usage: GPUTextureUsage.RENDER_ATTACHMENT,
		});
		depthView = depthTex.createView();
		stats.textureBytes += w * h * 8;
	}

	function configureSwapchain(w, h, deferred) {
		const maxDim = device?.limits?.maxTextureDimension2D || 8192;
		const nextW = Math.min(maxDim, Math.max(1, w | 0));
		const nextH = Math.min(maxDim, Math.max(1, h | 0));
		if (!canvas || !device) {
			width = nextW;
			height = nextH;
			return;
		}
		if (
			context &&
			frameColorTex &&
			width === nextW &&
			height === nextH &&
			canvas.width === nextW &&
			canvas.height === nextH
		) {
			return;
		}
		if (canvas.width !== nextW || canvas.height !== nextH) {
			const before = typeof canvas.getBoundingClientRect === "function" ? canvas.getBoundingClientRect() : null;
			canvas.width = nextW;
			canvas.height = nextH;
			if (before && before.width > 0 && before.height > 0 && typeof canvas.getBoundingClientRect === "function") {
				const after = canvas.getBoundingClientRect();
				if (Math.abs(after.width - before.width) > 1 || Math.abs(after.height - before.height) > 1) {
					layoutFollowsBacking = true;
					observedW = 0;
					observedH = 0;
					if (!layoutWarned) {
						layoutWarned = true;
						onLog?.("[beamng-webgpu] Canvas CSS size tracks backing store, disabling observed resize telemetry\n");
					}
				}
			}
		}
		if (!context) {
			context = canvas.getContext("webgpu");
		}
		if (!context) return;
		context.configure({
			device,
			format: swapFormat,
			alphaMode: "opaque",
			usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_DST | GPUTextureUsage.COPY_SRC,
		});
		recreateOffscreenTargets(nextW, nextH, deferred);
		width = nextW;
		height = nextH;
	}

	async function initDevice() {
		if (device) return device;
		if (deviceInitPromise) return deviceInitPromise;
		deviceInitPromise = (async () => {
			if (!navigator.gpu) throw new Error("WebGPU is unavailable in this browser");
			adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
			if (!adapter) throw new Error("Failed to acquire WebGPU adapter");

			hasBC = adapter.features.has("texture-compression-bc");
			hasDepthClipControl = adapter.features.has("depth-clip-control");
			const requiredFeatures = [];
			if (hasBC) requiredFeatures.push("texture-compression-bc");
			if (hasDepthClipControl) requiredFeatures.push("depth-clip-control");
			const requiredLimits = {};
			if (adapter.limits && adapter.limits.maxTextureDimension2D > 8192) {
				requiredLimits.maxTextureDimension2D = Math.min(16384, adapter.limits.maxTextureDimension2D);
			}
			const nextDevice = await adapter.requestDevice({ requiredFeatures, requiredLimits });
			if (disposed) {
				nextDevice.destroy();
				return null;
			}
			swapFormat = navigator.gpu.getPreferredCanvasFormat();

			nextDevice.lost.then((info) => {
				if (disposed) return;
				onLog?.(`[beamng-webgpu] WebGPU device lost: ${info.message || info.reason}\n`);
				deviceGen++;
				clearAllGpuResources();
				device = null;
				deviceInitPromise = null;
				context = null;
			});

			nextDevice.addEventListener?.("uncapturederror", (ev) => {
				if (disposed) return;
				stats.validationErrors++;
				errorScopeArmedUntil = Math.max(errorScopeArmedUntil, stats.flushes + 32);
				if (uncapturedErrLogged < 16) {
					uncapturedErrLogged++;
					if (renderDiagnosticsEnabled) terrainDiagnostic("gpu-"+uncapturedErrLogged,{event:"gpu-error",message:ev.error.message.slice(0,1800)});
					onLog?.(`[beamng-webgpu] WebGPU uncaptured error: ${ev?.error?.message ?? String(ev?.error ?? ev)}\n`);
				}
			});

			stagingBuffer = nextDevice.createBuffer({
				size: STAGING_SIZE,
				usage: GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
			});
			unalignedStagingBuf = nextDevice.createBuffer({
				size: UNALIGNED_STAGING_SIZE,
				usage: GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
			});
			unalignedStagingCursor = 0;
			sabWriteDirect = false;
			sabTexDirect = false;
			if (typeof SharedArrayBuffer !== "undefined") {
				const probeSab = new SharedArrayBuffer(4);
				const probeView = new Uint8Array(probeSab);
				try {
					nextDevice.queue.writeBuffer(stagingBuffer, 0, probeView, 0, 4);
					sabWriteDirect = true;
				} catch {
					sabWriteDirect = false;
				}
				let probeTex = null;
				try {
					probeTex = nextDevice.createTexture({
						size: [1, 1, 1],
						format: "rgba8unorm",
						usage: GPUTextureUsage.COPY_DST,
					});
					nextDevice.queue.writeTexture({ texture: probeTex }, probeView, { bytesPerRow: 4 }, [1, 1, 1]);
					sabTexDirect = true;
				} catch {
					sabTexDirect = false;
				} finally {
					probeTex?.destroy();
				}
			}
			uniformRing = nextDevice.createBuffer({
				size: UNIFORM_RING_SIZE,
				usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
			});
			/* Initialize slot 0 with identity MVP, white tint, identity world, and zeroed eye/palette/fog/sun/pssm/terrain regs */
			const initCb = new Float32Array(136);
			initCb[0] = 1;
			initCb[5] = 1;
			initCb[10] = 1;
			initCb[15] = 1;
			initCb[16] = 1;
			initCb[17] = 1;
			initCb[18] = 1;
			initCb[19] = 1;
			initCb[20] = 1;
			initCb[25] = 1;
			initCb[30] = 1;
			for (let k = 36; k < 48; k++) initCb[k] = 1;
			uniformShadow.fill(0);
			uniformShadow.set(new Uint8Array(initCb.buffer, initCb.byteOffset, initCb.byteLength), 0);
			nextDevice.queue.writeBuffer(uniformRing, 0, initCb);
			uniformBindGroupLayout = nextDevice.createBindGroupLayout({
				entries: [
					{
						binding: 0,
						visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
						buffer: { type: "uniform", hasDynamicOffset: true, minBindingSize: UNIFORM_SLOT_BYTES },
					},
				],
			});
			uniformBindGroup = nextDevice.createBindGroup({
				layout: uniformBindGroupLayout,
				entries: [
					{
						binding: 0,
						resource: { buffer: uniformRing, offset: 0, size: UNIFORM_SLOT_BYTES },
					},
				],
			});

			blitBindGroupLayout = nextDevice.createBindGroupLayout({
				entries: [
					{ binding: 0, visibility: GPUShaderStage.FRAGMENT, sampler: { type: "filtering" } },
					{ binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
				],
			});
			texBindGroupLayout = nextDevice.createBindGroupLayout({
				entries: [
					{ binding: 0, visibility: GPUShaderStage.FRAGMENT, sampler: { type: "filtering" } },
					{ binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
					{ binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
					{ binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
					{ binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
					{ binding: 5, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
					{ binding: 6, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
					{ binding: 7, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
					{ binding: 8, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
					{ binding: 9, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
					{ binding: 10, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "unfilterable-float" } },
					{ binding: 11, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, texture: { sampleType: "unfilterable-float" } },
					{ binding: 12, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, texture: { sampleType: "unfilterable-float" } },
					{ binding: 13, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "unfilterable-float" } },
					{ binding: 14, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float", viewDimension: "2d-array" } },
					{ binding: 15, visibility: GPUShaderStage.FRAGMENT, sampler: { type: "filtering" } },
					{ binding: 16, visibility: GPUShaderStage.FRAGMENT, buffer: { type: "uniform" } },
				],
			});
			defaultSampler = nextDevice.createSampler({
				magFilter: "linear",
				minFilter: "linear",
				mipmapFilter: "linear",
				addressModeU: "repeat",
				addressModeV: "repeat",
			});
			terrainSampler = nextDevice.createSampler({
				magFilter: "linear",
				minFilter: "linear",
				mipmapFilter: "linear",
				addressModeU: "repeat",
				addressModeV: "repeat",
				maxAnisotropy: 4,
			});
			const makeSolidTex = (r, g, b, a) => {
				const t = nextDevice.createTexture({
					size: [1, 1, 1],
					format: "rgba8unorm",
					usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
				});
				nextDevice.queue.writeTexture(
					{ texture: t },
					new Uint8Array([r, g, b, a]),
					{ bytesPerRow: 4, rowsPerImage: 1 },
					[1, 1, 1],
				);
				return { tex: t, view: t.createView() };
			};
			({ tex: fallbackTex, view: fallbackTexView } = makeSolidTex(255, 255, 255, 255));
			({ tex: fallbackBlackTex, view: fallbackBlackView } = makeSolidTex(0, 0, 0, 255));
			({ tex: fallbackRoughTex, view: fallbackRoughView } = makeSolidTex(140, 140, 140, 255));
			({ tex: fallbackZeroTex, view: fallbackZeroView } = makeSolidTex(0, 0, 0, 0));
			({ tex: fallbackFlatNormalTex, view: fallbackFlatNormalView } = makeSolidTex(128, 128, 255, 255));
			fallbackTerrainArrTex = nextDevice.createTexture({
				size: [1, 1, 1],
				format: "rgba8unorm",
				usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
			});
			nextDevice.queue.writeTexture(
				{ texture: fallbackTerrainArrTex },
				new Uint8Array([128, 128, 128, 255]),
				{ bytesPerRow: 4, rowsPerImage: 1 },
				[1, 1, 1],
			);
			fallbackTerrainArrView = fallbackTerrainArrTex.createView({ dimension: "2d-array", baseArrayLayer: 0, arrayLayerCount: 1 });
			fallbackTerrainParamsBuf = nextDevice.createBuffer({
				size: TERRAIN_PARAMS_BYTES,
				usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
			});
			nextDevice.queue.writeBuffer(fallbackTerrainParamsBuf, 0, new Uint32Array(TERRAIN_PARAMS_BYTES / 4));
			fallbackTexBindGroup = nextDevice.createBindGroup({
				layout: texBindGroupLayout,
				entries: [
					{ binding: 0, resource: defaultSampler },
					{ binding: 1, resource: fallbackTexView },
					{ binding: 2, resource: fallbackTexView },
					{ binding: 3, resource: fallbackRoughView },
					{ binding: 4, resource: fallbackBlackView },
					{ binding: 5, resource: fallbackBlackView },
					{ binding: 6, resource: fallbackZeroView },
					{ binding: 7, resource: fallbackTexView },
					{ binding: 8, resource: fallbackFlatNormalView },
					{ binding: 9, resource: fallbackBlackView },
					{ binding: 10, resource: fallbackZeroView },
					{ binding: 11, resource: fallbackZeroView },
					{ binding: 12, resource: fallbackZeroView },
					{ binding: 13, resource: fallbackZeroView },
					{ binding: 14, resource: fallbackTerrainArrView },
					{ binding: 15, resource: terrainSampler },
					{ binding: 16, resource: { buffer: fallbackTerrainParamsBuf } },
				],
			});

			const defaultMod = nextDevice.createShaderModule({ code: DEFAULT_WGSL });
			defaultShader = {
				id: 0,
				vsModule: defaultMod,
				fsModule: defaultMod,
				vsEntry: "vs_main",
				fsEntry: "fs_main",
				colorOutputCount: 1,
				usePbr: false,
				hasAlphaOnly: true,
			};
			shaders.set(0, defaultShader);

			/* Load canonical WGSL shader pack families keyed strictly by family name (E12, never collides with C IDs) */
			if (shadersUrl && wgslPack.size === 0 && typeof fetch === "function" && typeof location === "object") {
				try {
					const resp = await fetch(shadersUrl);
					if (resp.ok) {
						const json = await resp.json();
						populateWgslPack(wgslPack, json);
					}
				} catch {}
			}
			if (disposed) {
				nextDevice.destroy();
				return null;
			}
			for (const [family, wgsl] of wgslPack.entries()) {
				if (typeof wgsl === "string" && wgsl.includes("@vertex")) {
					const mod = nextDevice.createShaderModule({ code: wgsl });
					familyShaders.set(family, { family, vsModule: mod, fsModule: mod, vsEntry: "vs_main", fsEntry: "fs_main", colorOutputCount: 1 });
				}
			}

			device = nextDevice;
			if (canvas) configureSwapchain(width, height);
			onLog?.(`[beamng-webgpu] Ready (format=${swapFormat}, bc=${hasBC ? "native" : "transcode"})\n`);
			cancelPrewarm();
			const warmDev = nextDevice;
			let warmIdx = 0;
			const stepPrewarm = () => {
				prewarmTimer = null;
				if (disposed || device !== warmDev) return;
				const end = Math.min(PREWARM_VARIANT_MASKS.length, warmIdx + 2);
				while (warmIdx < end) {
					const mask = PREWARM_VARIANT_MASKS[warmIdx++];
					try {
						getDefaultVariant(mask);
					} catch {}
				}
				if (warmIdx < PREWARM_VARIANT_MASKS.length && !disposed && device === warmDev) {
					prewarmTimer = setTimeout(stepPrewarm, 0);
				}
			};
			if (!isLowRam) prewarmTimer = setTimeout(stepPrewarm, 0);
			return device;
		})().catch((err) => {
			deviceInitPromise = null;
			throw err;
		});
		return deviceInitPromise;
	}

	function getDefaultVariant(mask) {
		if (mask === 0) return defaultShader;
		let v = defaultVariants.get(mask);
		if (!v) {
			const mod = device.createShaderModule({ code: buildDefaultWgsl(mask) });
			v = {
				id: 0,
				vsModule: mod,
				fsModule: mod,
				vsEntry: "vs_main",
				fsEntry: "fs_main",
				colorOutputCount: 1,
				usePbr: (mask & (8 | 8192 | 65536)) === 0 && (mask & (1 | 32768)) !== 0,
				hasAlphaOnly: (mask & (8 | 8192 | 65536 | 131072)) === 0,
			};
			defaultVariants.set(mask, v);
		}
		return v;
	}

	const FALLBACK_VERTEX_ATTRS = [{ shaderLocation: 0, offset: 0, format: "float32x3" }];
	const FALLBACK_VERTEX_SIG = "0:float32x3:0";
	const FALLBACK_VERTEX_RESOLVED = { attributes: FALLBACK_VERTEX_ATTRS, variantMask: 0, attrSig: FALLBACK_VERTEX_SIG };

	function buildAttrSig(attrs) {
		let sig = "";
		for (let i = 0; i < attrs.length; i++) {
			const a = attrs[i];
			if (i > 0) sig += ";";
			sig += `${a.shaderLocation}:${a.format}:${a.offset}`;
		}
		return sig;
	}

	function resolveVertexAttributes(vdeclId, stride, useDefaultVariants) {
		if (!vdeclId) return FALLBACK_VERTEX_RESOLVED;
		const cacheKey = `${vdeclId}:${stride}:${useDefaultVariants ? 1 : 0}`;
		const cached = vdeclAttrCache.get(cacheKey);
		if (cached) return cached;
		const decl = vertexDecls.get(vdeclId);
		if (!decl || decl.length === 0) return FALLBACK_VERTEX_RESOLVED;

		const attrs = [];
		let hasPos = false;
		let variantMask = 0;
		for (const el of decl) {
			if (el.stream !== 0) continue;
			if (el.offset + el.bytes > stride) continue;
			if (el.loc === 0) {
				if (el.format !== "float32x2" && el.format !== "float32x3" && el.format !== "float32x4") continue;
				hasPos = true;
			} else if (el.loc === 1) {
				if (el.format !== "float32x3" && el.format !== "float32x4") continue;
				variantMask |= 1;
			} else if (el.loc === 2) {
				if (el.format !== "float32x2" && el.format !== "float32x3" && el.format !== "float32x4") continue;
				variantMask |= 2;
			} else if (el.loc === 3) {
				if (el.format !== "unorm8x4" && el.format !== "float32x4") continue;
				variantMask |= 4;
			} else if (el.loc === 4) {
				if (el.format !== "float32x2" && el.format !== "float32x3" && el.format !== "float32x4") continue;
				variantMask |= 16;
			} else if (el.loc === 5) {
				if (el.format !== "float32x3" && el.format !== "float32x4") continue;
				variantMask |= 512;
			} else if (el.loc === 6) {
				if (el.format !== "float32") continue;
				variantMask |= 1024;
			} else if (useDefaultVariants) {
				continue;
			}
			attrs.push({ shaderLocation: el.loc, offset: el.offset, format: el.format });
		}
		const resolved = !hasPos
			? FALLBACK_VERTEX_RESOLVED
			: { attributes: attrs, variantMask: useDefaultVariants ? variantMask : 0, attrSig: buildAttrSig(attrs) };
		if (vdeclAttrCache.size >= 512) vdeclAttrCache.clear();
		vdeclAttrCache.set(cacheKey, resolved);
		return resolved;
	}

	function resolveFilteredAttributes(vdeclId, stride, rawResolved, effectiveMask) {
		const filterBits =
			((effectiveMask & 8192) !== 0 ? 1 : 0) |
			((effectiveMask & 65536) !== 0 ? 2 : 0) |
			((effectiveMask & 2) !== 0 ? 4 : 0) |
			((effectiveMask & 16) !== 0 ? 8 : 0) |
			((effectiveMask & 512) !== 0 ? 16 : 0) |
			((effectiveMask & 1024) !== 0 ? 32 : 0);
		const fKey = `${vdeclId}:${stride}:${filterBits}`;
		const cached = vdeclFilteredAttrCache.get(fKey);
		if (cached) return cached;
		const attributes = rawResolved.attributes.filter((a) => {
			if ((effectiveMask & 8192) !== 0) return a.shaderLocation === 0;
			if ((effectiveMask & 65536) !== 0) return a.shaderLocation === 0 || (a.shaderLocation === 2 && (effectiveMask & 2) !== 0);
			if (a.shaderLocation === 4 && (effectiveMask & 16) === 0) return false;
			if (a.shaderLocation === 5 && (effectiveMask & 512) === 0) return false;
			if (a.shaderLocation === 6 && (effectiveMask & 1024) === 0) return false;
			return true;
		});
		const out = { attributes, attrSig: buildAttrSig(attributes) };
		if (vdeclFilteredAttrCache.size >= 1024) vdeclFilteredAttrCache.clear();
		vdeclFilteredAttrCache.set(fKey, out);
		return out;
	}

	function invalidateVehicleDeformBindGroupsForBuffer(bufId) {
		if (vehicleDeformBindGroups.size === 0) return;
		for (const [k, entry] of vehicleDeformBindGroups) {
			if (entry.dstId === bufId || entry.locId === bufId || entry.nodeId === bufId) {
				vehicleDeformBindGroups.delete(k);
			}
		}
	}

	/* One compute pipeline per node stride: StructuredBuffer<float3> is 3 floats a node, a padded one is 4 */
	function getVehicleDeformPipeline(nodeStrideFloats) {
		let pipe = vehicleDeformPipelines.get(nodeStrideFloats);
		if (pipe) return pipe;
		vehicleDeformModule ??= device.createShaderModule({ code: VEHICLE_DEFORM_WGSL });
		pipe = device.createComputePipeline({
			layout: "auto",
			compute: { module: vehicleDeformModule, entryPoint: "main", constants: { NODE_STRIDE: nodeStrideFloats } },
		});
		vehicleDeformPipelines.set(nodeStrideFloats, pipe);
		return pipe;
	}

	function purgePbrBindGroupsForGen(gen) {
		if (!gen) return;
		clearLastPbrCache();
		if (pbrBindGroupCache.size === 0) return;
		for (const [k, entry] of pbrBindGroupCache) {
			if (entry.gens.includes(gen)) {
				pbrBindGroupCache.delete(k);
			}
		}
	}

	function invalidateMatCache() {
		matCache3d = null;
		matCache2d = null;
		matCachePostFx = null;
	}

	function getOrCreatePipeline(
		shaderId,
		stateBlockId,
		vdeclId,
		vbStride,
		topoKey,
		colorFormats,
		colorFormatsKey,
		hasNonSrgbColor,
		hasColor,
		depthFormat,
		sampleCount,
		indexFormat,
		is3dGeom,
		paletteUseUv1,
		albedoIsSrgb,
		hasNormalMap,
		normalIsDxtnm,
		emissiveIsSrgb,
		hasShadowMap,
		unclippedDepth,
		hasTerrainHeight,
		shaderAlphaTest,
		learnedAlphaRef,
		clearZBit = 0,
		isVehicleFlex = false,
	) {
		// The terrain compositor generates the four corners directly from vertex_index.
		if (shaderId === SHADER_TERRAIN_BLEND) topoKey = "triangle-strip";
		if (
			lastPipe &&
			lastPipeFastValid &&
			lastPipeFast.shaderId === shaderId &&
			lastPipeFast.stateBlockId === stateBlockId &&
			lastPipeFast.vdeclId === vdeclId &&
			lastPipeFast.vbStride === vbStride &&
			lastPipeFast.topoKey === topoKey &&
			lastPipeFast.colorFormatsKey === colorFormatsKey &&
			lastPipeFast.hasNonSrgbColor === hasNonSrgbColor &&
			lastPipeFast.hasColor === hasColor &&
			lastPipeFast.depthFormat === depthFormat &&
			lastPipeFast.sampleCount === sampleCount &&
			lastPipeFast.indexFormat === indexFormat &&
			lastPipeFast.is3dGeom === is3dGeom &&
			lastPipeFast.paletteUseUv1 === paletteUseUv1 &&
			lastPipeFast.albedoIsSrgb === albedoIsSrgb &&
			lastPipeFast.hasNormalMap === hasNormalMap &&
			lastPipeFast.normalIsDxtnm === normalIsDxtnm &&
			lastPipeFast.emissiveIsSrgb === emissiveIsSrgb &&
			lastPipeFast.hasShadowMap === hasShadowMap &&
			lastPipeFast.unclippedDepth === unclippedDepth &&
			lastPipeFast.hasTerrainHeight === hasTerrainHeight &&
			lastPipeFast.shaderAlphaTest === shaderAlphaTest &&
			lastPipeFast.learnedAlphaRef === learnedAlphaRef &&
			lastPipeFast.isVehicleFlex === isVehicleFlex &&
			lastPipeFast.clearZBit === clearZBit
		) {
			return lastPipe;
		}
		const stride = alignUp(Math.max(12, vbStride | 0), 4);
		const baseSh = shaders.get(shaderId) ?? defaultShader;
		const isDefaultSh = baseSh === defaultShader;
		const rawResolved = resolveVertexAttributes(vdeclId, stride, isDefaultSh);
		const variantMask = rawResolved.variantMask;
		const sb = stateBlocks.get(stateBlockId) ?? null;
		let effectiveMask = 0;
		if (isDefaultSh) {
			if (shaderId === SHADER_POSTFX) {
				effectiveMask = 8192;
			} else if (shaderId === SHADER_TERRAIN_BLEND) {
				effectiveMask = 65536 | (variantMask & 2) | (albedoIsSrgb ? 128 : 0);
			} else {
				/* Clear hasNormal on 2D/PostFX; strip UV1 and tangent bits until PBR confirms they are needed.
				 * On vehicle flexbody buffers, COLOR0.a stores the 8-bit FlexMeshAlphaFeatHLSL partId (0..255)
				 * rather than opacity alpha and COLOR0.rgb carries part-index data, so strip hasColor (bit 4)
				 * to prevent ALPHA_REF cutout and translucent alpha from discarding parts with partId < 70
				 * (frame, suspension, wheels, tires, grille, front lights) */
				const stripColorBit = isVehicleFlex ? 4 : 0;
				effectiveMask = is3dGeom
					? variantMask & ~(16 | 512 | 1024 | stripColorBit)
					: variantMask & ~(1 | 16 | 512 | 1024 | stripColorBit);
				if (shaderId === SHADER_SKY) effectiveMask |= 8;
				if (is3dGeom && hasTerrainHeight && (effectiveMask & 8) === 0) effectiveMask |= 32768;
				if ((effectiveMask & (1 | 32768)) !== 0 && (effectiveMask & 8) === 0) {
					if (paletteUseUv1 && (variantMask & 16) !== 0) effectiveMask |= 16 | 32;
					if (sb?.blend) effectiveMask |= 64;
					if (albedoIsSrgb) effectiveMask |= 128;
					if (hasNonSrgbColor) effectiveMask |= 256;
					if (hasNormalMap && (effectiveMask & 1) !== 0 && (variantMask & 512) !== 0) {
						effectiveMask |= 512;
						if ((variantMask & 1024) !== 0) effectiveMask |= 1024;
						if (normalIsDxtnm) effectiveMask |= 2048;
					}
					if (emissiveIsSrgb) effectiveMask |= 4096;
					if (hasShadowMap) effectiveMask |= 16384;
				}
			}
		}
		// WaterV uses packed color for wave data and a four-component horizon factor.
		if (isDefaultSh && is3dGeom && shaderId===SHADER_DEFAULT && stride===52 &&
			rawResolved.attributes.some(a=>a.shaderLocation===4 && a.offset===36 && a.format==="float32x4") &&
			rawResolved.attributes.some(a=>a.shaderLocation===3 && a.offset===24 && a.format==="unorm8x4") &&
			rawResolved.attributes.some(a=>a.shaderLocation===2 && a.offset===28 && a.format==="float32x2")) {
			effectiveMask=131072|16;
		}
		const filtered = isDefaultSh ? resolveFilteredAttributes(vdeclId, stride, rawResolved, effectiveMask) : rawResolved;
		const attributes = filtered.attributes;
		const attrSig = filtered.attrSig;
		const sh = isDefaultSh ? getDefaultVariant(effectiveMask) : baseSh;
		const isStrip = topoKey === "line-strip" || topoKey === "triangle-strip";
		const stripFmt = isStrip ? (indexFormat || "uint16") : "none";
		const defaultDepthCmp = clearZBit ? "greater-equal" : "less-equal";
		const sbKey = sb ? `${stateBlockId}:${clearZBit ? "r" : "n"}` : clearZBit ? "rz" : "nz";
		const useUnclipped = Boolean(unclippedDepth && hasDepthClipControl && depthFormat && depthFormat !== "none");
		let effAlphaRef = 0.0;
		if (is3dGeom && isDefaultSh && sh.hasAlphaOnly && (effectiveMask & 32768) === 0) {
			if (sb?.alphaTest && sb.alphaTestRef > 0) {
				effAlphaRef = sb.alphaTestRef;
			} else if (shaderAlphaTest || (sb && !sb.blend && learnedAlphaRef > 0)) {
				effAlphaRef = learnedAlphaRef > 0 ? learnedAlphaRef : 69.5 / 255.0;
			}
		}
		const alphaKey = effAlphaRef > 0 ? effAlphaRef.toFixed(4) : "0";
		const key = `${shaderId}|${effectiveMask}|${sbKey}|${stride}|${attrSig}|${topoKey}|${stripFmt}|${colorFormatsKey}|${depthFormat}|${sampleCount}|${useUnclipped ? 1 : 0}|${alphaKey}`;
		let pipe = null;
		if (key === lastPipeKey && lastPipe) {
			pipe = lastPipe;
		} else {
			const cached = pipelines.get(key);
			if (cached) {
				if (pipelines.size >= 1536) {
					pipelines.delete(key);
					pipelines.set(key, cached);
				}
				pipe = cached;
			}
		}
		if (pipe) {
			lastPipeKey = key;
			lastPipe = pipe;
			lastPipeFastValid = true;
			lastPipeFast.shaderId = shaderId;
			lastPipeFast.stateBlockId = stateBlockId;
			lastPipeFast.vdeclId = vdeclId;
			lastPipeFast.vbStride = vbStride;
			lastPipeFast.topoKey = topoKey;
			lastPipeFast.colorFormatsKey = colorFormatsKey;
			lastPipeFast.hasNonSrgbColor = hasNonSrgbColor;
			lastPipeFast.hasColor = hasColor;
			lastPipeFast.depthFormat = depthFormat;
			lastPipeFast.sampleCount = sampleCount;
			lastPipeFast.indexFormat = indexFormat;
			lastPipeFast.is3dGeom = is3dGeom;
			lastPipeFast.paletteUseUv1 = paletteUseUv1;
			lastPipeFast.albedoIsSrgb = albedoIsSrgb;
			lastPipeFast.hasNormalMap = hasNormalMap;
			lastPipeFast.normalIsDxtnm = normalIsDxtnm;
			lastPipeFast.emissiveIsSrgb = emissiveIsSrgb;
			lastPipeFast.hasShadowMap = hasShadowMap;
			lastPipeFast.unclippedDepth = unclippedDepth;
			lastPipeFast.hasTerrainHeight = hasTerrainHeight;
			lastPipeFast.shaderAlphaTest = shaderAlphaTest;
			lastPipeFast.learnedAlphaRef = learnedAlphaRef;
			lastPipeFast.isVehicleFlex = isVehicleFlex;
			lastPipeFast.clearZBit = clearZBit;
			return pipe;
		}

		const isLineOrPoint = topoKey === "point-list" || topoKey === "line-list" || topoKey === "line-strip";
		const colorOutputs = sh.colorOutputCount ?? 1;

		const layout = device.createPipelineLayout({
			bindGroupLayouts: [uniformBindGroupLayout, texBindGroupLayout],
		});

		const desc = {
			layout,
			vertex: {
				module: sh.vsModule,
				entryPoint: sh.vsEntry,
				buffers: shaderId === SHADER_TERRAIN_BLEND ? [] : [
					{
						arrayStride: stride,
						attributes,
					},
				],
			},
			primitive: {
				topology: topoKey,
				cullMode: sb?.cullMode ?? "none",
				frontFace: "cw",
				...(isStrip ? { stripIndexFormat: stripFmt } : {}),
				...(useUnclipped ? { unclippedDepth: true } : {}),
			},
			multisample: { count: sampleCount },
		};

		/* Omit fragment stage for depth-only passes unless alpha-test cutout is active; preserve sparse null MRT slots (E8); strip blend on float32 (E1) */
		if (hasColor) {
			const zeroAlphaDiscard = (effectiveMask & 64) !== 0 && sb?.blend && sb.blend.color?.srcFactor !== "one" ? 1 : 0;
			desc.fragment = {
				module: sh.fsModule,
				entryPoint: sh.fsEntry,
				...(isDefaultSh && sh.hasAlphaOnly
					? {
							constants: {
								ALPHA_REF: effAlphaRef,
								...(!sh.usePbr ? { OPAQUE_ALPHA: effAlphaRef > 0 && !sb?.blend ? 1 : 0 } : {}),
								...((effectiveMask & 64) !== 0 ? { ZERO_ALPHA_DISCARD: zeroAlphaDiscard } : {}),
							},
						}
					: {}),
				targets: colorFormats.map((fmt, idx) => {
					if (fmt === null) return null;
					if (idx >= colorOutputs) {
						return { format: fmt, writeMask: 0 };
					}
					const allowBlend = sb?.blend && !isFloat32Format(fmt);
					return {
						format: fmt,
						writeMask: sb?.writeMask ?? GPUColorWrite.ALL,
						...(allowBlend ? { blend: sb.blend } : {}),
					};
				}),
			};
		} else if (depthFormat && depthFormat !== "none" && (effAlphaRef > 0 || (isDefaultSh && (effectiveMask & 32768) !== 0))) {
			desc.fragment = {
				module: sh.fsModule,
				entryPoint: "fs_alpha_only",
				constants: { ALPHA_REF: effAlphaRef },
				targets: [],
			};
		}

		if (depthFormat && depthFormat !== "none") {
			const rawDepthCmp = sb?.depthCompare ?? defaultDepthCmp;
			/* Globally relax Z-PrePass read-only "equal" tests to greater-equal/less-equal so cross-variant depth never drops surface pixels */
			const effDepthCmp = rawDepthCmp === "equal" && !sb?.depthWrite ? defaultDepthCmp : rawDepthCmp;
			desc.depthStencil = {
				format: depthFormat,
				depthWriteEnabled: sb?.depthWrite ?? true,
				depthCompare: effDepthCmp,
				depthBias: isLineOrPoint ? 0 : (sb?.depthBias ?? 0),
				depthBiasSlopeScale: isLineOrPoint ? 0 : (sb?.depthBiasSlopeScale ?? 0),
			};
		}

		pipe = device.createRenderPipeline(desc);
		if (pipelines.size >= 2048) {
			const oldestPipeKey = pipelines.keys().next().value;
			if (oldestPipeKey !== undefined) {
				pipelines.delete(oldestPipeKey);
				if (oldestPipeKey === lastPipeKey) {
					invalidatePipelineCache();
				}
			}
		}
		pipelines.set(key, pipe);
		lastPipeKey = key;
		lastPipe = pipe;
		lastPipeFastValid = true;
		lastPipeFast.shaderId = shaderId;
		lastPipeFast.stateBlockId = stateBlockId;
		lastPipeFast.vdeclId = vdeclId;
		lastPipeFast.vbStride = vbStride;
		lastPipeFast.topoKey = topoKey;
		lastPipeFast.colorFormatsKey = colorFormatsKey;
		lastPipeFast.hasNonSrgbColor = hasNonSrgbColor;
		lastPipeFast.hasColor = hasColor;
		lastPipeFast.depthFormat = depthFormat;
		lastPipeFast.sampleCount = sampleCount;
		lastPipeFast.indexFormat = indexFormat;
		lastPipeFast.is3dGeom = is3dGeom;
		lastPipeFast.paletteUseUv1 = paletteUseUv1;
		lastPipeFast.albedoIsSrgb = albedoIsSrgb;
		lastPipeFast.hasNormalMap = hasNormalMap;
		lastPipeFast.normalIsDxtnm = normalIsDxtnm;
		lastPipeFast.emissiveIsSrgb = emissiveIsSrgb;
		lastPipeFast.hasShadowMap = hasShadowMap;
		lastPipeFast.unclippedDepth = unclippedDepth;
		lastPipeFast.hasTerrainHeight = hasTerrainHeight;
		lastPipeFast.shaderAlphaTest = shaderAlphaTest;
		lastPipeFast.learnedAlphaRef = learnedAlphaRef;
		lastPipeFast.isVehicleFlex = isVehicleFlex;
		lastPipeFast.clearZBit = clearZBit;
		return pipe;
	}

	function mapAddressMode(code) {
		if (code === 1) return "mirror-repeat";
		if (code >= 2) return "clamp-to-edge";
		return "repeat";
	}

	function getOrCreateSampler(samplerKey) {
		let samp = samplerCache.get(samplerKey);
		if (samp) return samp;
		const addrU = mapAddressMode(samplerKey & 7);
		const addrV = mapAddressMode((samplerKey >>> 3) & 7);
		const minFilter = (samplerKey & (1 << 6)) !== 0 ? "linear" : "nearest";
		const magFilter = (samplerKey & (1 << 7)) !== 0 ? "linear" : "nearest";
		const mipMode = (samplerKey >>> 8) & 3;
		const mipmapFilter = mipMode >= 2 ? "linear" : "nearest";
		samp = device.createSampler({
			addressModeU: addrU,
			addressModeV: addrV,
			addressModeW: addrU,
			minFilter,
			magFilter,
			mipmapFilter,
			...(mipMode === 0 ? { lodMinClamp: 0, lodMaxClamp: 0 } : {}),
		});
		samplerCache.set(samplerKey, samp);
		return samp;
	}

	async function executePacket(rawOrParts) {
		if (disposed) return { ok: false, error: "disposed" };
		await initDevice();
		if (disposed || !device) return { ok: false, error: "device unavailable" };

		let hdrDv = null;
		let dv = null;
		let cmdStart = 0;
		let cmdEnd = 0;
		let uploadSlice = null;
		let uploadDv = null;
		let totalPacketLen = 0;
		const isParts = rawOrParts && !(rawOrParts instanceof Uint8Array) && rawOrParts.hdrDv;
		if (isParts) {
			hdrDv = rawOrParts.hdrDv;
			totalPacketLen = rawOrParts.totalLen;
		} else {
			if (!rawOrParts || rawOrParts.byteLength < BGPU_HEADER_BYTES) {
				return { ok: false, error: "short packet header" };
			}
			hdrDv = new DataView(rawOrParts.buffer, rawOrParts.byteOffset, rawOrParts.byteLength);
			totalPacketLen = rawOrParts.byteLength;
		}

		const magic = hdrDv.getUint32(0, true);
		const version = hdrDv.getUint32(4, true);
		const epoch = hdrDv.getUint32(8, true);
		if (magic !== BGPU_MAGIC || version !== BGPU_VERSION) {
			return { ok: false, error: "bad packet magic or version" };
		}

		const cmdBytes = hdrDv.getUint32(16, true);
		const uploadBytes = hdrDv.getUint32(20, true);
		const pktW = hdrDv.getUint32(24, true);
		const pktH = hdrDv.getUint32(28, true);
		/* Strict packet preflight: reject truncated packets or malformed command framing before mutating state */
		if (BGPU_HEADER_BYTES + cmdBytes + uploadBytes > totalPacketLen) {
			onLog?.(`[beamng-webgpu] rejected truncated BGPU packet (epoch=${epoch}, len=${totalPacketLen}, need=${BGPU_HEADER_BYTES + cmdBytes + uploadBytes})\n`);
			return { ok: false, error: "truncated packet" };
		}
		if (isParts) {
			dv = rawOrParts.cmdDv;
			cmdStart = rawOrParts.cmdOffset || 0;
			cmdEnd = cmdStart + cmdBytes;
			uploadSlice = rawOrParts.uploadView;
			uploadDv = rawOrParts.uploadDv;
		} else {
			dv = hdrDv;
			cmdStart = BGPU_HEADER_BYTES;
			cmdEnd = cmdStart + cmdBytes;
			const uploadStart = cmdEnd;
			uploadSlice =
				uploadBytes > 0 && uploadStart + uploadBytes <= rawOrParts.byteLength
					? rawOrParts.subarray(uploadStart, uploadStart + uploadBytes)
					: null;
			uploadDv = uploadSlice
				? new DataView(uploadSlice.buffer, uploadSlice.byteOffset, uploadSlice.byteLength)
				: null;
		}

		let stagingSpanCount = 0;
		let stagingOverflow = false;
		let stagingMinStart = 0xffffffff;
		let stagingMaxEnd = 0;
		for (let scan = cmdStart; scan < cmdEnd; ) {
			if (!dv || scan + 8 > cmdEnd) {
				onLog?.(`[beamng-webgpu] rejected malformed BGPU command header at offset ${scan}\n`);
				return { ok: false, error: "malformed command header" };
			}
			const recOp = dv.getUint16(scan, true);
			const recSize = dv.getUint32(scan + 4, true);
			if (recSize < 8 || (recSize & 3) !== 0 || scan + recSize > cmdEnd) {
				onLog?.(`[beamng-webgpu] rejected invalid BGPU command size ${recSize} at offset ${scan}\n`);
				return { ok: false, error: "invalid command size" };
			}
			if (recOp === OP.UPLOAD_BUFFER && recSize >= 24) {
				const dstOffset = dv.getUint32(scan + 12, true);
				const upOff = dv.getUint32(scan + 16, true);
				const rawLen = dv.getUint32(scan + 20, true);
				if ((dstOffset & 3) === 0 && (rawLen & 3) === 0 && rawLen > 0) {
					const end = upOff + rawLen;
					if (end <= STAGING_SIZE && end <= uploadBytes) {
						const s4 = upOff & ~3;
						const e4 = Math.min(STAGING_SIZE, alignUp(end, 4));
						if (s4 < stagingMinStart) stagingMinStart = s4;
						if (e4 > stagingMaxEnd) stagingMaxEnd = e4;
						if (!stagingOverflow) {
							if (stagingSpanCount < STAGING_MAX_SPANS) {
								stagingSpanStarts[stagingSpanCount] = s4;
								stagingSpanEnds[stagingSpanCount] = e4;
								stagingSpanCount++;
							} else {
								stagingOverflow = true;
							}
						}
					}
				}
			}
			scan += recSize;
		}
		if (lastPacketEpoch > 0 && epoch !== lastPacketEpoch + 1 && epochJumpWarnCount < 16) {
			epochJumpWarnCount++;
			onLog?.(`[beamng-webgpu] BGPU packet epoch jump (${lastPacketEpoch} -> ${epoch})\n`);
		}
		lastPacketEpoch = epoch;

		const deferredDestroy = [];
		const deferredFreeTerrainSlices = [];

		if ((pktW > 0 && pktH > 0 && (pktW !== width || pktH !== height)) || (canvas && !frameColorTex)) {
			configureSwapchain(pktW || width, pktH || height, deferredDestroy);
			viewport = [0, 0, width, height];
			scissor = [0, 0, width, height];
		}

		const execStartMs = performance.now();
		/* Upload coalesced 4-byte-aligned staging spans referenced by aligned OP.UPLOAD_BUFFER commands */
		if (uploadSlice && stagingMaxEnd > stagingMinStart) {
			stats.wbStagingSpans += stagingSpanCount;
			if (stagingOverflow) stats.wbStagingOverflows++;
			const uploadStagingSpan = (s4, e4) => {
				const len = e4 - s4;
				if (len <= 0 || e4 > STAGING_SIZE) return;
				stats.wbCalls++;
				stats.wbBytes += len;
				stats.wbStagingCalls++;
				stats.wbStagingBytes += len;
				if (e4 <= uploadSlice.byteLength) {
					writeBufferSafe(stagingBuffer, s4, uploadSlice, s4, len);
				} else {
					const copyAvail = Math.max(0, uploadSlice.byteLength - s4);
					const padded = ensureSabCopyScratch(len);
					if (copyAvail > 0) padded.set(uploadSlice.subarray(s4, s4 + copyAvail), 0);
					padded.fill(0, copyAvail, len);
					device.queue.writeBuffer(stagingBuffer, s4, padded, 0, len);
				}
			};
			if (stagingOverflow || stagingSpanCount <= 1) {
				uploadStagingSpan(stagingMinStart, stagingMaxEnd);
			} else {
				/* Insertion-sort spans by start offset to handle non-monotonic upOff cleanly */
				for (let i = 1; i < stagingSpanCount; i++) {
					const ks = stagingSpanStarts[i];
					const ke = stagingSpanEnds[i];
					let j = i - 1;
					while (j >= 0 && stagingSpanStarts[j] > ks) {
						stagingSpanStarts[j + 1] = stagingSpanStarts[j];
						stagingSpanEnds[j + 1] = stagingSpanEnds[j];
						j--;
					}
					stagingSpanStarts[j + 1] = ks;
					stagingSpanEnds[j + 1] = ke;
				}
				let curS = stagingSpanStarts[0];
				let curE = stagingSpanEnds[0];
				for (let i = 1; i < stagingSpanCount; i++) {
					const ns = stagingSpanStarts[i];
					const ne = stagingSpanEnds[i];
					if (ns <= curE + 4096) {
						if (ne > curE) curE = ne;
					} else {
						uploadStagingSpan(curS, curE);
						curS = ns;
						curE = ne;
					}
				}
				uploadStagingSpan(curS, curE);
			}
		}

		/* Preserve any inherited uniformOffset from the previous packet so early draws cannot be clobbered by queue.writeBuffer */
		let inheritedUniformOffset = uniformOffset;
		uniformCursor = 0;
		let uniformDirtyStart = -1;
		let uniformDirtyEnd = 0;

		function flushUniformShadow() {
			if (uniformDirtyStart >= 0 && uniformDirtyEnd > uniformDirtyStart) {
				const len = uniformDirtyEnd - uniformDirtyStart;
				stats.wbCalls++;
				stats.wbBytes += len;
				stats.wbUniformCalls++;
				stats.wbUniformBytes += len;
				device.queue.writeBuffer(uniformRing, uniformDirtyStart, uniformShadow, uniformDirtyStart, len);
			}
			uniformDirtyStart = -1;
			uniformDirtyEnd = 0;
		}

		function flushUnalignedStaging() {
			if (unalignedStagingCursor > 0 && unalignedStagingBuf) {
				stats.wbCalls++;
				stats.wbBytes += unalignedStagingCursor;
				stats.wbUnalignedCalls++;
				stats.wbUnalignedBytes += unalignedStagingCursor;
				device.queue.writeBuffer(unalignedStagingBuf, 0, unalignedStagingShadow, 0, unalignedStagingCursor);
				unalignedStagingCursor = 0;
			}
		}

		const useErrorScope = bgpuDebugScopes || stats.flushes < errorScopeArmedUntil;
		if (useErrorScope) device.pushErrorScope("validation");
		unalignedStagingCursor = 0;
		let pass = null;
		let passState = null;
		let submitted = false;
		let presentedThisPacket = false;
		let hasEncodedWork = false;
		try {
		let encoder = device.createCommandEncoder();
		const activePassTexIds = new Set();
		const pendingMipGenIds = new Set();

		function ensureBlitPipeline(gpuFmt) {
			if (!blitShaderMod) {
				blitShaderMod = device.createShaderModule({
					code: `
@group(0) @binding(0) var s0: sampler;
@group(0) @binding(1) var t0: texture_2d<f32>;
struct VOut { @builtin(position) p: vec4<f32>, @location(0) uv: vec2<f32> };
@vertex fn vs(@builtin(vertex_index) i: u32) -> VOut {
  var pos = array<vec2<f32>, 3>(vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
  var uv  = array<vec2<f32>, 3>(vec2(0.0, 1.0), vec2(2.0, 1.0), vec2(0.0, -1.0));
  var o: VOut; o.p = vec4(pos[i], 0.0, 1.0); o.uv = uv[i]; return o;
}
@fragment fn fs(v: VOut) -> @location(0) vec4<f32> { return textureSample(t0, s0, v.uv); }
`,
				});
			}
			let bp = blitPipelines.get(gpuFmt);
			if (!bp) {
				bp = device.createRenderPipeline({
					layout: device.createPipelineLayout({ bindGroupLayouts: [blitBindGroupLayout] }),
					vertex: { module: blitShaderMod, entryPoint: "vs" },
					fragment: { module: blitShaderMod, entryPoint: "fs", targets: [{ format: gpuFmt }] },
					primitive: { topology: "triangle-list" },
				});
				blitPipelines.set(gpuFmt, bp);
			}
			return bp;
		}

		function flushPendingMipGens() {
			if (pendingMipGenIds.size === 0) return;
			if (pendingClear) {
				const curTd = resolveTargetDescriptor();
				if (curTd?.attachedTexIds?.some((tid) => pendingMipGenIds.has(tid))) {
					beginPass(true);
				}
			}
			endPass();
			if (!mipGenSampler) {
				mipGenSampler = device.createSampler({
					magFilter: "linear",
					minFilter: "linear",
					addressModeU: "clamp-to-edge",
					addressModeV: "clamp-to-edge",
				});
			}
			for (const texId of pendingMipGenIds) {
				const d = textures.get(texId);
				if (
					!d ||
					d.isDepth ||
					!d.renderable ||
					d.samples !== 1 ||
					d.layers !== 1 ||
					d.mipLevels <= 1 ||
					!isMipGenAllowlistedFormat(d.gpuFmt)
				) {
					continue;
				}
				const bp = ensureBlitPipeline(d.gpuFmt);
				if (!d.mipGenBgs) d.mipGenBgs = new Array(d.mipLevels).fill(null);
				for (let m = 1; m < d.mipLevels; m++) {
					const srcAv = getAttachmentView(d, m - 1, 0);
					const dstAv = getAttachmentView(d, m, 0);
					let mipBg = d.mipGenBgs[m];
					if (!mipBg) {
						mipBg = device.createBindGroup({
							layout: blitBindGroupLayout,
							entries: [
								{ binding: 0, resource: mipGenSampler },
								{ binding: 1, resource: srcAv.view },
							],
						});
						d.mipGenBgs[m] = mipBg;
					}
					const rp = encoder.beginRenderPass({
						colorAttachments: [
							{ view: dstAv.view, loadOp: "clear", storeOp: "store", clearValue: { r: 0, g: 0, b: 0, a: 1 } },
						],
					});
					rp.setPipeline(bp);
					rp.setBindGroup(0, mipBg);
					rp.draw(3);
					rp.end();
					hasEncodedWork = true;
				}
				if (d.maxUploadedMip < d.mipLevels - 1) {
					const prevMax = d.maxUploadedMip;
					d.maxUploadedMip = d.mipLevels - 1;
					if (prevMax === 0) {
						purgePbrBindGroupsForGen(d.gen);
						d.blitBg = null;
						d.gen = ++texGenCounter;
						invalidateMatCache();
					}
				}
			}
			pendingMipGenIds.clear();
		}

		function flushEncoder() {
			if (pendingMipGenIds.size > 0) flushPendingMipGens();
			endPass();
			flushUniformShadow();
			flushUnalignedStaging();
			if (!hasEncodedWork) {
				return;
			}
			device.queue.submit([encoder.finish()]);
			encoder = device.createCommandEncoder();
			hasEncodedWork = false;
			inheritedUniformOffset = uniformOffset;
			if (deferredFreeTerrainSlices.length > 0) {
				for (const sl of deferredFreeTerrainSlices) terrainFreeSlices.push(sl);
				deferredFreeTerrainSlices.length = 0;
			}
		}

		let terrainVertices;
		function resolveDrawPipeline(resolved, sb, effVdeclId, topo, ibFormat, td, is3dGeom, isVehicleFlex = false) {
			if (renderDiagnosticsEnabled && boundShaderId===SHADER_TERRAIN_BLEND) {
				const params=Array.from(new Float32Array(uniformShadow.buffer,uniformOffset+32*16,4));
				terrainDiagnostic("blend-"+params[2],{event:"blend-pass",params,sb,topo,effVdeclId,target:td.attachedTexIds,inputs:Array.from(boundTexIds.slice(0,2))});
			}
			if (renderDiagnosticsEnabled && resolved.hasTerrainHeight && !terrainDiagnosticKeys.has(`terrain-draw-${boundShaderId}-${is3dGeom}`)) {
				terrainVertices={vb:buffers.get(boundVbId),off:boundVbOffset};
				terrainDiagnostic("terrain-geometry",{event:"geometry",decl:vertexDecls.get(effVdeclId),stride:boundVbStride,topo,sb,matrix:Array.from(new Float32Array(uniformShadow.buffer,uniformOffset,36))});
				terrainDiagnostic(`terrain-draw-${boundShaderId}-${is3dGeom}`, {event:"terrain-draw",shaderId:boundShaderId,is3dGeom,target:activeTargetId,terrainConstants:Array.from(new Float32Array(uniformShadow.buffer,uniformOffset+32*16,8)),tint:Array.from(new Float32Array(uniformShadow.buffer,uniformOffset+4*16,4))});
			}
			if (is3dGeom && resolved.tex && sb?.alphaTest && sb.alphaTestRef > 0) {
				resolved.tex.learnedAlphaRef = sb.alphaTestRef;
			}
			const shaderAlphaTest = is3dGeom && boundShaderId === SHADER_DEFAULT && latestCbAlphaTest && !resolved.hasTerrainHeight;
			const wantUnclipped =
				hasDepthClipControl &&
				td.depthFormat !== "none" &&
				(td.colorFormats.length === 0 || (td.depthTexId !== 0 && knownShadowDepthTexIds.has(td.depthTexId)));
			return getOrCreatePipeline(
				boundShaderId,
				boundStateBlockId,
				effVdeclId,
				boundVbStride,
				topo,
				td.colorFormats,
				td.colorFormatsKey,
				td.hasNonSrgbColor,
				td.hasColor,
				td.depthFormat,
				td.sampleCount,
				ibFormat,
				is3dGeom,
				resolved.paletteUseUv1,
				resolved.albedoIsSrgb,
				resolved.hasNormalMap,
				resolved.normalIsDxtnm,
				resolved.emissiveIsSrgb,
				resolved.hasShadowMap,
				wantUnclipped,
				resolved.hasTerrainHeight,
				shaderAlphaTest,
				resolved.tex?.learnedAlphaRef ?? 0,
				td.clearZBit,
				isVehicleFlex,
			);
		}

		function getSharedDepthView(w, h) {
			if (w === width && h === height && depthView) return depthView;
			const key = `${w}x${h}`;
			let entry = sharedDepthTexes.get(key);
			if (entry) {
				sharedDepthTexes.delete(key);
				sharedDepthTexes.set(key, entry);
			} else {
				if (sharedDepthTexes.size >= 8) {
					const oldestKey = sharedDepthTexes.keys().next().value;
					if (oldestKey !== undefined) {
						const old = sharedDepthTexes.get(oldestKey);
						sharedDepthTexes.delete(oldestKey);
						if (old?.tex) deferredDestroy.push(old.tex);
					}
				}
				const tex = device.createTexture({
					size: [w, h, 1],
					format: "depth24plus-stencil8",
					usage: GPUTextureUsage.RENDER_ATTACHMENT,
				});
				entry = { tex, view: tex.createView() };
				sharedDepthTexes.set(key, entry);
			}
			return entry.view;
		}

		function endPass() {
			if (pass) {
				pass.end();
				pass = null;
				passState = null;
				activePassTexIds.clear();
			}
		}

		function getTexSampleView(t) {
			return t.mip0View && t.maxUploadedMip === 0 ? t.mip0View : t.view;
		}

		function initTerrainBlitPipelines() {
			if (terrainBlitPipelineUnorm) return;
			terrainDownsampleSampler = device.createSampler({
				magFilter: "linear",
				minFilter: "linear",
				addressModeU: "clamp-to-edge",
				addressModeV: "clamp-to-edge",
			});
			terrainBlitBgl = device.createBindGroupLayout({
				entries: [
					{ binding: 0, visibility: GPUShaderStage.FRAGMENT, sampler: { type: "filtering" } },
					{ binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
				],
			});
			const pipeLayout = device.createPipelineLayout({ bindGroupLayouts: [terrainBlitBgl] });
			const vsCode = `
struct VOut { @builtin(position) p: vec4<f32>, @location(0) uv: vec2<f32> };
@vertex fn vs(@builtin(vertex_index) i: u32) -> VOut {
  var pos = array<vec2<f32>, 3>(vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
  var uv  = array<vec2<f32>, 3>(vec2(0.0, 1.0), vec2(2.0, 1.0), vec2(0.0, -1.0));
  var o: VOut; o.p = vec4(pos[i], 0.0, 1.0); o.uv = uv[i]; return o;
}`;
			const modUnorm = device.createShaderModule({
				code: `${vsCode}
@group(0) @binding(0) var s0: sampler;
@group(0) @binding(1) var t0: texture_2d<f32>;
@fragment fn fs(v: VOut) -> @location(0) vec4<f32> {
  return textureSampleLevel(t0, s0, v.uv, 0.0);
}`,
			});
			const modSrgb = device.createShaderModule({
				code: `${vsCode}
${linearToSrgb3Wgsl()}
@group(0) @binding(0) var s0: sampler;
@group(0) @binding(1) var t0: texture_2d<f32>;
@fragment fn fs(v: VOut) -> @location(0) vec4<f32> {
  let c = textureSampleLevel(t0, s0, v.uv, 0.0);
  return vec4<f32>(linearToSrgb3(c.rgb), c.a);
}`,
			});
			const makePipe = (mod) =>
				device.createRenderPipeline({
					layout: pipeLayout,
					vertex: { module: mod, entryPoint: "vs" },
					fragment: { module: mod, entryPoint: "fs", targets: [{ format: "rgba8unorm" }] },
					primitive: { topology: "triangle-list" },
				});
			terrainBlitPipelineUnorm = makePipe(modUnorm);
			terrainBlitPipelineSrgb = makePipe(modSrgb);
			terrainDownsamplePipeline = terrainBlitPipelineUnorm;
		}

		function allocTerrainSlice(texId, texEntry, pendingBlits, pendingSliceSet) {
			let rec = terrainSliceMap.get(texId);
			if (texEntry.pendingCopyFlush === stats.flushes) {
				if (rec) {
					rec.dirty = true;
					return rec.slice;
				}
				return -1;
			}
			if (rec) {
				if (rec.texGen !== texEntry.gen || rec.dirty) {
					rec.texGen = texEntry.gen;
					rec.dirty = false;
					if (!pendingSliceSet.has(rec.slice)) {
						pendingSliceSet.add(rec.slice);
						pendingBlits.push({ slice: rec.slice, texEntry });
					}
				}
				return rec.slice;
			}
			const slice = terrainFreeSlices.length > 0 ? terrainFreeSlices.pop() : terrainNextSlice++;
			if (slice >= TERRAIN_ATLAS_MAX_SLICES) {
				terrainNextSlice = TERRAIN_ATLAS_MAX_SLICES;
				return -1;
			}
			rec = { slice, texGen: texEntry.gen, dirty: false };
			terrainSliceMap.set(texId, rec);
			pendingSliceSet.add(slice);
			pendingBlits.push({ slice, texEntry });
			return slice;
		}

		function flushTerrainAtlasUpdates(neededSlices, pendingBlits, pendingSliceSet) {
			const mustGrow = !terrainAtlasTex || neededSlices > terrainAtlasCap;
			if (!mustGrow && pendingBlits.length === 0) return;
			/* Flush prior encoded draws before mutating or growing the terrain atlas so ordering stays strictly sequential */
			flushEncoder();
			initTerrainBlitPipelines();
			const initEnc = device.createCommandEncoder();
			if (mustGrow) {
				const prevTex = terrainAtlasTex;
				const prevCap = terrainAtlasCap;
				const nextCap = Math.min(
					TERRAIN_ATLAS_MAX_SLICES,
					Math.max(16, prevCap * 2, neededSlices),
				);
				const nextTex = device.createTexture({
					label: "terrainAtlas",
					size: [TERRAIN_ATLAS_DIM, TERRAIN_ATLAS_DIM, nextCap],
					mipLevelCount: TERRAIN_ATLAS_MIPS,
					format: "rgba8unorm",
					usage:
						GPUTextureUsage.TEXTURE_BINDING |
						GPUTextureUsage.RENDER_ATTACHMENT |
						GPUTextureUsage.COPY_DST |
						GPUTextureUsage.COPY_SRC,
				});
				if (prevTex) {
					for (const rec of terrainSliceMap.values()) {
						if (rec.slice < prevCap && !pendingSliceSet.has(rec.slice)) {
							for (let m = 0; m < TERRAIN_ATLAS_MIPS; m++) {
								const mw = Math.max(1, TERRAIN_ATLAS_DIM >> m);
								initEnc.copyTextureToTexture(
									{ texture: prevTex, mipLevel: m, origin: [0, 0, rec.slice] },
									{ texture: nextTex, mipLevel: m, origin: [0, 0, rec.slice] },
									[mw, mw, 1],
								);
							}
						}
					}
					deferredDestroy.push(prevTex);
					stats.textureBytes = Math.max(0, stats.textureBytes - TERRAIN_ATLAS_SLICE_BYTES * prevCap);
				}
				terrainAtlasTex = nextTex;
				terrainAtlasView = nextTex.createView({
					dimension: "2d-array",
					baseArrayLayer: 0,
					arrayLayerCount: nextCap,
					baseMipLevel: 0,
					mipLevelCount: TERRAIN_ATLAS_MIPS,
				});
				terrainAtlasCap = nextCap;
				terrainAtlasGen++;
				stats.textureBytes += TERRAIN_ATLAS_SLICE_BYTES * nextCap;
			}
			for (const job of pendingBlits) {
				const srcView = job.texEntry.mip0View ?? job.texEntry.view;
				const isSrgb = job.texEntry.gpuFmt.endsWith("-srgb");
				const blitBg = device.createBindGroup({
					layout: terrainBlitBgl,
					entries: [
						{ binding: 0, resource: terrainDownsampleSampler },
						{ binding: 1, resource: srcView },
					],
				});
				const dst0 = terrainAtlasTex.createView({
					dimension: "2d",
					baseArrayLayer: job.slice,
					arrayLayerCount: 1,
					baseMipLevel: 0,
					mipLevelCount: 1,
				});
				const rp0 = initEnc.beginRenderPass({
					colorAttachments: [{ view: dst0, loadOp: "clear", storeOp: "store", clearValue: { r: 0.5, g: 0.5, b: 0.5, a: 1 } }],
				});
				rp0.setPipeline(isSrgb ? terrainBlitPipelineSrgb : terrainBlitPipelineUnorm);
				rp0.setBindGroup(0, blitBg);
				rp0.draw(3);
				rp0.end();

				let prevMipView = dst0;
				for (let m = 1; m < TERRAIN_ATLAS_MIPS; m++) {
					const dsBg = device.createBindGroup({
						layout: terrainBlitBgl,
						entries: [
							{ binding: 0, resource: terrainDownsampleSampler },
							{ binding: 1, resource: prevMipView },
						],
					});
					const dstM = terrainAtlasTex.createView({
						dimension: "2d",
						baseArrayLayer: job.slice,
						arrayLayerCount: 1,
						baseMipLevel: m,
						mipLevelCount: 1,
					});
					const rpM = initEnc.beginRenderPass({
						colorAttachments: [{ view: dstM, loadOp: "clear", storeOp: "store", clearValue: { r: 0.5, g: 0.5, b: 0.5, a: 1 } }],
					});
					rpM.setPipeline(terrainDownsamplePipeline);
					rpM.setBindGroup(0, dsBg);
					rpM.draw(3);
					rpM.end();
					prevMipView = dstM;
				}
			}
			device.queue.submit([initEnc.finish()]);
		}

		function getOrCreateTerrainParamsBuf(layersState, detSlices, macSlices) {
			const cnt = Math.min(16, layersState.layerCount);
			let key = `${cnt}|${layersState.layerSize}`;
			for (let i = 0; i < cnt; i++) {
				const L = layersState.layers[i];
				key += `|${detSlices[i]},${macSlices[i]},${L.detId},${L.detStrength},${L.detSF.join(",")},${L.macId},${L.macStrength},${L.detParallax},${L.flags},${L.macSF.join(",")}`;
			}
			let hit = terrainParamsCache.get(key);
			if (hit) return hit;
			if (terrainParamsCache.size >= TERRAIN_PARAMS_CACHE_MAX) {
				const oldestKey = terrainParamsCache.keys().next().value;
				if (oldestKey !== undefined) {
					const old = terrainParamsCache.get(oldestKey);
					if (old?.buf) deferredDestroy.push(old.buf);
					terrainParamsCache.delete(oldestKey);
				}
			}
			const raw = new ArrayBuffer(TERRAIN_PARAMS_BYTES);
			const u32 = new Uint32Array(raw);
			const i32 = new Int32Array(raw);
			const f32 = new Float32Array(raw);
			u32[0] = cnt;
			f32[1] = layersState.layerSize;
			for (let i = 0; i < cnt; i++) {
				const L = layersState.layers[i];
				const b = 4 + i * 16;
				i32[b + 0] = detSlices[i];
				i32[b + 1] = macSlices[i];
				f32[b + 2] = L.detId;
				f32[b + 3] = L.detStrength;
				f32[b + 4] = L.detSF[0];
				f32[b + 5] = L.detSF[1];
				f32[b + 6] = L.detSF[2];
				f32[b + 7] = L.detSF[3];
				f32[b + 8] = L.macId;
				f32[b + 9] = L.macStrength;
				f32[b + 10] = L.detParallax;
				u32[b + 11] = L.flags;
				f32[b + 12] = L.macSF[0];
				f32[b + 13] = L.macSF[1];
				f32[b + 14] = L.macSF[2];
				f32[b + 15] = L.macSF[3];
			}
			const buf = device.createBuffer({
				size: TERRAIN_PARAMS_BYTES,
				usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
			});
			device.queue.writeBuffer(buf, 0, raw);
			hit = { id: ++terrainParamsIdCounter, buf };
			terrainParamsCache.set(key, hit);
			return hit;
		}

		function resolveBoundMaterialBindGroup(is3dGeom, td, isPostFx = false, isTerrainBlend = false) {
			if (!isTerrainBlend) {
				const cached = isPostFx ? matCachePostFx : is3dGeom ? matCache3d : matCache2d;
				if (cached) return cached;
			}

			const sb = boundStateBlockId ? stateBlocks.get(boundStateBlockId) : null;
			const hasActivePassTex = activePassTexIds.size > 0;
			const tdAtt = td?.attachedTexIds;
			const tdAttLen = tdAtt ? tdAtt.length : 0;
			let tAlbedo = null;
			let tAO = null;
			let tRough = null;
			let tMetal = null;
			let tCC = null;
			let tPalette = null;
			let tOpacity = null;
			let tNormal = null;
			let tEmissive = null;
			let tShadow = null;
			let tTerrainHeight = null;
			let tTerrainEmpty = null;
			let tTerrainBase = null;
			let tTerrainLayer = null;
			let terrainParamsEntry = null;

			let hasUnready2dTex = false;
			if (isTerrainBlend) {
				/* TerrainBlendShader (blendV/blendP): unit 0 = layerTex, unit 1 = material diffuseMap */
				const lTid = boundTexIds[0];
				const mTid = boundTexIds[1];
				if (lTid && !(hasActivePassTex && activePassTexIds.has(lTid)) && !(tdAttLen > 0 && tdAtt.includes(lTid))) {
					const lc = textures.get(lTid);
					if (lc && lc.sampleable2dFloat && (lc.wasUploaded || lc.wasRendered)) tAlbedo = lc;
				}
				if (mTid && !(hasActivePassTex && activePassTexIds.has(mTid)) && !(tdAttLen > 0 && tdAtt.includes(mTid))) {
					const mc = textures.get(mTid);
					if (mc && mc.sampleable2dFloat && (mc.wasUploaded || mc.wasRendered)) tAO = mc;
				}
			} else if (is3dGeom) {
				const shTid = boundTexIds[6];
				if (shTid && !(hasActivePassTex && activePassTexIds.has(shTid)) && !(tdAttLen > 0 && tdAtt.includes(shTid))) {
					const shCand = textures.get(shTid);
					if (shCand && shCand.isDepth && shCand.depthOnlyView && shCand.samples === 1 && shCand.layers === 1) {
						tShadow = shCand;
						knownShadowDepthTexIds.add(shTid);
						lastShadowDepthTexId = shTid;
						lastShadowDepthTexGen = shCand.gen;
					}
				}
				if (
					!tShadow &&
					lastShadowDepthTexId &&
					knownShadowDepthTexIds.has(lastShadowDepthTexId) &&
					!(hasActivePassTex && activePassTexIds.has(lastShadowDepthTexId)) &&
					!(tdAttLen > 0 && tdAtt.includes(lastShadowDepthTexId))
				) {
					const lastSh = textures.get(lastShadowDepthTexId);
					if (lastSh && lastSh.gen === lastShadowDepthTexGen && lastSh.isDepth && lastSh.depthOnlyView && lastSh.samples === 1 && lastSh.layers === 1) {
						tShadow = lastSh;
					}
				}
				const thTid = boundTexIds[28];
				if (thTid && !(hasActivePassTex && activePassTexIds.has(thTid)) && !(tdAttLen > 0 && tdAtt.includes(thTid))) {
					const thCand = textures.get(thTid);
					if (thCand && !thCand.isDepth && thCand.samples === 1 && thCand.layers === 1 && thCand.wasUploaded && thCand.gpuFmt === "r32float") {
						tTerrainHeight = thCand;
					}
				}
				if (tTerrainHeight) {
					const teTid = boundTexIds[29];
					if (teTid && !(hasActivePassTex && activePassTexIds.has(teTid)) && !(tdAttLen > 0 && tdAtt.includes(teTid))) {
						const teCand = textures.get(teTid);
						if (teCand && !teCand.isDepth && teCand.samples === 1 && teCand.layers === 1 && teCand.wasUploaded) {
							tTerrainEmpty = teCand;
						}
					}
					const tbTid = boundTexIds[30];
					if (tbTid && !(hasActivePassTex && activePassTexIds.has(tbTid)) && !(tdAttLen > 0 && tdAtt.includes(tbTid))) {
						const tbCand = textures.get(tbTid);
						if (tbCand && tbCand.sampleable2dFloat && (tbCand.wasUploaded || tbCand.wasRendered || tbCand.has3dContent)) {
							tTerrainBase = tbCand;
						}
					}
					const tlTid = boundTexIds[31];
					if (tlTid && !(hasActivePassTex && activePassTexIds.has(tlTid)) && !(tdAttLen > 0 && tdAtt.includes(tlTid))) {
						const tlCand = textures.get(tlTid);
						if (tlCand && !tlCand.isDepth && tlCand.samples === 1 && tlCand.layers === 1 && tlCand.wasUploaded && tlCand.sampleable2dFloat) {
							tTerrainLayer = tlCand;
						}
					}
					if (tTerrainLayer && currentTerrainLayers.layerCount > 0) {
						const cnt = Math.min(16, currentTerrainLayers.layerCount);
						const detSlices = new Int32Array(cnt).fill(-1);
						const macSlices = new Int32Array(cnt).fill(-1);
						const pendingBlits = [];
						const pendingSliceSet = new Set();
						let hasAnySlice = false;
						for (let i = 0; i < cnt; i++) {
							const L = currentTerrainLayers.layers[i];
							if (L.detTexId) {
								const dc = textures.get(L.detTexId);
								if (dc && dc.sampleable2dFloat && dc.mip0Uploaded) {
									detSlices[i] = allocTerrainSlice(L.detTexId, dc, pendingBlits, pendingSliceSet);
									if (detSlices[i] >= 0) hasAnySlice = true;
								}
							}
							if (L.macTexId) {
								const mc = textures.get(L.macTexId);
								if (mc && mc.sampleable2dFloat && mc.mip0Uploaded) {
									macSlices[i] = allocTerrainSlice(L.macTexId, mc, pendingBlits, pendingSliceSet);
									if (macSlices[i] >= 0) hasAnySlice = true;
								}
							}
						}
						if (hasAnySlice) {
							flushTerrainAtlasUpdates(Math.max(1, terrainNextSlice), pendingBlits, pendingSliceSet);
							terrainParamsEntry = getOrCreateTerrainParamsBuf(currentTerrainLayers, detSlices, macSlices);
						}
					}
				}
				let bestFallbackAlbedo = null;
				let bestFallbackScore = -1e9;
				let bestNonNormalFallback = null;
				let bestNonNormalSize = -1;
				let bestDummyAlbedo = null;
				let bestAlbedoSize = -1;
				let bestAoSize = -1;
				let bestRoughSize = -1;
				let bestMetalSize = -1;
				let bestCcSize = -1;
				let bestPalSize = -1;
				let bestOpSize = -1;
				let bestNormSize = -1;
				let bestEmisSize = -1;

				/* Exclude engine-global slots 6..8 (shadow/noise/screen) and scan only set bits in ascending unit order */
				for (let m = (boundTexMask & 0x0ffffe3f) >>> 0; m !== 0; ) {
					const lsb = (m & -m) >>> 0;
					const u = 31 - Math.clz32(lsb);
					m = (m ^ lsb) >>> 0;
					const tid = boundTexIds[u];
					if (!tid || (hasActivePassTex && activePassTexIds.has(tid)) || (tdAttLen > 0 && tdAtt.includes(tid))) continue;
					const cand = textures.get(tid);
					if (!cand || !cand.sampleable2dFloat || !cand.wasUploaded) continue;
					if (cand.isDummy) {
						if (!bestDummyAlbedo) bestDummyAlbedo = cand;
						continue;
					}
					const isRealSize = cand.width > 4 || cand.height > 4 ? 1 : 0;
					const role = cand.role | 0;

					/* Deterministic tie-break: real size (>4x4) first, then lowest texture unit u */
					if (role !== TEX_ROLE.NORMAL && isRealSize > bestNonNormalSize) {
						bestNonNormalSize = isRealSize;
						bestNonNormalFallback = cand;
					}
					if (role === TEX_ROLE.ALBEDO) {
						if (isRealSize > bestAlbedoSize) {
							bestAlbedoSize = isRealSize;
							tAlbedo = cand;
						}
					} else if (role === TEX_ROLE.AO) {
						if (isRealSize > bestAoSize) {
							bestAoSize = isRealSize;
							tAO = cand;
						}
					} else if (role === TEX_ROLE.ROUGHNESS) {
						if (isRealSize > bestRoughSize) {
							bestRoughSize = isRealSize;
							tRough = cand;
						}
					} else if (role === TEX_ROLE.METALLIC) {
						if (isRealSize > bestMetalSize) {
							bestMetalSize = isRealSize;
							tMetal = cand;
						}
					} else if (role === TEX_ROLE.CLEARCOAT) {
						if (isRealSize > bestCcSize) {
							bestCcSize = isRealSize;
							tCC = cand;
						}
					} else if (role === TEX_ROLE.PALETTE) {
						if (isRealSize > bestPalSize) {
							bestPalSize = isRealSize;
							tPalette = cand;
						}
					} else if (role === TEX_ROLE.OPACITY) {
						if (isRealSize > bestOpSize) {
							bestOpSize = isRealSize;
							tOpacity = cand;
						}
					} else if (role === TEX_ROLE.NORMAL) {
						/* Reject sRGB-formatted normal maps since hardware linearization corrupts tangent vectors */
						if (!isSrgbFormat(cand.fmtId) && isRealSize > bestNormSize) {
							bestNormSize = isRealSize;
							tNormal = cand;
						}
					} else if (role === TEX_ROLE.EMISSIVE) {
						if (isRealSize > bestEmisSize) {
							bestEmisSize = isRealSize;
							tEmissive = cand;
						}
					} else if (role === TEX_ROLE.UNKNOWN) {
						/* Exclude NORMAL, SPECULAR, EMISSIVE, and data masks from albedo fallback */
						const isNormalOrMask = cand.fmtId === 20 || cand.fmtId === 21 || cand.fmtId === 7 || cand.fmtId === 8;
						const isColorBc =
							cand.fmtId === 16 ||
							cand.fmtId === 17 ||
							cand.fmtId === 18 ||
							cand.fmtId === 19 ||
							cand.fmtId === 23 ||
							cand.fmtId === 24 ||
							cand.fmtId === 26 ||
							cand.fmtId === 27;
						const score = (isRealSize ? 1000 : 0) + (isColorBc ? 200 : 0) - (isNormalOrMask ? 500 : 0) - u;
						if (score > bestFallbackScore) {
							bestFallbackScore = score;
							bestFallbackAlbedo = cand;
						}
					}
				}
				if (!tAlbedo) tAlbedo = bestFallbackAlbedo ?? bestNonNormalFallback;
				if (!tAlbedo && bestDummyAlbedo && (sb?.blend || sb?.alphaTest) && !tNormal && !tAO && !tRough && !tMetal && !tCC && !tPalette) {
					tAlbedo = bestDummyAlbedo;
				}
				if (tTerrainHeight && tTerrainBase) tAlbedo = tTerrainBase;
			} else if (isPostFx) {
				/* Fullscreen PostFX combine/passthrough: only sample a rendered 3D scene target, never a 1D LUT or bloom strip */
				for (let m = (boundTexMask & 0xff) >>> 0; m !== 0; ) {
					const lsb = (m & -m) >>> 0;
					const u = 31 - Math.clz32(lsb);
					m = (m ^ lsb) >>> 0;
					const tid = boundTexIds[u];
					if (!tid || (hasActivePassTex && activePassTexIds.has(tid)) || (tdAttLen > 0 && tdAtt.includes(tid))) continue;
					const cand = textures.get(tid);
					if (cand && cand.sampleable2dFloat && cand.has3dContent) {
						tAlbedo = cand;
						break;
					}
				}
			} else {
				/* For 2D / UI quads, honor an explicitly bound unit-0 texture without stealing stale textures from units 1..7 */
				const pickId = boundTexIds[0];
				if (pickId) {
					const t0 =
						!(hasActivePassTex && activePassTexIds.has(pickId)) && !(tdAttLen > 0 && tdAtt.includes(pickId))
							? textures.get(pickId)
							: null;
					if (t0 && t0.sampleable2dFloat && (t0.has3dContent || t0.wasUploaded)) {
						tAlbedo = t0;
					} else {
						hasUnready2dTex = true;
					}
				} else {
					for (let m = (boundTexMask & 0xfe) >>> 0; m !== 0; ) {
						const lsb = (m & -m) >>> 0;
						const u = 31 - Math.clz32(lsb);
						m = (m ^ lsb) >>> 0;
						const tid = boundTexIds[u];
						if (!tid || (hasActivePassTex && activePassTexIds.has(tid)) || (tdAttLen > 0 && tdAtt.includes(tid))) continue;
						const cand = textures.get(tid);
						if (cand && cand.sampleable2dFloat && (cand.has3dContent || cand.wasUploaded)) {
							tAlbedo = cand;
							break;
						}
					}
				}
			}

			const useCustom = sb && sb.hasSampler;
			const samplerKey = useCustom ? (sb.samplerKey | 0x1000) : 0;

			let bg = fallbackTexBindGroup;
			if (tAlbedo || hasUnready2dTex || tAO || tRough || tMetal || tCC || tPalette || tOpacity || tNormal || tEmissive || tShadow || tTerrainHeight || tTerrainEmpty || tTerrainLayer || terrainParamsEntry || samplerKey !== 0) {
				const g0 = tAlbedo ? tAlbedo.gen : hasUnready2dTex ? -1 : 0;
				const g1 = tAO ? tAO.gen : 0;
				const g2 = tRough ? tRough.gen : 0;
				const g3 = tMetal ? tMetal.gen : 0;
				const g4 = tCC ? tCC.gen : 0;
				const g5 = tPalette ? tPalette.gen : 0;
				const g6 = tOpacity ? tOpacity.gen : 0;
				const g7 = tNormal ? tNormal.gen : 0;
				const g8 = tEmissive ? tEmissive.gen : 0;
				const g9 = tShadow ? tShadow.gen : 0;
				const g10 = tTerrainHeight ? tTerrainHeight.gen : 0;
				const g11 = tTerrainEmpty ? tTerrainEmpty.gen : 0;
				const g12 = tTerrainLayer ? tTerrainLayer.gen : 0;
				const g13 = terrainParamsEntry ? terrainAtlasGen : 0;
				const g14 = terrainParamsEntry ? terrainParamsEntry.id : 0;
				if (
					lastPbrCacheValid &&
					lastPbrBg &&
					lastPbrGens[0] === samplerKey &&
					lastPbrGens[1] === g0 &&
					lastPbrGens[2] === g1 &&
					lastPbrGens[3] === g2 &&
					lastPbrGens[4] === g3 &&
					lastPbrGens[5] === g4 &&
					lastPbrGens[6] === g5 &&
					lastPbrGens[7] === g6 &&
					lastPbrGens[8] === g7 &&
					lastPbrGens[9] === g8 &&
					lastPbrGens[10] === g9 &&
					lastPbrGens[11] === g10 &&
					lastPbrGens[12] === g11 &&
					lastPbrGens[13] === g12 &&
					lastPbrGens[14] === g13 &&
					lastPbrGens[15] === g14
				) {
					bg = lastPbrBg;
				} else {
					const cacheKey = `${samplerKey}|${g0}|${g1}|${g2}|${g3}|${g4}|${g5}|${g6}|${g7}|${g8}|${g9}|${g10}|${g11}|${g12}|${g13}|${g14}`;
					let entry = pbrBindGroupCache.get(cacheKey);
					if (!entry) {
						if (pbrBindGroupCache.size >= PBR_BG_CACHE_MAX) {
							const oldestKey = pbrBindGroupCache.keys().next().value;
							if (oldestKey !== undefined) pbrBindGroupCache.delete(oldestKey);
						}
						const sampler = useCustom ? getOrCreateSampler(sb.samplerKey) : defaultSampler;
						const newBg = device.createBindGroup({
							layout: texBindGroupLayout,
							entries: [
								{ binding: 0, resource: sampler },
								{ binding: 1, resource: tAlbedo ? getTexSampleView(tAlbedo) : hasUnready2dTex ? fallbackZeroView : fallbackTexView },
								{ binding: 2, resource: tAO ? getTexSampleView(tAO) : fallbackTexView },
								{ binding: 3, resource: tRough ? getTexSampleView(tRough) : fallbackRoughView },
								{ binding: 4, resource: tMetal ? getTexSampleView(tMetal) : fallbackBlackView },
								{ binding: 5, resource: tCC ? getTexSampleView(tCC) : fallbackBlackView },
								{ binding: 6, resource: tPalette ? getTexSampleView(tPalette) : fallbackZeroView },
								{ binding: 7, resource: tOpacity ? getTexSampleView(tOpacity) : fallbackTexView },
								{ binding: 8, resource: tNormal ? getTexSampleView(tNormal) : fallbackFlatNormalView },
								{ binding: 9, resource: tEmissive ? getTexSampleView(tEmissive) : fallbackBlackView },
								{ binding: 10, resource: tShadow ? tShadow.depthOnlyView : fallbackZeroView },
								{ binding: 11, resource: tTerrainHeight ? getTexSampleView(tTerrainHeight) : fallbackZeroView },
								{ binding: 12, resource: tTerrainEmpty ? getTexSampleView(tTerrainEmpty) : fallbackZeroView },
								{ binding: 13, resource: tTerrainLayer ? getTexSampleView(tTerrainLayer) : fallbackZeroView },
								{ binding: 14, resource: terrainParamsEntry && terrainAtlasView ? terrainAtlasView : fallbackTerrainArrView },
								{ binding: 15, resource: terrainSampler },
								{ binding: 16, resource: { buffer: terrainParamsEntry ? terrainParamsEntry.buf : fallbackTerrainParamsBuf } },
							],
						});
						entry = { bg: newBg, gens: [g0, g1, g2, g3, g4, g5, g6, g7, g8, g9, g10, g11, g12] };
						pbrBindGroupCache.set(cacheKey, entry);
					}
					bg = entry.bg;
					lastPbrCacheValid = true;
					lastPbrBg = bg;
					lastPbrGens[0] = samplerKey;
					lastPbrGens[1] = g0;
					lastPbrGens[2] = g1;
					lastPbrGens[3] = g2;
					lastPbrGens[4] = g3;
					lastPbrGens[5] = g4;
					lastPbrGens[6] = g5;
					lastPbrGens[7] = g6;
					lastPbrGens[8] = g7;
					lastPbrGens[9] = g8;
					lastPbrGens[10] = g9;
					lastPbrGens[11] = g10;
					lastPbrGens[12] = g11;
					lastPbrGens[13] = g12;
					lastPbrGens[14] = g13;
					lastPbrGens[15] = g14;
				}
			}

			const hasRealNormal = Boolean(tNormal && (tNormal.width > 4 || tNormal.height > 4));
			const res = {
				bg,
				tex: isTerrainBlend ? (tAlbedo && tAO ? tAO : null) : tAlbedo,
				hasUnready2dTex,
				paletteUseUv1: Boolean(tPalette && tPalette.useUv1),
				albedoIsSrgb: isTerrainBlend ? Boolean(tAO && isSrgbFormat(tAO.fmtId)) : Boolean(tAlbedo && isSrgbFormat(tAlbedo.fmtId)),
				hasNormalMap: hasRealNormal,
				normalIsDxtnm: Boolean(hasRealNormal && tNormal.fmtId === 18),
				emissiveIsSrgb: Boolean(tEmissive && isSrgbFormat(tEmissive.fmtId)),
				hasShadowMap: Boolean(tShadow),
				hasTerrainHeight: Boolean(tTerrainHeight),
			};
			if (!isTerrainBlend) {
				if (isPostFx) matCachePostFx = res;
				else if (is3dGeom) matCache3d = res;
				else matCache2d = res;
			}
			return res;
		}

		function targetHas3dContent(td) {
			if (activeTargetId === 0) return frameColorHas3d;
			if (!td) return false;
			for (const tid of td.attachedTexIds) {
				const t = textures.get(tid);
				if (t && !t.isDepth && t.has3dContent) return true;
			}
			return false;
		}

		function markTarget3dContent(td) {
			if (activeTargetId === 0) {
				frameColorHas3d = true;
				return;
			}
			if (!td || td.marked3d) return;
			if (td.colorFormats.length === 1) {
				for (const tid of td.attachedTexIds) {
					const t = textures.get(tid);
					/* Allow full-resolution rgba16float HDR backbuffers and non-float color targets; exclude small float bloom/lum targets */
					const isColor3dFmt =
						t &&
						!t.isDepth &&
						t.sampleable2dFloat &&
						(!t.gpuFmt.includes("float") || (t.gpuFmt === "rgba16float" && t.width === width && t.height === height));
					if (isColor3dFmt && !t.has3dContent) {
						t.has3dContent = true;
						invalidateMatCache();
					}
				}
			}
			td.marked3d = true;
		}

		function blitTextureToTarget(srcView, srcBg, dstEntry) {
			if (!dstEntry || !dstEntry.renderable || dstEntry.isDepth) return;
			const bp = ensureBlitPipeline(dstEntry.gpuFmt);
			const dstAv = getAttachmentView(dstEntry, 0, 0);
			hasEncodedWork = true;
			const rp = encoder.beginRenderPass({
				colorAttachments: [{ view: dstAv.view, loadOp: "clear", storeOp: "store", clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
			});
			rp.setPipeline(bp);
			rp.setBindGroup(0, srcBg);
			rp.draw(3);
			rp.end();
		}

		let cachedTargetDesc = undefined;

		function invalidateTargetDescCache() {
			cachedTargetDesc = undefined;
		}

		function resolveTargetDescriptor() {
			if (cachedTargetDesc !== undefined) return cachedTargetDesc;
			if (activeTargetId === 0) {
				if (!frameColorView) {
					cachedTargetDesc = null;
					return null;
				}
				cachedTargetDesc = {
					width,
					height,
					colorViews: [frameColorView],
					colorFormats: [swapFormat],
					colorFormatsKey: swapFormat,
					hasColor: true,
					hasNonSrgbColor: !swapFormat.endsWith("-srgb"),
					depthView,
					depthFormat: "depth24plus-stencil8",
					depthTexId: 0,
					clearZBit: (depthClearZ.get(getDepthClearKey(0, width, height)) ?? 1.0) < 0.5 ? 1 : 0,
					marked3d: false,
					sampleCount: 1,
					attachedTexIds: [],
				};
				return cachedTargetDesc;
			}
			if (activeTargetId === 0xffffffff) {
				cachedTargetDesc = null;
				return null;
			}
			const t = targets.get(activeTargetId);
			if (!t) {
				cachedTargetDesc = null;
				return null;
			}

			const colorViews = [];
			const colorFormats = [];
			const attachedTexIds = [];
			let attW = 0;
			let attH = 0;
			let hasColor = false;

			/* Preserve sparse MRT slot indices so Color2 stays at location 2 (E8) */
			for (let slot = 0; slot < t.colorAttachments.length; slot++) {
				const att = t.colorAttachments[slot];
				if (!att || !att.texId) {
					colorViews.push(null);
					colorFormats.push(null);
					continue;
				}
				const tex = textures.get(att.texId);
				if (!tex || !tex.renderable || tex.isDepth) {
					colorViews.push(null);
					colorFormats.push(null);
					continue;
				}
				const av = getAttachmentView(tex, att.mip, att.slice);
				if (attW === 0) {
					attW = av.width;
					attH = av.height;
				} else if (av.width !== attW || av.height !== attH) {
					colorViews.push(null);
					colorFormats.push(null);
					continue;
				}
				colorViews.push(av.view);
				colorFormats.push(tex.gpuFmt);
				attachedTexIds.push(att.texId);
				hasColor = true;
			}
			while (colorViews.length > 0 && colorViews[colorViews.length - 1] === null) {
				colorViews.pop();
				colorFormats.pop();
			}

			let dView = null;
			let dFmt = "none";
			let depthTexId = 0;
			if (t.depthAttachment && t.depthAttachment.texId === 0xfffffffe) {
				/* Reserved Torque sDefaultDepthStencil sentinel -> size-matched shared depth buffer (B6) */
				const dw = attW || width;
				const dh = attH || height;
				attW = dw;
				attH = dh;
				dView = getSharedDepthView(dw, dh);
				dFmt = "depth24plus-stencil8";
			} else if (t.depthAttachment && t.depthAttachment.texId) {
				const dtex = textures.get(t.depthAttachment.texId);
				if (dtex && dtex.isDepth) {
					const av = getAttachmentView(dtex, t.depthAttachment.mip, t.depthAttachment.slice);
					if (attW === 0 || (av.width === attW && av.height === attH)) {
						attW = av.width;
						attH = av.height;
						dView = av.view;
						dFmt = dtex.gpuFmt;
						depthTexId = t.depthAttachment.texId;
						attachedTexIds.push(t.depthAttachment.texId);
					}
				}
			}

			if (!hasColor && !dView) {
				cachedTargetDesc = null;
				return null;
			}
			let hasNonSrgbColor = false;
			let colorFormatsKey = "";
			for (let i = 0; i < colorFormats.length; i++) {
				const fmt = colorFormats[i];
				if (i > 0) colorFormatsKey += ",";
				if (fmt === null) {
					colorFormatsKey += "null";
				} else {
					colorFormatsKey += fmt;
					if (!fmt.endsWith("-srgb")) hasNonSrgbColor = true;
				}
			}
			cachedTargetDesc = {
				width: attW,
				height: attH,
				colorViews,
				colorFormats,
				colorFormatsKey,
				hasColor,
				hasNonSrgbColor,
				depthView: dView,
				depthFormat: dFmt,
				depthTexId,
				clearZBit: (depthClearZ.get(getDepthClearKey(activeTargetId, attW, attH)) ?? 1.0) < 0.5 ? 1 : 0,
				marked3d: false,
				sampleCount: 1,
				attachedTexIds,
			};
			return cachedTargetDesc;
		}

		function applyViewportAndScissor(rp, attW, attH) {
			const vx = Math.max(0, Math.min(viewport[0], attW - 1));
			const vy = Math.max(0, Math.min(viewport[1], attH - 1));
			const vw = Math.max(1, Math.min(viewport[2], attW - vx));
			const vh = Math.max(1, Math.min(viewport[3], attH - vy));
			if (!passState || passState.vpX !== vx || passState.vpY !== vy || passState.vpW !== vw || passState.vpH !== vh) {
				rp.setViewport(vx, vy, vw, vh, 0, 1);
				if (passState) {
					passState.vpX = vx;
					passState.vpY = vy;
					passState.vpW = vw;
					passState.vpH = vh;
				}
			}

			const sb = stateBlocks.get(boundStateBlockId);
			let sx = 0;
			let sy = 0;
			let sw = attW;
			let sh = attH;
			if (sb?.scissorEnable) {
				sx = Math.max(0, Math.min(scissor[0], attW - 1));
				sy = Math.max(0, Math.min(scissor[1], attH - 1));
				sw = Math.max(1, Math.min(scissor[2], attW - sx));
				sh = Math.max(1, Math.min(scissor[3], attH - sy));
			}
			if (!passState || passState.scX !== sx || passState.scY !== sy || passState.scW !== sw || passState.scH !== sh) {
				rp.setScissorRect(sx, sy, sw, sh);
				if (passState) {
					passState.scX = sx;
					passState.scY = sy;
					passState.scW = sw;
					passState.scH = sh;
				}
			}
		}

		function beginPass(forceOpen) {
			if (pass) return pass;
			if (!forceOpen && !pendingClear) return null;
			const td = resolveTargetDescriptor();
			if (!td) {
				pendingClear = null;
				return null;
			}
			hasEncodedWork = true;

			const clearColor = pendingClear?.color ?? { r: 0, g: 0, b: 0, a: 1 };
			const loadColor = pendingClear && (pendingClear.flags & CLEAR_TARGET) ? "clear" : "load";
			const loadDepth = pendingClear && (pendingClear.flags & CLEAR_ZBUFFER) ? "clear" : "load";
			const loadStencil = pendingClear && (pendingClear.flags & CLEAR_STENCIL) ? "clear" : "load";
			const rawZ = pendingClear?.z ?? 1.0;
			const clampedZ = Number.isFinite(rawZ) ? Math.max(0.0, Math.min(1.0, rawZ)) : 1.0;

			const passDesc = {
				colorAttachments: td.colorViews.map((view) =>
					view === null
						? null
						: {
								view,
								loadOp: loadColor,
								storeOp: "store",
								clearValue: clearColor,
							},
				),
			};
			if (td.depthView) {
				passDesc.depthStencilAttachment = {
					view: td.depthView,
					depthLoadOp: loadDepth,
					depthStoreOp: "store",
					depthClearValue: clampedZ,
					...(td.depthFormat === "depth24plus-stencil8"
						? {
								stencilLoadOp: loadStencil,
								stencilStoreOp: "store",
								stencilClearValue: (pendingClear?.stencil ?? 0) & 0xff,
							}
						: {}),
				};
			}
			pendingClear = null;
			activePassTexIds.clear();
			for (const tid of td.attachedTexIds) activePassTexIds.add(tid);
			pass = encoder.beginRenderPass(passDesc);
			passState = {
				pipe: null,
				bg1: null,
				vbBuf: null,
				vbOff: -1,
				ibBuf: null,
				ibFmt: "",
				ibOff: -1,
				vpX: -1,
				vpY: -1,
				vpW: -1,
				vpH: -1,
				scX: -1,
				scY: -1,
				scW: -1,
				scH: -1,
			};
			applyViewportAndScissor(pass, td.width, td.height);
			return pass;
		}

		let off = cmdStart;
		while (off + 8 <= cmdEnd) {
			const op = dv.getUint16(off, true);
			const size = dv.getUint32(off + 4, true);
			if (size < 8 || off + size > cmdEnd) break;
			const p = off + 8;

			switch (op) {
				case OP.INIT_SWAPCHAIN:
				case OP.RESIZE_SWAPCHAIN: {
					endPass();
					pendingClear = null;
					const w = dv.getUint32(p, true);
					const h = dv.getUint32(p + 4, true);
					if (w > 0 && h > 0) configureSwapchain(w, h, deferredDestroy);
					invalidateTargetDescCache();
					viewport = [0, 0, width, height];
					scissor = [0, 0, width, height];
					break;
				}
				case OP.BEGIN_FRAME: {
					/* Preserve dirty-driven cross-frame bound state and unique uniform cursor within packet (A6, E11) */
					endPass();
					pendingClear = null;
					boundShaderId = 0;
					latestCbAlphaTest = false;
					invalidateMatCache();
					break;
				}
				case OP.SET_TARGET: {
					const nextTarget = dv.getUint32(p, true);
					if (nextTarget !== activeTargetId) {
						/* Materialize or drop any pending clear on the outgoing target before switching */
						if (pendingClear) beginPass(true);
						endPass();
						pendingClear = null;
						activeTargetId = nextTarget;
						invalidateTargetDescCache();
						invalidateMatCache();
					}
					break;
				}
				case OP.CLEAR: {
					endPass();
					const flags = dv.getUint32(p, true);
					const r = dv.getFloat32(p + 4, true);
					const g = dv.getFloat32(p + 8, true);
					const b = dv.getFloat32(p + 12, true);
					const a = dv.getFloat32(p + 16, true);
					const z = dv.getFloat32(p + 20, true);
					const stencil = dv.getUint32(p + 24, true);
					if ((flags & CLEAR_ZBUFFER) && Number.isFinite(z)) {
						const curTd = resolveTargetDescriptor();
						const clampedZ = Math.max(0.0, Math.min(1.0, z));
						depthClearZ.set(
							getDepthClearKey(activeTargetId, curTd?.width ?? width, curTd?.height ?? height),
							clampedZ,
						);
						if (curTd) curTd.clearZBit = clampedZ < 0.5 ? 1 : 0;
					}
					if (pendingClear) {
						pendingClear.flags |= flags;
						if (flags & CLEAR_TARGET) pendingClear.color = { r, g, b, a };
						if (flags & CLEAR_ZBUFFER) pendingClear.z = z;
						if (flags & CLEAR_STENCIL) pendingClear.stencil = stencil;
					} else {
						pendingClear = { flags, color: { r, g, b, a }, z, stencil };
					}
					if (flags & CLEAR_TARGET) {
						if (cachedTargetDesc) cachedTargetDesc.marked3d = false;
						if (activeTargetId === 0) {
							frameColorHas3d = false;
						} else {
							const t = targets.get(activeTargetId);
							if (t) {
								for (const att of t.colorAttachments) {
									const te = att?.texId ? textures.get(att.texId) : null;
									if (te) te.has3dContent = false;
								}
							}
						}
					}
					stats.clears++;
					break;
				}
				case OP.SET_VIEWPORT: {
					viewport = [dv.getInt32(p, true), dv.getInt32(p + 4, true), dv.getInt32(p + 8, true), dv.getInt32(p + 12, true)];
					if (pass) {
						const td = resolveTargetDescriptor();
						if (td) applyViewportAndScissor(pass, td.width, td.height);
					}
					break;
				}
				case OP.SET_SCISSOR: {
					scissor = [dv.getInt32(p, true), dv.getInt32(p + 4, true), dv.getInt32(p + 8, true), dv.getInt32(p + 12, true)];
					if (pass) {
						const td = resolveTargetDescriptor();
						if (td) applyViewportAndScissor(pass, td.width, td.height);
					}
					break;
				}
				case OP.CREATE_BUFFER: {
					const id = dv.getUint32(p, true);
					const byteSize = alignUp(Math.max(16, dv.getUint32(p + 4, true)), 4);
					const usageFlags = dv.getUint32(p + 8, true);
					/* COPY_SRC for COPY_BUFFER, and STORAGE on vertex buffers so vehicleCS can write a flexbody's vertices */
					let usage = GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC;
					if (usageFlags & BUF_VERTEX) usage |= GPUBufferUsage.VERTEX | GPUBufferUsage.STORAGE;
					if (usageFlags & BUF_INDEX) usage |= GPUBufferUsage.INDEX;
					if (usageFlags & BUF_UNIFORM) usage |= GPUBufferUsage.UNIFORM;
					if (usageFlags & BUF_STORAGE) usage |= GPUBufferUsage.STORAGE;
					const prev = buffers.get(id);
					if (prev) {
						/* Defer destroy until after queue.submit so earlier commands stay valid */
						deferredDestroy.push(prev.buf);
						stats.bufferBytes = Math.max(0, stats.bufferBytes - prev.size);
						invalidateVehicleDeformBindGroupsForBuffer(id);
					}
					const buf = device.createBuffer({ size: byteSize, usage });
					/* Allocate shadow at creation for index buffers so 2-byte aligned writes never wipe neighbours (E10) */
					const shadow = usageFlags & BUF_INDEX ? new Uint8Array(byteSize) : null;
					buffers.set(id, { buf, size: byteSize, usageFlags, shadow });
					stats.bufferBytes += byteSize;
					break;
				}
				case OP.DESTROY_BUFFER: {
					const id = dv.getUint32(p, true);
					const prev = buffers.get(id);
					if (prev) {
						deferredDestroy.push(prev.buf);
						stats.bufferBytes = Math.max(0, stats.bufferBytes - prev.size);
						buffers.delete(id);
						invalidateVehicleDeformBindGroupsForBuffer(id);
					}
					break;
				}
				case OP.COPY_BUFFER: {
					/* GFXCmdBuffer::copyResource on two buffers, such as a deformable mesh's static indices into its dynamic copy */
					endPass();
					const src = buffers.get(dv.getUint32(p, true));
					const srcOff = dv.getUint32(p + 4, true);
					const dst = buffers.get(dv.getUint32(p + 8, true));
					const dstOff = dv.getUint32(p + 12, true);
					const rawLen = dv.getUint32(p + 16, true);
					if (!src || !dst || src === dst || rawLen === 0 || (srcOff & 3) !== 0 || (dstOff & 3) !== 0) break;
					const len = Math.min(alignUp(rawLen, 4), src.size - srcOff, dst.size - dstOff);
					if (len <= 0 || (len & 3) !== 0) break;
					encoder.copyBufferToBuffer(src.buf, srcOff, dst.buf, dstOff, len);
					hasEncodedWork = true;
					if (src.isVehicleFlex) dst.isVehicleFlex = true;
					if (dst.shadow && src.shadow) dst.shadow.set(src.shadow.subarray(srcOff, srcOff + len), dstOff);
					break;
				}
				case OP.DISPATCH: {
					/* GFXCmdBuffer::dispatch for vehicleCS: kernel, vertex buffer, locators, nodes, vertex count, floats a node */
					const kernel = dv.getUint32(p, true);
					const dstId = dv.getUint32(p + 4, true);
					const locId = dv.getUint32(p + 8, true);
					const nodeId = dv.getUint32(p + 12, true);
					const dst = buffers.get(dstId);
					const locators = buffers.get(locId);
					const nodes = buffers.get(nodeId);
					const vertexCount = dv.getUint32(p + 16, true);
					const nodeStrideFloats = dv.getUint32(p + 20, true);
					if (kernel !== KERNEL_VEHICLE_DEFORM || !dst || !locators || !nodes || vertexCount === 0) break;
					if (nodeStrideFloats !== 3 && nodeStrideFloats !== 4) break;
					if ((dst.buf.usage & GPUBufferUsage.STORAGE) === 0 || (locators.buf.usage & GPUBufferUsage.STORAGE) === 0 || (nodes.buf.usage & GPUBufferUsage.STORAGE) === 0) break;
					dst.isVehicleFlex = true;
					const count = Math.min(vertexCount, Math.floor(dst.size / 64), Math.floor(locators.size / 64));
					if (count === 0) break;
					endPass();
					const pipe = getVehicleDeformPipeline(nodeStrideFloats);
					const bgKey = `${dstId}|${locId}|${nodeId}|${count}|${nodeStrideFloats}`;
					let bgEntry = vehicleDeformBindGroups.get(bgKey);
					if (!bgEntry) {
						const bg = device.createBindGroup({
							layout: pipe.getBindGroupLayout(0),
							entries: [
								{ binding: 0, resource: { buffer: locators.buf, offset: 0, size: count * 64 } },
								{ binding: 1, resource: { buffer: nodes.buf, offset: 0, size: nodes.size } },
								{ binding: 2, resource: { buffer: dst.buf, offset: 0, size: count * 64 } },
							],
						});
						bgEntry = { bg, dstId, locId, nodeId };
						vehicleDeformBindGroups.set(bgKey, bgEntry);
					}
					const cp = encoder.beginComputePass();
					hasEncodedWork = true;
					cp.setPipeline(pipe);
					cp.setBindGroup(0, bgEntry.bg);
					cp.dispatchWorkgroups(Math.ceil(count / 64));
					cp.end();
					stats.dispatches++;
					break;
				}
				case OP.UPLOAD_BUFFER: {
					endPass();
					const id = dv.getUint32(p, true);
					const dstOffset = dv.getUint32(p + 4, true);
					const upOff = dv.getUint32(p + 8, true);
					const rawLen = dv.getUint32(p + 12, true);
					const entry = buffers.get(id);
					if (!entry || rawLen === 0 || dstOffset + rawLen > entry.size) break;

					const alignedDst = (dstOffset & 3) === 0;
					const alignedLen = (rawLen & 3) === 0;
					if (alignedDst && alignedLen && uploadSlice && upOff + rawLen <= STAGING_SIZE && upOff + rawLen <= uploadSlice.byteLength) {
						if (entry.shadow) {
							entry.shadow.set(uploadSlice.subarray(upOff, upOff + rawLen), dstOffset);
						}
						encoder.copyBufferToBuffer(stagingBuffer, upOff, entry.buf, dstOffset, rawLen);
						hasEncodedWork = true;
					} else if (alignedDst && alignedLen && uploadSlice && upOff + rawLen <= uploadSlice.byteLength) {
						// A texture earlier in the packet can push even small meshes past the
						// low-memory staging window. Stage only those ranges, in command order.
						const src = uploadSlice.subarray(upOff, upOff + rawLen);
						if (entry.shadow) entry.shadow.set(src,dstOffset);
						const tmp = device.createBuffer({size:rawLen,usage:GPUBufferUsage.COPY_SRC,mappedAtCreation:true});
						new Uint8Array(tmp.getMappedRange()).set(src);
						tmp.unmap();
						encoder.copyBufferToBuffer(tmp,0,entry.buf,dstOffset,rawLen);
						deferredDestroy.push(tmp);
						hasEncodedWork=true;
						if(renderDiagnosticsEnabled)terrainDiagnostic("staging-overflow",{event:"staging-overflow",upOff,rawLen,id});
					} else if (entry.shadow && uploadSlice && upOff + rawLen <= uploadSlice.byteLength) {
						/* In-order 2-byte aligned 16-bit index upload via transient 4-byte aligned staging buffer (E10) */
						entry.shadow.set(uploadSlice.subarray(upOff, upOff + rawLen), dstOffset);
						const start4 = dstOffset & ~3;
						const end4 = Math.min(entry.size, alignUp(dstOffset + rawLen, 4));
						const spanLen = end4 - start4;
						if (spanLen > 0 && (spanLen & 3) === 0) {
							if (unalignedStagingBuf && spanLen <= UNALIGNED_STAGING_SIZE) {
								if (unalignedStagingCursor + spanLen > UNALIGNED_STAGING_SIZE) {
									flushEncoder();
								}
								const ringOff = unalignedStagingCursor;
								unalignedStagingCursor += spanLen;
								unalignedStagingShadow.set(entry.shadow.subarray(start4, start4 + spanLen), ringOff);
								encoder.copyBufferToBuffer(unalignedStagingBuf, ringOff, entry.buf, start4, spanLen);
								hasEncodedWork = true;
							} else {
								const tmp = device.createBuffer({
									size: spanLen,
									usage: GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
								});
								stats.wbCalls++;
								stats.wbBytes += spanLen;
								stats.wbOtherCalls++;
								stats.wbOtherBytes += spanLen;
								device.queue.writeBuffer(tmp, 0, entry.shadow, start4, spanLen);
								encoder.copyBufferToBuffer(tmp, 0, entry.buf, start4, spanLen);
								hasEncodedWork = true;
								deferredDestroy.push(tmp);
							}
						}
					}
					break;
				}
				case OP.UPDATE_UNIFORM_RING: {
					const upOff = dv.getUint32(p + 8, true);
					const rawLen = dv.getUint32(p + 12, true);
					const copyLen = Math.min(UNIFORM_SLOT_BYTES, rawLen);
					const writeLen = alignUp(Math.max(copyLen, MIN_CB_BYTES), 4);
					if (!uploadSlice || !uploadDv || copyLen === 0 || upOff + copyLen > uploadSlice.byteLength) break;
					latestCbAlphaTest = copyLen >= 512 && uploadDv.getFloat32(upOff + 508, true) > 0.5;
					/* Use unique non-overlapping ring slots with queue.writeBuffer so render passes stay unbroken (E11) */
					if (uniformCursor === inheritedUniformOffset) {
						uniformCursor += UNIFORM_SLOT_BYTES;
					}
					if (uniformCursor + UNIFORM_SLOT_BYTES > UNIFORM_RING_SIZE) {
						/* Flush encoded draws before recycling uniform ring so earlier draws never see overwritten constants */
						flushEncoder();
						uniformCursor = inheritedUniformOffset === 0 ? UNIFORM_SLOT_BYTES : 0;
					}
					const slotOff = uniformCursor;
					uniformCursor += UNIFORM_SLOT_BYTES;
					uniformOffset = slotOff;
					ensureUniformShadow(slotOff + writeLen);
					uniformShadow.set(uploadSlice.subarray(upOff, upOff + copyLen), slotOff);
					if (writeLen > copyLen) {
						uniformShadow.fill(0, slotOff + copyLen, slotOff + writeLen);
					}
					if (uniformDirtyStart < 0 || slotOff < uniformDirtyStart) uniformDirtyStart = slotOff;
					if (slotOff + writeLen > uniformDirtyEnd) uniformDirtyEnd = slotOff + writeLen;
					break;
				}
				case OP.CREATE_TEXTURE: {
					const id = dv.getUint32(p, true);
					pendingMipGenIds.delete(id);
					if (activePassTexIds.has(id)) {
						if (pendingClear) beginPass(true);
						endPass();
					}
					const maxDim = device.limits?.maxTextureDimension2D || 8192;
					const tw = Math.min(maxDim, Math.max(1, dv.getUint32(p + 4, true)));
					const th = Math.min(maxDim, Math.max(1, dv.getUint32(p + 8, true)));
					const layers = Math.max(1, dv.getUint32(p + 12, true));
					const maxMips = Math.floor(Math.log2(Math.max(tw, th))) + 1;
					const mips = Math.min(maxMips, Math.max(1, dv.getUint32(p + 16, true)));
					const samples = Math.max(1, dv.getUint32(p + 20, true));
					const fmtId = dv.getUint32(p + 24, true);
					const bc = isBcFormat(fmtId);
					const isDepth = fmtId === 13 || fmtId === 14 || fmtId === 15;
					const skipMip0 =
						isLowRam &&
						bc &&
						!isDepth &&
						samples === 1 &&
						mips >= 3 &&
						(tw >= 512 || th >= 512) &&
						((tw >> 1) & 3) === 0 &&
						((th >> 1) & 3) === 0;
					let mipShift = skipMip0 ? 1 : 0;
					// Bound large compressed surfaces without discarding the last two mip levels.
					while (skipMip0 && mips-mipShift>2 && (Math.max(tw,th)>>mipShift)>512 &&
						(Math.min(tw,th)>>(mipShift+1))>=4 && ((tw|th)>>(mipShift+1)&3)===0) mipShift++;
					const gpuW = tw >> mipShift;
					const gpuH = th >> mipShift;
					const gpuMips = mips - mipShift;
					const bcDimsOk = (gpuW & 3) === 0 && (gpuH & 3) === 0;
					const needsTranscode = bc && (!hasBC || !bcDimsOk);
					const gpuFmt = needsTranscode
						? isSrgbFormat(fmtId)
							? "rgba8unorm-srgb"
							: "rgba8unorm"
						: FORMAT_MAP[fmtId] ?? "rgba8unorm";
					const renderable = isDepth || !bc || needsTranscode;
					let usage = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC;
					if (!isDepth) usage |= GPUTextureUsage.COPY_DST;
					if (renderable) usage |= GPUTextureUsage.RENDER_ATTACHMENT;
					const prev = textures.get(id);
					if (prev) {
						depthClearZ.delete(`tex:${prev.gen}`);
						purgePbrBindGroupsForGen(prev.gen);
						deferredDestroy.push(prev.tex);
						stats.textureBytes = Math.max(0, stats.textureBytes - prev.estBytes);
					}
					depthClearZ.delete(`id:${id}`);
					invalidateTargetDescCache();
					knownShadowDepthTexIds.delete(id);
					if (lastShadowDepthTexId === id) {
						lastShadowDepthTexId = 0;
						lastShadowDepthTexGen = 0;
					}
					const tex = device.createTexture({
						size: [gpuW, gpuH, layers],
						mipLevelCount: gpuMips,
						sampleCount: samples,
						format: gpuFmt,
						usage,
					});
					const sampleable2dFloat = layers === 1 && !isDepth && !isFloat32Format(gpuFmt);
					const estBytes = gpuW * gpuH * layers * 4;
					const mip0View = gpuMips > 1 ? tex.createView({ dimension: "2d", baseMipLevel: 0, mipLevelCount: 1, baseArrayLayer: 0, arrayLayerCount: 1 }) : null;
					const depthOnlyView =
						isDepth && samples === 1 && layers === 1
							? tex.createView({
									dimension: "2d",
									aspect: "depth-only",
									baseMipLevel: 0,
									mipLevelCount: 1,
									baseArrayLayer: 0,
									arrayLayerCount: 1,
								})
							: null;
					textures.set(id, {
						tex,
						view: tex.createView(),
						mip0View,
						depthOnlyView,
						blitBg: null,
						mipGenBgs: null,
						gen: ++texGenCounter,
						role: TEX_ROLE.UNKNOWN,
						useUv1: false,
						isDummy: false,
						learnedAlphaRef: 0,
						attViews: new Map(),
						width: gpuW,
						height: gpuH,
						layers,
						mipLevels: gpuMips,
						mipShift,
						samples,
						maxUploadedMip: 0,
						mip0Uploaded: false,
						pendingCopyFlush: -1,
						wasUploaded: false,
						wasRendered: false,
						has3dContent: false,
						fmtId,
						gpuFmt,
						bc,
						isDepth,
						renderable,
						sampleable2dFloat,
						needsTranscode,
						estBytes,
					});
					invalidateTargetDescCache();
					invalidateMatCache();
					stats.textureBytes += estBytes;
					break;
				}
				case OP.DESTROY_TEXTURE: {
					const id = dv.getUint32(p, true);
					pendingMipGenIds.delete(id);
					if (activePassTexIds.has(id)) {
						if (pendingClear) beginPass(true);
						endPass();
					}
					const prev = textures.get(id);
					if (prev) {
						depthClearZ.delete(`tex:${prev.gen}`);
						purgePbrBindGroupsForGen(prev.gen);
						deferredDestroy.push(prev.tex);
						stats.textureBytes = Math.max(0, stats.textureBytes - prev.estBytes);
						textures.delete(id);
					}
					depthClearZ.delete(`id:${id}`);
					invalidateTargetDescCache();
					knownShadowDepthTexIds.delete(id);
					if (lastShadowDepthTexId === id) {
						lastShadowDepthTexId = 0;
						lastShadowDepthTexGen = 0;
					}
					const tSliceRec = terrainSliceMap.get(id);
					if (tSliceRec) {
						deferredFreeTerrainSlices.push(tSliceRec.slice);
						terrainSliceMap.delete(id);
					}
					invalidateTargetDescCache();
					invalidateMatCache();
					break;
				}
				case OP.SET_TEXTURE_ROLE: {
					const id = dv.getUint32(p, true);
					const roleFlags = dv.getUint32(p + 4, true);
					const entry = textures.get(id);
					if (entry) {
						entry.role = roleFlags & 0xf;
						entry.useUv1 = (roleFlags & 0x10) !== 0;
						entry.isDummy = (roleFlags & 0x20) !== 0;
						invalidateMatCache();
					}
					break;
				}
				case OP.UPLOAD_TEXTURE: {
					const id = dv.getUint32(p, true);
					const rawMip = dv.getUint32(p + 4, true);
					const entry = textures.get(id);
					const mipShift = entry ? entry.mipShift || 0 : 0;
					if (mipShift > 0 && rawMip < mipShift) break;
					const mip = rawMip - mipShift;
					if (mip > 0) pendingMipGenIds.delete(id);
					/* Flush prior encoded draws before queue.writeTexture so texture updates never reorder ahead of draws */
					flushEncoder();
					const slice = dv.getUint32(p + 8, true);
					const x = dv.getUint32(p + 12, true);
					const y = dv.getUint32(p + 16, true);
					const w = dv.getUint32(p + 20, true);
					const h = dv.getUint32(p + 24, true);
					const rowPitch = dv.getUint32(p + 28, true);
					const upOff = dv.getUint32(p + 32, true);
					const byteLen = dv.getUint32(p + 36, true);
					/* Guard against CPU writes into depth textures, OOB mips/slices/rects, and short buffers (E7, Step 9) */
					if (
						entry &&
						!entry.isDepth &&
						uploadSlice &&
						upOff + byteLen <= uploadSlice.byteLength &&
						mip < entry.mipLevels &&
						slice < entry.layers &&
						w > 0 &&
						h > 0
					) {
						const mw = Math.max(1, entry.width >> mip);
						const mh = Math.max(1, entry.height >> mip);
						const bi = getFormatBlockInfo(entry.fmtId);
						const src = uploadSlice.subarray(upOff, upOff + byteLen);
						if (renderDiagnosticsEnabled && !terrainDiagnosticKeys.has(`height-values-${id}`) && entry.fmtId === 11 && mip === 0 && src.byteLength >= 4) {
							const values = new DataView(src.buffer,src.byteOffset,src.byteLength);
							let min=Infinity,max=-Infinity,nonFinite=0;
							const step=Math.max(1,Math.floor(src.byteLength/4/4096));
							for(let sample=0;sample+4<=src.byteLength;sample+=step*4){const value=values.getFloat32(sample,true);if(Number.isFinite(value)){min=Math.min(min,value);max=Math.max(max,value);}else nonFinite++;}
							terrainDiagnostic(`height-values-${id}`, {event:"heightmap-samples",id,min,max,nonFinite});
						}
						let validUpload = false;
						let copyW = w;
						let copyH = h;
						let effPitch = rowPitch;

						if (entry.needsTranscode) {
							const minBytes = Math.ceil(w / 4) * Math.ceil(h / 4) * bi.blockBytes;
							validUpload = x + w <= mw && y + h <= mh && byteLen >= minBytes;
						} else if (entry.bc) {
							copyW = Math.max(4, alignUp(w, 4));
							copyH = Math.max(4, alignUp(h, 4));
							const blocksX = copyW >> 2;
							const blocksY = copyH >> 2;
							const minRow = blocksX * bi.blockBytes;
							effPitch = rowPitch || minRow;
							const reqBytes = (blocksY > 1 ? (blocksY - 1) * effPitch : 0) + minRow;
							validUpload =
								(x & 3) === 0 &&
								(y & 3) === 0 &&
								x + copyW <= alignUp(mw, 4) &&
								y + copyH <= alignUp(mh, 4) &&
								effPitch >= minRow &&
								byteLen >= reqBytes;
						} else {
							const minRow = w * bi.blockBytes;
							effPitch = rowPitch || minRow;
							const reqBytes = (h > 1 ? (h - 1) * effPitch : 0) + minRow;
							validUpload = x + w <= mw && y + h <= mh && effPitch >= minRow && byteLen >= reqBytes;
						}

						if (validUpload) {
							const wasUploadedBefore = entry.wasUploaded;
							const wasMip0 = entry.mip0Uploaded;
							entry.wasUploaded = true;
							if (mip === 0) entry.mip0Uploaded = true;
							if (mip > entry.maxUploadedMip) {
								const prevMax = entry.maxUploadedMip;
								entry.maxUploadedMip = mip;
								if (prevMax === 0 && entry.layers === 1) {
									/* Switch from mip0View to full mipchain view cleanly via gen bump (D5) */
									purgePbrBindGroupsForGen(entry.gen);
									entry.blitBg = null;
									entry.gen = ++texGenCounter;
									invalidateMatCache();
								}
							}
							if (!wasUploadedBefore || (mip === 0 && !wasMip0)) invalidateMatCache();
							const tSliceRec = terrainSliceMap.get(id);
							if (tSliceRec) {
								tSliceRec.dirty = true;
								invalidateMatCache();
							}
							if (entry.needsTranscode) {
								const rgba = transcodeBcToRgba8(entry.fmtId, src, w, h);
								device.queue.writeTexture(
									{ texture: entry.tex, mipLevel: mip, origin: [x, y, slice] },
									rgba,
									{ bytesPerRow: w * 4, rowsPerImage: h },
									[w, h, 1],
								);
							} else {
								writeTextureSafe(
									{ texture: entry.tex, mipLevel: mip, origin: [x, y, slice] },
									src,
									{ bytesPerRow: effPitch, rowsPerImage: copyH },
									[copyW, copyH, 1],
								);
							}
						} else if (entry.fmtId === 11) {
							terrainDiagnostic(`height-upload-${id}-${mip}`, {event:"height-upload-rejected",id,mip,x,y,w,h,rowPitch,byteLen,width:mw,height:mh});
						}
					}
					break;
				}
				case OP.CREATE_SHADER: {
					const id = dv.getUint32(p, true);
					const codeOff = dv.getUint32(p + 4, true);
					const codeLen = dv.getUint32(p + 8, true);
					if (uploadSlice && codeOff + codeLen <= uploadSlice.byteLength) {
						const codeView =
							typeof SharedArrayBuffer !== "undefined" && uploadSlice.buffer instanceof SharedArrayBuffer
								? uploadSlice.slice(codeOff, codeOff + codeLen)
								: uploadSlice.subarray(codeOff, codeOff + codeLen);
						const text = shaderTextDecoder.decode(codeView);
						if (text.startsWith("family:")) {
							const family = text.slice(7);
							const fam = familyShaders.get(family);
							if (fam) shaders.set(id, { ...fam, id });
							else {
								shaders.set(id, defaultShader);
								if (!missingShaderFamilies.has(family)) {
									missingShaderFamilies.add(family);
									onLog?.(`[beamng-webgpu] Missing shader family ${family}, using fallback\n`);
									if (typeof location === "object" && new URLSearchParams(location.search).get("render_diagnostics") === "1") {
										void fetch("/__beamng-render-diagnostic", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({event:"missing-shader-family",family})}).catch(()=>{});
									}
								}
							}
						} else {
							const mod = device.createShaderModule({ code: text });
							shaders.set(id, { id, vsModule: mod, fsModule: mod, vsEntry: "vs_main", fsEntry: "fs_main", colorOutputCount: 1 });
						}
					}
					invalidatePipelineCache();
					break;
				}
				case OP.DESTROY_SHADER: {
					const id = dv.getUint32(p, true);
					if (id !== 0) shaders.delete(id);
					invalidatePipelineCache();
					break;
				}
				case OP.CREATE_TARGET: {
					/* BGPU v2 payload: id, depth(id,mip,slice), colorCount, colorCount*(id,mip,slice) */
					const id = dv.getUint32(p, true);
					if (id === activeTargetId) {
						/* Materialize pending clear before redefining active target so per-mip/per-face clears are never lost (E6) */
						if (pendingClear) beginPass(true);
						endPass();
						pendingClear = null;
						invalidateMatCache();
					}
					const depthTexId = size >= 24 ? dv.getUint32(p + 4, true) : 0;
					const depthMip = size >= 24 ? dv.getUint32(p + 8, true) : 0;
					const depthSlice = size >= 24 ? dv.getUint32(p + 12, true) : 0;
					const colorCount = size >= 28 ? Math.min(8, dv.getUint32(p + 16, true)) : 0;
					const colorAttachments = [];
					for (let i = 0; i < colorCount; i++) {
						const base = p + 20 + i * 12;
						if (base + 12 > off + size) break;
						const texId = dv.getUint32(base, true);
						const mip = dv.getUint32(base + 4, true);
						const slice = dv.getUint32(base + 8, true);
						colorAttachments.push(texId ? { texId, mip, slice } : null);
					}
					targets.set(id, {
						depthAttachment: depthTexId ? { texId: depthTexId, mip: depthMip, slice: depthSlice } : null,
						colorAttachments,
					});
					if (id === activeTargetId) invalidateTargetDescCache();
					break;
				}
				case OP.DESTROY_TARGET: {
					const id = dv.getUint32(p, true);
					if (id === activeTargetId) {
						if (pendingClear) beginPass(true);
						endPass();
						pendingClear = null;
						invalidateTargetDescCache();
						invalidateMatCache();
					}
					const prevT = targets.get(id);
					if (prevT?.depthAttachment?.texId && prevT.depthAttachment.texId !== 0xfffffffe) {
						depthClearZ.delete(`id:${prevT.depthAttachment.texId}`);
					}
					targets.delete(id);
					depthClearZ.delete(`tgt:${id}`);
					invalidateTargetDescCache();
					knownShadowDepthTexIds.delete(id);
					if (lastShadowDepthTexId === id) {
						lastShadowDepthTexId = 0;
						lastShadowDepthTexGen = 0;
					}
					break;
				}
				case OP.COPY_TEXTURE: {
					const srcId = dv.getUint32(p, true);
					const rawSrcMip = dv.getUint32(p + 4, true);
					const srcSlice = dv.getUint32(p + 8, true);
					const dstId = dv.getUint32(p + 12, true);
					const rawDstMip = dv.getUint32(p + 16, true);
					const dstSlice = dv.getUint32(p + 20, true);
					const reqW = dv.getUint32(p + 24, true);
					const reqH = dv.getUint32(p + 28, true);
					const srcX = size >= 56 ? dv.getUint32(p + 32, true) : 0;
					const srcY = size >= 56 ? dv.getUint32(p + 36, true) : 0;
					const dstX = size >= 56 ? dv.getUint32(p + 40, true) : 0;
					const dstY = size >= 56 ? dv.getUint32(p + 44, true) : 0;
					const s = textures.get(srcId);
					const d = textures.get(dstId);
					const sShift = s ? s.mipShift || 0 : 0;
					const dShift = d ? d.mipShift || 0 : 0;
					if ((sShift > 0 && rawSrcMip < sShift) || (dShift > 0 && rawDstMip < dShift)) break;
					const srcMip = rawSrcMip - sShift;
					const dstMip = rawDstMip - dShift;
					if (pendingClear) beginPass(true);
					endPass();
					if (srcMip > 0 && pendingMipGenIds.has(srcId)) flushPendingMipGens();
					if (
						s &&
						d &&
						!s.isDepth &&
						!d.isDepth &&
						s.gpuFmt === d.gpuFmt &&
						s.samples === d.samples &&
						srcMip < s.mipLevels &&
						dstMip < d.mipLevels &&
						srcSlice < s.layers &&
						dstSlice < d.layers &&
						(srcId !== dstId || srcMip !== dstMip || srcSlice !== dstSlice)
					) {
						const sw = Math.max(1, s.width >> srcMip);
						const sh = Math.max(1, s.height >> srcMip);
						const dw = Math.max(1, d.width >> dstMip);
						const dh = Math.max(1, d.height >> dstMip);
						if (srcX < sw && srcY < sh && dstX < dw && dstY < dh) {
							let cw = Math.min(reqW, sw - srcX, dw - dstX);
							let ch = Math.min(reqH, sh - srcY, dh - dstY);
							let bcAligned = true;
							if (s.bc && !s.needsTranscode) {
								if ((srcX & 3) !== 0 || (srcY & 3) !== 0 || (dstX & 3) !== 0 || (dstY & 3) !== 0) {
									bcAligned = false;
								} else {
									/* Preserve full 2x2 and 1x1 physical BC mip copies; align sub-rects down to 4x4 blocks */
									cw = srcX === 0 && dstX === 0 && cw === sw && cw === dw ? Math.max(4, alignUp(cw, 4)) : cw & ~3;
									ch = srcY === 0 && dstY === 0 && ch === sh && ch === dh ? Math.max(4, alignUp(ch, 4)) : ch & ~3;
								}
							}
							const msaaOk = s.samples === 1 || (srcX === 0 && srcY === 0 && dstX === 0 && dstY === 0 && cw === sw && ch === sh && cw === dw && ch === dh);
							if (bcAligned && cw > 0 && ch > 0 && msaaOk) {
								if (s.has3dContent) d.has3dContent = true;
								if (s.wasUploaded) d.wasUploaded = true;
								if (s.wasRendered) d.wasRendered = true;
								if (dstMip === 0 && (s.mip0Uploaded || s.wasRendered)) {
									d.mip0Uploaded = true;
									d.pendingCopyFlush = stats.flushes;
									hasPendingTerrainCopy = true;
									const tSliceRec = terrainSliceMap.get(dstId);
									if (tSliceRec) tSliceRec.dirty = true;
									if (
										d.mipLevels > 1 &&
										s.mipLevels === 1 &&
										d.samples === 1 &&
										d.layers === 1 &&
										d.renderable &&
										isMipGenAllowlistedFormat(d.gpuFmt) &&
										srcX === 0 &&
										srcY === 0 &&
										dstX === 0 &&
										dstY === 0 &&
										cw === d.width &&
										ch === d.height
									) {
										pendingMipGenIds.add(dstId);
									}
								} else if (dstMip > 0) {
									pendingMipGenIds.delete(dstId);
									if ((s.mip0Uploaded || s.wasRendered) && dstMip > d.maxUploadedMip) {
										const prevMax = d.maxUploadedMip;
										d.maxUploadedMip = dstMip;
										if (prevMax === 0 && d.layers === 1) {
											purgePbrBindGroupsForGen(d.gen);
											d.blitBg = null;
											d.gen = ++texGenCounter;
										}
									}
								}
								invalidateMatCache();
								encoder.copyTextureToTexture(
									{ texture: s.tex, mipLevel: srcMip, origin: [srcX, srcY, srcSlice] },
									{ texture: d.tex, mipLevel: dstMip, origin: [dstX, dstY, dstSlice] },
									[cw, ch, 1],
								);
								hasEncodedWork = true;
							}
						}
					}
					break;
				}
				case OP.CREATE_STATE_BLOCK: {
					const id = dv.getUint32(p, true);
					const flags = dv.getUint32(p + 4, true);
					const cullCode = dv.getUint32(p + 8, true);
					const depthCmpCode = dv.getUint32(p + 12, true);
					const writeMask = size >= 28 ? dv.getUint32(p + 16, true) & 0xf : GPUColorWrite.ALL;
					const srcCode = size >= 32 ? dv.getUint32(p + 20, true) : 1;
					const dstCode = size >= 36 ? dv.getUint32(p + 24, true) : 0;
					const opCode = size >= 40 ? dv.getUint32(p + 28, true) : 0;
					const zBias = size >= 44 ? Math.trunc(dv.getFloat32(p + 32, true)) : 0;
					const zSlopeBias = size >= 48 ? dv.getFloat32(p + 36, true) : 0;
					const cullMap = ["none", "front", "back"];
					const cmpMap = ["never", "less", "equal", "less-equal", "greater", "not-equal", "greater-equal", "always"];
					const blendFactors = [
						"zero",
						"one",
						"src",
						"one-minus-src",
						"src-alpha",
						"one-minus-src-alpha",
						"dst-alpha",
						"one-minus-dst-alpha",
						"dst",
						"one-minus-dst",
						"src-alpha-saturated",
					];
					const blendOps = ["add", "subtract", "reverse-subtract", "min", "max"];
					const blendOp = blendOps[opCode] ?? "add";
					const isMinMax = blendOp === "min" || blendOp === "max";
					const zEnable = (flags & 2) !== 0;
					const zWrite = (flags & 4) !== 0;
					/* Sampler-0 bits packed into flags[8..18] when hasSampler (bit 18) is set; alphaTest in bit 4 + ref[1..255] in bits 24..31 */
					const hasSampler = (flags & (1 << 18)) !== 0;
					const samplerKey = hasSampler ? (flags >>> 8) & 0x3ff : 0;
					const alphaTest = (flags & 16) !== 0;
					const alphaRefByte = (flags >>> 24) & 0xff;
					const alphaTestRef = alphaTest && alphaRefByte > 0 ? (alphaRefByte - 0.5) / 255.0 : 0.0;
					stateBlocks.set(id, {
						cullMode: cullMap[cullCode] ?? "none",
						depthWrite: zEnable ? zWrite : false,
						depthCompare: zEnable ? (cmpMap[depthCmpCode] ?? "less-equal") : "always",
						depthBias: zBias,
						depthBiasSlopeScale: zSlopeBias,
						scissorEnable: (flags & 8) !== 0,
						alphaTest,
						alphaTestRef,
						writeMask: writeMask & 0xf,
						hasSampler,
						samplerKey,
						blend:
							flags & 1
								? {
										color: {
											srcFactor: isMinMax ? "one" : (blendFactors[srcCode] ?? "src-alpha"),
											dstFactor: isMinMax ? "one" : (blendFactors[dstCode] ?? "one-minus-src-alpha"),
											operation: blendOp,
										},
										alpha: {
											srcFactor: isMinMax ? "one" : (blendFactors[srcCode] ?? "one"),
											dstFactor: isMinMax ? "one" : (blendFactors[dstCode] ?? "one-minus-src-alpha"),
											operation: blendOp,
										},
									}
								: null,
					});
					if (id === boundStateBlockId) invalidateMatCache();
					invalidatePipelineCache();
					break;
				}
				case OP.BIND_TEXTURE: {
					const unit = dv.getUint32(p, true);
					const texId = dv.getUint32(p + 4, true);
					if (renderDiagnosticsEnabled && unit >= 28 && unit <= 31 && texId) {
						const texture = textures.get(texId);
						if (unit===30 && texture?.gpuFmt==="rgba8unorm" && !terrainDiagnosticKeys.has("base-"+texId)) terrainReadbacks.set(texId,texture);
						terrainDiagnostic(`terrain-bind-${unit}-${texId}`, {event:"terrain-texture-binding",unit,texId,format:texture?.gpuFmt,width:texture?.width,height:texture?.height,uploaded:texture?.wasUploaded,rendered:texture?.wasRendered});
					}
					if (unit < 32 && boundTexIds[unit] !== texId) {
						boundTexIds[unit] = texId;
						boundTexMask = texId !== 0 ? (boundTexMask | (1 << unit)) : (boundTexMask & ~(1 << unit));
						invalidateMatCache();
					}
					if (unit === 6 && texId !== 0) {
						const shCand = textures.get(texId);
						if (shCand && shCand.isDepth && shCand.depthOnlyView && shCand.samples === 1 && shCand.layers === 1) {
							knownShadowDepthTexIds.add(texId);
							if (lastShadowDepthTexId !== texId || lastShadowDepthTexGen !== shCand.gen) {
								lastShadowDepthTexId = texId;
								lastShadowDepthTexGen = shCand.gen;
								invalidateMatCache();
							}
						}
					}
					break;
				}
				case OP.RESOLVE_TEXTURE: {
					if (pendingClear) beginPass(true);
					endPass();
					const srcId = dv.getUint32(p, true);
					const dstId = dv.getUint32(p + 4, true);
					if (srcId !== 0 && pendingMipGenIds.has(srcId)) flushPendingMipGens();
					const d = textures.get(dstId);
					if (srcId === 0) {
						if (frameColorTex && d && !d.isDepth && d.samples === 1) {
							let copied = false;
							if (swapFormat === d.gpuFmt) {
								encoder.copyTextureToTexture(
									{ texture: frameColorTex },
									{ texture: d.tex },
									[Math.min(width, d.width), Math.min(height, d.height), 1],
								);
								copied = true;
							} else if (frameColorView && d.renderable) {
								if (!frameColorBindGroup) {
									frameColorBindGroup = device.createBindGroup({
										layout: blitBindGroupLayout,
										entries: [
											{ binding: 0, resource: defaultSampler },
											{ binding: 1, resource: frameColorView },
										],
									});
								}
								blitTextureToTarget(frameColorView, frameColorBindGroup, d);
								copied = true;
							}
							if (copied) {
								hasEncodedWork = true;
								if (frameColorHas3d && !d.has3dContent) {
									d.has3dContent = true;
									invalidateMatCache();
								}
							}
						}
						break;
					}
					const s = textures.get(srcId);
					if (s && d && !s.isDepth && !d.isDepth && s.samples === 1 && d.samples === 1 && srcId !== dstId) {
						let copied = false;
						if (s.gpuFmt === d.gpuFmt) {
							encoder.copyTextureToTexture(
								{ texture: s.tex },
								{ texture: d.tex },
								[Math.min(s.width, d.width), Math.min(s.height, d.height), 1],
							);
							hasEncodedWork = true;
							copied = true;
						} else if (s.sampleable2dFloat && s.layers === 1 && d.renderable) {
							if (!s.blitBg) {
								s.blitBg = device.createBindGroup({
									layout: blitBindGroupLayout,
									entries: [
										{ binding: 0, resource: defaultSampler },
										{ binding: 1, resource: getTexSampleView(s) },
									],
								});
							}
							blitTextureToTarget(getTexSampleView(s), s.blitBg, d);
							copied = true;
						}
						if (copied && s.has3dContent && !d.has3dContent) {
							d.has3dContent = true;
							invalidateMatCache();
						}
						if (copied && s.wasRendered && !d.wasRendered) {
							d.wasRendered = true;
							invalidateMatCache();
						}
					}
					break;
				}
				case OP.DESTROY_STATE_BLOCK: {
					const id = dv.getUint32(p, true);
					stateBlocks.delete(id);
					if (id === boundStateBlockId) invalidateMatCache();
					invalidatePipelineCache();
					break;
				}
				case OP.CREATE_VERTEX_DECL: {
					const id = dv.getUint32(p, true);
					const attrCount = size >= 16 ? Math.min(16, dv.getUint32(p + 4, true)) : 0;
					const decl = [];
					for (let i = 0; i < attrCount; i++) {
						const base = p + 8 + i * 16;
						if (base + 16 > off + size) break;
						const stream = dv.getUint32(base, true);
						const loc = dv.getUint32(base + 4, true);
						const fmtCode = dv.getUint32(base + 8, true);
						const byteOff = dv.getUint32(base + 12, true);
						const fmtInfo = DECL_FMT_MAP[fmtCode];
						if (!fmtInfo || (byteOff & 3) !== 0) continue;
						decl.push({ stream, loc, format: fmtInfo.format, bytes: fmtInfo.bytes, offset: byteOff });
					}
					vertexDecls.set(id, decl);
					vdeclAttrCache.clear();
					vdeclFilteredAttrCache.clear();
					invalidatePipelineCache();
					break;
				}
				case OP.BIND_VERTEX_DECL: {
					boundVdeclId = dv.getUint32(p, true);
					break;
				}
				case OP.SET_TERRAIN_LAYERS: {
					const upOff = dv.getUint32(p, true);
					const layerCount = Math.min(16, dv.getUint32(p + 4, true));
					const byteLen = dv.getUint32(p + 8, true);
					if (layerCount === 0 || !uploadSlice || upOff + byteLen > uploadSlice.byteLength || byteLen < 16 + layerCount * 64) {
						currentTerrainLayers = { layerCount: 0, layerSize: 0, layers: [] };
					} else {
						const ldv = new DataView(uploadSlice.buffer, uploadSlice.byteOffset + upOff, byteLen);
						const layerSize = ldv.getFloat32(4, true);
						const layers = [];
						for (let i = 0; i < layerCount; i++) {
							const b = 16 + i * 64;
							layers.push({
								detTexId: ldv.getUint32(b + 0, true),
								macTexId: ldv.getUint32(b + 4, true),
								detId: ldv.getFloat32(b + 8, true),
								detStrength: ldv.getFloat32(b + 12, true),
								detSF: [
									ldv.getFloat32(b + 16, true),
									ldv.getFloat32(b + 20, true),
									ldv.getFloat32(b + 24, true),
									ldv.getFloat32(b + 28, true),
								],
								macId: ldv.getFloat32(b + 32, true),
								macStrength: ldv.getFloat32(b + 36, true),
								detParallax: ldv.getFloat32(b + 40, true),
								flags: ldv.getUint32(b + 44, true),
								macSF: [
									ldv.getFloat32(b + 48, true),
									ldv.getFloat32(b + 52, true),
									ldv.getFloat32(b + 56, true),
									ldv.getFloat32(b + 60, true),
								],
							});
						}
						currentTerrainLayers = { layerCount, layerSize, layers };
					}
					invalidateMatCache();
					break;
				}
				case OP.BIND_SHADER: {
					boundShaderId = dv.getUint32(p, true);
					break;
				}
				case OP.BIND_STATE_BLOCK: {
					const nextSb = dv.getUint32(p, true);
					if (boundStateBlockId !== nextSb) {
						const prevObj = boundStateBlockId ? (stateBlocks.get(boundStateBlockId) ?? null) : null;
						const nextObj = nextSb ? (stateBlocks.get(nextSb) ?? null) : null;
						boundStateBlockId = nextSb;
						if (
							Boolean(prevObj?.hasSampler) !== Boolean(nextObj?.hasSampler) ||
							(prevObj?.samplerKey ?? 0) !== (nextObj?.samplerKey ?? 0) ||
							Boolean(prevObj?.blend) !== Boolean(nextObj?.blend) ||
							Boolean(prevObj?.alphaTest) !== Boolean(nextObj?.alphaTest)
						) {
							invalidateMatCache();
						}
					}
					if (pass) {
						const td = resolveTargetDescriptor();
						if (td) applyViewportAndScissor(pass, td.width, td.height);
					}
					break;
				}
				case OP.BIND_VERTEX_BUFFER: {
					const stream = dv.getUint32(p, true);
					const vbId = dv.getUint32(p + 4, true);
					const vbOff = dv.getUint32(p + 8, true);
					const vbStride = Math.max(12, dv.getUint32(p + 12, true));
					boundStreams.set(stream, { vbId, vbOff, vbStride });
					if (stream === 0) {
						boundVbId = vbId;
						boundVbOffset = vbOff;
						boundVbStride = vbStride;
					}
					break;
				}
				case OP.BIND_INDEX_BUFFER: {
					boundIbId = dv.getUint32(p, true);
					boundIbOffset = dv.getUint32(p + 4, true);
					boundIbFormat = dv.getUint32(p + 8, true) ? "uint32" : "uint16";
					break;
				}
				case OP.DRAW: {
					if (boundShaderId === SHADER_DEFERRED_LIGHT) break;
					const topo = TOPO_MAP[dv.getUint32(p, true)] ?? "triangle-list";
					const startVert = dv.getUint32(p + 4, true);
					const primCount = dv.getUint32(p + 8, true);
					const instCount = Math.max(1, dv.getUint32(p + 12, true));
					const firstInst = dv.getUint32(p + 16, true);
					const vb = buffers.get(boundVbId);
					const td = resolveTargetDescriptor();
					if (vb && td && primCount > 0) {
						if (pendingMipGenIds.size > 0) flushPendingMipGens();
						const isPostFx = boundShaderId === SHADER_POSTFX;
						const isTerrainBlend = boundShaderId === SHADER_TERRAIN_BLEND;
						const is3dGeom = !isPostFx && !isTerrainBlend && primCount > 2 && activeTargetId !== 0;
						const resolved = resolveBoundMaterialBindGroup(is3dGeom, td, isPostFx, isTerrainBlend);
						if ((isPostFx || isTerrainBlend) && !resolved.tex) break;
						const sb = stateBlocks.get(boundStateBlockId) ?? null;
						/* Skip 2D/PostFX quads whose bound texture has no rendered or uploaded content so empty CEF/deferred passes never overwrite the 3D scene */
						if (!is3dGeom && !isTerrainBlend && primCount <= 2 && !resolved.tex && (resolved.hasUnready2dTex || !sb?.blend) && targetHas3dContent(td)) {
							break;
						}
						const rp = beginPass(true);
						if (rp) {
							/* Fullscreen PostFX quads (PFXVert) pack wsEyeRay into NORMAL/TEXCOORD; use vdeclId 0 so clip-space UV and unlit blit stay intact */
							const effVdeclId = isPostFx || (!isTerrainBlend && !is3dGeom && primCount <= 2 && resolved.tex?.has3dContent) ? 0 : boundVdeclId;
							const pipe = resolveDrawPipeline(resolved, sb, effVdeclId, topo, null, td, is3dGeom, Boolean(vb.isVehicleFlex));
							if (!passState || passState.pipe !== pipe) {
								rp.setPipeline(pipe);
								if (passState) passState.pipe = pipe;
							}
							uniformDynOff[0] = uniformOffset;
							rp.setBindGroup(0, uniformBindGroup, uniformDynOff, 0, 1);
							if (!passState || passState.bg1 !== resolved.bg) {
								rp.setBindGroup(1, resolved.bg);
								if (passState) passState.bg1 = resolved.bg;
							}
							if (!passState || passState.vbBuf !== vb.buf || passState.vbOff !== boundVbOffset) {
								rp.setVertexBuffer(0, vb.buf, boundVbOffset);
								if (passState) {
									passState.vbBuf = vb.buf;
									passState.vbOff = boundVbOffset;
								}
							}
							if (isTerrainBlend) rp.draw(4);
							else rp.draw(primitiveToVertexCount(topo, primCount), instCount, startVert, firstInst);
							if (isTerrainBlend) {
								for (const tid of td.attachedTexIds) {
									const at = textures.get(tid);
									if (at && !at.isDepth && !at.wasRendered) {
										at.wasRendered = true;
										invalidateMatCache();
									}
								}
							} else if (is3dGeom || resolved.tex?.has3dContent) {
								markTarget3dContent(td);
							}
							stats.draws++;
						}
					}
					break;
				}
				case OP.DRAW_INDEXED: {
					if (boundShaderId === SHADER_DEFERRED_LIGHT) break;
					const topo = TOPO_MAP[dv.getUint32(p, true)] ?? "triangle-list";
					const primCount = dv.getUint32(p + 4, true);
					const startIdx = dv.getUint32(p + 8, true);
					const baseVert = dv.getInt32(p + 12, true);
					const instCount = Math.max(1, dv.getUint32(p + 16, true));
					const firstInst = dv.getUint32(p + 20, true);
					const vb = buffers.get(boundVbId);
					const ib = buffers.get(boundIbId);
					const td = resolveTargetDescriptor();
					if (vb && ib && td && primCount > 0) {
						if (pendingMipGenIds.size > 0) flushPendingMipGens();
						const isPostFx = boundShaderId === SHADER_POSTFX;
						const isTerrainBlend = boundShaderId === SHADER_TERRAIN_BLEND;
						const is3dGeom = !isPostFx && !isTerrainBlend;
						const resolved = resolveBoundMaterialBindGroup(is3dGeom, td, isPostFx, isTerrainBlend);
						if ((isPostFx || isTerrainBlend) && !resolved.tex) break;
						const rp = beginPass(true);
						if (rp) {
							const sb = stateBlocks.get(boundStateBlockId) ?? null;
							const pipe = resolveDrawPipeline(resolved, sb, isPostFx ? 0 : boundVdeclId, topo, boundIbFormat, td, is3dGeom, Boolean(vb.isVehicleFlex));
							if (!passState || passState.pipe !== pipe) {
								rp.setPipeline(pipe);
								if (passState) passState.pipe = pipe;
							}
							uniformDynOff[0] = uniformOffset;
							rp.setBindGroup(0, uniformBindGroup, uniformDynOff, 0, 1);
							if (!passState || passState.bg1 !== resolved.bg) {
								rp.setBindGroup(1, resolved.bg);
								if (passState) passState.bg1 = resolved.bg;
							}
							if (!passState || passState.vbBuf !== vb.buf || passState.vbOff !== boundVbOffset) {
								rp.setVertexBuffer(0, vb.buf, boundVbOffset);
								if (passState) {
									passState.vbBuf = vb.buf;
									passState.vbOff = boundVbOffset;
								}
							}
							if (
								!passState ||
								passState.ibBuf !== ib.buf ||
								passState.ibFmt !== boundIbFormat ||
								passState.ibOff !== boundIbOffset
							) {
								rp.setIndexBuffer(ib.buf, boundIbFormat, boundIbOffset);
								if (passState) {
									passState.ibBuf = ib.buf;
									passState.ibFmt = boundIbFormat;
									passState.ibOff = boundIbOffset;
								}
							}
							if (isTerrainBlend) rp.draw(4);
							else rp.drawIndexed(primitiveToVertexCount(topo, primCount), instCount, startIdx, baseVert, firstInst);
							if (isTerrainBlend) {
								for (const tid of td.attachedTexIds) {
									const at = textures.get(tid);
									if (at && !at.isDepth && !at.wasRendered) {
										at.wasRendered = true;
										invalidateMatCache();
									}
								}
							} else {
								markTarget3dContent(td);
							}
							stats.draws++;
						}
					}
					break;
				}
				case OP.FENCE_SIGNAL: {
					stats.lastFence = dv.getUint32(p, true);
					break;
				}
				case OP.PRESENT: {
					if (pendingClear) beginPass(true);
					endPass();
					/* Copy persistent offscreen backbuffer into the swapchain only on PRESENT when dimensions match */
					let swapTex = null;
					try {
						swapTex = context?.getCurrentTexture() ?? null;
					} catch (err) {
						if (!presentMismatchWarned) {
							presentMismatchWarned = true;
							onLog?.(`[beamng-webgpu] swapchain getCurrentTexture failed: ${err?.message ?? err}\n`);
						}
					}
					if (swapTex && frameColorTex && swapTex.width === frameColorTex.width && swapTex.height === frameColorTex.height) {
						encoder.copyTextureToTexture({ texture: frameColorTex }, { texture: swapTex }, [frameColorTex.width, frameColorTex.height, 1]);
						hasEncodedWork = true;
						presentedThisPacket = true;
						stats.frames++;
					} else if (swapTex && frameColorTex && !presentMismatchWarned) {
						presentMismatchWarned = true;
						onLog?.(`[beamng-webgpu] swapchain size mismatch (${swapTex.width}x${swapTex.height} vs ${frameColorTex.width}x${frameColorTex.height})\n`);
					}
					break;
				}
				default:
					break;
			}
			off += size;
		}

		if (pendingMipGenIds.size > 0) flushPendingMipGens();
		if (pendingClear) beginPass(true);
		endPass();
		flushUniformShadow();
		flushUnalignedStaging();
		const samples = [];
		let vertexSample;
		if(terrainVertices && terrainVertices.vb.size-terrainVertices.off>=128){
			vertexSample=device.createBuffer({size:128,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
			encoder.copyBufferToBuffer(terrainVertices.vb.buf,terrainVertices.off,vertexSample,0,128);
		}
		if (renderDiagnosticsEnabled) {
			for (const [id,t] of terrainReadbacks) {
				if (textures.get(id)!==t) continue;
				const buf=device.createBuffer({size:256*16,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
				for(let i=0;i<16;i++){
					const origin=[Math.floor(t.width*((i%4)+0.5)/4),Math.floor(t.height*(Math.floor(i/4)+0.5)/4),0];
					encoder.copyTextureToBuffer({texture:t.tex,origin},{buffer:buf,offset:i*256},[1,1,1]);
				}
				samples.push({id,buf});
			}
			terrainReadbacks.clear();
		}
		device.queue.submit([encoder.finish()]);
		if(vertexSample) vertexSample.mapAsync(GPUMapMode.READ).then(()=>{
			terrainDiagnostic("vertices",{event:"vertices",values:Array.from(new Float32Array(vertexSample.getMappedRange()))});
		}).finally(()=>vertexSample.destroy());
		for(const {id,buf} of samples) buf.mapAsync(GPUMapMode.READ).then(()=>{
			const pixels=new Uint8Array(buf.getMappedRange());
			terrainDiagnostic("base-"+id,{event:"terrain-base",id,rgba:Array.from({length:16},(_,i)=>Array.from(pixels.subarray(i*256,i*256+4)))});
		}).catch(()=>terrainDiagnostic("base-"+id,{event:"readback-failed",id})).finally(()=>buf.destroy());
		submitted = true;
		if (presentedThisPacket && !firstPresented) {
			firstPresented = true;
			onFirstFrame?.();
		}
		stats.flushes++;
		if (hasPendingTerrainCopy) {
			hasPendingTerrainCopy = false;
			invalidateMatCache();
		}
		syncSharedStats(presentedThisPacket, (performance.now() - execStartMs) * 1000);
		return { ok: true };
		} finally {
			if (deferredFreeTerrainSlices.length > 0) {
				for (const sl of deferredFreeTerrainSlices) terrainFreeSlices.push(sl);
				deferredFreeTerrainSlices.length = 0;
			}
			for (const res of deferredDestroy) res.destroy();
			if (useErrorScope && device) {
				device.popErrorScope().then((err) => {
					if (err && !disposed) {
						stats.validationErrors++;
						if(renderDiagnosticsEnabled) terrainDiagnostic("validation-"+err.message.slice(0,100),{event:"validation",message:err.message.slice(0,1800)});
						errorScopeArmedUntil = Math.max(errorScopeArmedUntil, stats.flushes + 32);
						onLog?.(`[beamng-webgpu] WebGPU validation error: ${err.message}\n`);
					}
				});
			}
			if (!submitted) {
				try {
					flushUniformShadow();
				} catch {}
				unalignedStagingCursor = 0;
				if (pass) {
					try {
						pass.end();
					} catch {}
				}
			}
		}
	}

	async function hostCall(arg) {
		if (disposed || !arg || typeof arg !== "object") return { ok: false };
		if (arg.op === "probe") {
			try {
				await initDevice();
			} catch {}
			if (disposed || !device) return { ok: false, mode: "d3d11" };
			return { ok: true, mode: "webgpu", deviceGen };
		}
		if (arg.op === "flush") {
			const slot = Number(arg.slot) & 1;
			const expectedEpoch = Number(arg.epoch) >>> 0;
			if (!fs || (typeof fs.readBgpuPacket !== "function" && typeof fs.readFile !== "function")) {
				return { ok: false, error: "host fs unavailable" };
			}
			try {
				const raw =
					typeof fs.readBgpuPacket === "function"
						? await fs.readBgpuPacket(slot, expectedEpoch)
						: await fs.readFile(`/tmp/bgpu-${slot}.bin`);
				if (disposed) return { ok: false, error: "disposed" };
				const pktRes = await executePacket(raw);
				if (!pktRes?.ok) {
					return { ok: false, error: pktRes?.error ?? "packet rejected", fence: stats.lastFence };
				}
				const repW = (!layoutFollowsBacking && observedW) || width;
				const repH = (!layoutFollowsBacking && observedH) || height;
				return { ok: true, cw: repW, ch: repH, frames: stats.frames, fence: stats.lastFence, wgslPack: wgslPack.size };
			} catch (err) {
				onLog?.(`[beamng-webgpu] flush failed: ${err?.message ?? err}\n`);
				return { ok: false, error: String(err?.message ?? err) };
			}
		}
		if (arg.op === "stats") {
			return { ok: true, ...stats };
		}
		return { ok: true };
	}

	function dispose() {
		disposed = true;
		detachResizeObserver();
		observedW = 0;
		observedH = 0;
		layoutFollowsBacking = false;
		clearAllGpuResources();
		device?.destroy();
		device = null;
		deviceInitPromise = null;
		context = null;
	}

	return {
		hostCall,
		setHostContext,
		setObservedSize,
		getCanvas,
		executePacket,
		getStats: () => ({ ...stats, variantCount: defaultVariants.size, variantMasks: Array.from(defaultVariants.keys()) }),
		dispose,
	};
}
