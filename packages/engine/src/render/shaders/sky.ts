export const SKY_VERTEX = /* glsl */ `#version 300 es
out vec2 v_ndc;

void main() {
  // One triangle that covers the whole screen.
  vec2 position = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0;
  v_ndc = position;
  gl_Position = vec4(position, 1.0, 1.0);
}
`;

export const SKY_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;

in vec2 v_ndc;

uniform mat4 u_inverseViewRotationProjection;
uniform vec3 u_sunDirection;
uniform vec3 u_sunColor;
uniform vec3 u_zenithColor;
uniform vec3 u_horizonColor;
uniform float u_time;
uniform float u_cloudCover; // < 0 = no clouds

out vec4 outColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 5; i++) {
    value += amplitude * noise(p);
    p = p * 2.03 + vec2(17.0, 9.0);
    amplitude *= 0.5;
  }
  return value;
}

void main() {
  vec4 far = u_inverseViewRotationProjection * vec4(v_ndc, 1.0, 1.0);
  vec3 direction = normalize(far.xyz / far.w);
  float height = direction.y;

  // Gradient: horizon color low, deep blue overhead; a little darker below the horizon.
  vec3 color = mix(u_horizonColor, u_zenithColor, pow(clamp(height, 0.0, 1.0), 0.55));
  color = mix(color, u_horizonColor * 0.92, smoothstep(0.0, -0.2, height));

  // Sun: a bright disc with a warm glow around it.
  float toSun = max(dot(direction, u_sunDirection), 0.0);
  color += u_sunColor * (pow(toSun, 600.0) * 0.6 + pow(toSun, 40.0) * 0.18 + pow(toSun, 6.0) * 0.08);
  color = mix(color, vec3(1.0, 0.98, 0.92), smoothstep(0.9993, 0.9997, toSun));

  // Clouds: noise projected onto a flat layer high above, drifting slowly.
  if (u_cloudCover >= 0.0 && height > 0.0) {
    vec2 uv = direction.xz / (height + 0.08) * 1.4 + vec2(u_time * 0.012, u_time * 0.004);
    float density = fbm(uv);
    float cover = smoothstep(1.0 - u_cloudCover * 0.95, 1.05 - u_cloudCover * 0.6, density);
    float shading = 0.82 + 0.18 * smoothstep(0.4, 0.9, fbm(uv + u_sunDirection.xz * 0.08));
    vec3 cloud = mix(u_horizonColor * 0.86, vec3(1.0), shading) + u_sunColor * pow(toSun, 8.0) * 0.25;
    float fadeNearHorizon = smoothstep(0.02, 0.25, height);
    color = mix(color, cloud, cover * fadeNearHorizon * 0.92);
  }

  outColor = vec4(color, 1.0);
}
`;
