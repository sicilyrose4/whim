// @ts-nocheck
// Figma shader "Botanical color clouds" (My stack, Figma 250:923), kept verbatim from Figma.

// Property metadata is only used in Figma Design, so this is a no-op.
function defineProperties(
  _component: unknown,
  _properties: unknown,
): void {}

export default function Effect() { }
export function setup(device, frame) {
    var wgsl = `
diagnostic(off,derivative_uniformity);
struct Uniforms {
  frameData: vec4f,
  inputDimsData: vec4f,
  sage: vec4f,
  leafGreen: vec4f,
  paleLime: vec4f,
  softAqua: vec4f,
  cloudScale: vec4f,
  cloudDistortion: vec4f,
  blendSoftness: vec4f,
  grainAmount: vec4f,
};
@group(0) @binding(0) var<uniform> u: Uniforms;

struct VsIn {
  @location(0) pos: vec2f,
  @location(1) uv: vec2f,
};
struct VsOut {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
};

fn cloudHash(p: vec2f) -> f32 {

  var h = fract(vec3f(p.x, p.y, p.x) * vec3f(0.1031, 0.1030, 0.0973));

  h = h + dot(h, h.yzx + vec3f(33.33));

  return fract((h.x + h.y) * h.z);

}

fn cloudNoise(p: vec2f) -> f32 {

  let cell = floor(p);

  let f = fract(p);

  let s = f * f * (3.0 - 2.0 * f);

  return mix(mix(cloudHash(cell), cloudHash(cell + vec2f(1.0, 0.0)), s.x), mix(cloudHash(cell + vec2f(0.0, 1.0)), cloudHash(cell + vec2f(1.0)), s.x), s.y);

}

fn cloudField(p: vec2f) -> f32 {

  return 0.64 * cloudNoise(p) + 0.26 * cloudNoise(p * 2.03 + vec2f(17.4, 8.2)) + 0.10 * cloudNoise(p * 4.1 + vec2f(3.2, 27.5));

}

fn cloudRegion(p: vec2f, center: vec2f, radii: vec2f, angle: f32, softness: f32) -> f32 {

  let d = p - center;

  let q = vec2f(cos(angle) * d.x + sin(angle) * d.y, -sin(angle) * d.x + cos(angle) * d.y) / radii;

  return exp(-0.5 * dot(q, q) / (softness * softness));

}

@vertex fn vs_main(in: VsIn) -> VsOut {
  var out: VsOut;
  out.position = vec4f(in.pos, 0.0, 1.0);
  out.uv = in.uv;
  return out;
}

@fragment fn fs_main(@location(0) outputUv_in: vec2f) -> @location(0) vec4f {
  let time = u.frameData.x;
  let outputUv = outputUv_in;
  let dims = max(u.frameData.yz, vec2f(1.0));
  let inputDims = max(u.inputDimsData.xy, vec2f(1.0));
  let inputTexel = vec2f(1.0) / inputDims;
  let uv = outputUv;
  // texel and aspect are input-relative to match uv. Zoom fills rescale texel
  // alongside their uv redefinition below (see zoomLocal).
  let texel = inputTexel;
  let aspect = inputDims.x / max(inputDims.y, 1.0);
  let sage = u.sage;
  let leafGreen = u.leafGreen;
  let paleLime = u.paleLime;
  let softAqua = u.softAqua;
  let cloudScale = u.cloudScale.x;
  let cloudDistortion = u.cloudDistortion.x;
  let blendSoftness = u.blendSoftness.x;
  let grainAmount = u.grainAmount.x;
  let shortSide = max(min(dims.x, dims.y), 1.0);
  let p = (uv - vec2f(0.5)) * dims / shortSide / cloudScale;
  // a slow loop (time is in seconds, one turn every 40s): the warp circles and the clouds sway a little, then return
  let turn = time * 6.2831853 / 40.0;
  let drift = vec2f(cos(turn), sin(turn));
  let warp = vec2f(cloudField(p * 2.0 + vec2f(31.2, 7.1) + drift * 0.35), cloudField(p * 2.0 + vec2f(8.7, 51.3) + drift.yx * 0.35)) - vec2f(0.5);
  let q = p + warp * cloudDistortion * 0.65 + vec2f(sin(turn), cos(turn * 2.0)) * 0.035;
  let a = cloudRegion(q, vec2f(-0.36, -0.84), vec2f(0.22, 0.40), -0.65, blendSoftness);
  let b = cloudRegion(q, vec2f(0.36, -0.59), vec2f(0.34, 0.50), -0.48, blendSoftness);
  let c = cloudRegion(q, vec2f(0.31, -0.10), vec2f(0.23, 0.38), 0.63, blendSoftness);
  let d = cloudRegion(q, vec2f(-0.30, 0.25), vec2f(0.32, 0.40), -0.65, blendSoftness);
  let e = cloudRegion(q, vec2f(0.34, 0.66), vec2f(0.22, 0.48), 0.63, blendSoftness);
  let f = cloudRegion(q, vec2f(-0.29, 1.02), vec2f(0.30, 0.36), -0.65, blendSoftness);
  let g = cloudRegion(q, vec2f(-0.25, -0.24), vec2f(0.45, 0.36), -0.35, blendSoftness);
  let weights = vec4f(0.19 + g * g * 0.8, 1.7 * (b * b + d * d), 2.2 * (a * a + e * e), 2.15 * (c * c + f * f));
  let total = dot(weights, vec4f(1.0));
  let cloudColor = (sage * weights.x + leafGreen * weights.y + paleLime * weights.z + softAqua * weights.w) / total;
  let grainCell = floor(uv * dims);
  let fleck = cloudHash(grainCell + vec2f(71.7, 13.9));
  let grainTint = mix(leafGreen, paleLime, fleck);
  let grainStrength = grainAmount * (0.24 + 0.50 * abs(fleck - 0.5));
  return mix(cloudColor, grainTint, grainStrength);
}
`;
    frame.state.module = device.createShaderModule({ code: wgsl });
    frame.state.pipeline = null;
    frame.state.pipelineFormat = null;
    frame.state.quad = device.createBuffer({
        size: 6 * 4 * 4,
        usage: GPUBufferUsage.VERTEX,
        mappedAtCreation: true,
    });
    new Float32Array(frame.state.quad.getMappedRange()).set([
        -1, -1, 0, 1,
        1, -1, 1, 1,
        -1, 1, 0, 0,
        -1, 1, 0, 0,
        1, -1, 1, 1,
        1, 1, 1, 0,
    ]);
    frame.state.quad.unmap();
    frame.state.uniformBuf = device.createBuffer({
        size: 160,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
}
export function render(device, frame) {
    var params = frame.params || {};
    function finiteNumber(value, fallback) {
        var num = Number(value);
        return Number.isFinite(num) ? num : fallback;
    }
    function numberParam(name, fallback) {
        return finiteNumber(params[name], fallback);
    }
    function colorParam(name, fallback) {
        var value = params[name] || {};
        return [
            finiteNumber(value.r, fallback[0]),
            finiteNumber(value.g, fallback[1]),
            finiteNumber(value.b, fallback[2]),
            finiteNumber(value.a, fallback[3]),
        ];
    }
    function gradientParam(name, fallback) {
        var value = params[name] || {};
        var stops = Array.isArray(value.stops) && value.stops.length > 0 ? value.stops : fallback;
        // Layout: 8 stop colors (rgba), then 8 positions packed 4-per-vec4, then the live count.
        var out = new Array(44).fill(0);
        var count = Math.min(stops.length, 8);
        for (var i = 0; i < count; i++) {
            var stop = stops[i] || {};
            var color = stop.color || {};
            out[i * 4] = finiteNumber(color.r, 0);
            out[i * 4 + 1] = finiteNumber(color.g, 0);
            out[i * 4 + 2] = finiteNumber(color.b, 0);
            out[i * 4 + 3] = finiteNumber(color.a, 1);
            out[32 + i] = finiteNumber(stop.position, 0);
        }
        out[40] = count;
        return out;
    }
    var output = frame.output || {};
    // Keep the fixed fine printed grain in point space at every render scale.
    var renderScale = Math.max(0.001, finiteNumber(frame.renderScale, 1));
    var width = Math.max(1, finiteNumber(output.physicalWidth, finiteNumber(output.width, 1)) / renderScale);
    var height = Math.max(1, finiteNumber(output.physicalHeight, finiteNumber(output.height, 1)) / renderScale);
    // wall-clock seconds, so the two layers that cross-fade between cards stay in step; still for reduced motion
    var still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var time = still ? 0 : (performance.now() / 1000) % 40;
    var inputWidth = width;
    var inputHeight = height;
    device.queue.writeBuffer(frame.state.uniformBuf, 0, new Float32Array([
        time, width, height, 0,
        inputWidth, inputHeight, 0, 0,
        ...colorParam("sage", [0.6745098233222961, 0.7372549176216125, 0.6078431606292725, 1]),
        ...colorParam("leafGreen", [0.511206328868866, 0.6744478940963745, 0.5139270424842834, 1]),
        ...colorParam("paleLime", [0.9014399647712708, 0.968017578125, 0.7017073035240173, 1]),
        ...colorParam("softAqua", [0.6297814846038818, 0.8196364045143127, 0.8133079409599304, 1]),
        numberParam("cloudScale", 1), 0, 0, 0,
        numberParam("cloudDistortion", 0.45), 0, 0, 0,
        numberParam("blendSoftness", 1), 0, 0, 0,
        numberParam("grainAmount", 0.3), 0, 0, 0,
    ]));
    var outputFormat = frame.output.format;
    if (frame.state.pipeline == null || frame.state.pipelineFormat !== outputFormat) {
        frame.state.pipeline = device.createRenderPipeline({
            layout: 'auto',
            vertex: {
                module: frame.state.module,
                entryPoint: 'vs_main',
                buffers: [{
                        arrayStride: 16,
                        attributes: [
                            { shaderLocation: 0, format: 'float32x2', offset: 0 },
                            { shaderLocation: 1, format: 'float32x2', offset: 8 },
                        ],
                    }],
            },
            fragment: {
                module: frame.state.module,
                entryPoint: 'fs_main',
                targets: [{ format: outputFormat }],
            },
            primitive: { topology: 'triangle-list' },
        });
        frame.state.pipelineFormat = outputFormat;
    }
    var bindGroup = device.createBindGroup({
        layout: frame.state.pipeline.getBindGroupLayout(0),
        entries: [
            { binding: 0, resource: { buffer: frame.state.uniformBuf } },
        ],
    });
    var encoder = device.createCommandEncoder();
    var pass = encoder.beginRenderPass({
        colorAttachments: [{
                view: frame.output.createView(),
                loadOp: 'clear',
                clearValue: { r: 0, g: 0, b: 0, a: 0 },
                storeOp: 'store',
            }],
    });
    pass.setPipeline(frame.state.pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.setVertexBuffer(0, frame.state.quad);
    pass.draw(6);
    pass.end();
    device.queue.submit([encoder.finish()]);
}
defineProperties(Effect, {});

export const manifest = {
  "version": 3,
  "name": "Botanical color clouds",
  "isAnimated": true,
  "usesMouse": false,
  "renderScaleAware": true
}
