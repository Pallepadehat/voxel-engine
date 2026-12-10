/**
 * Shared lighting GLSL, pasted into every lit fragment shader:
 * sun with soft shadow-mapped shadows, sky/ground ambient light scaled by ambient occlusion,
 * filmic (ACES) tone mapping and fog.
 */
export const LIGHTING_GLSL = /* glsl */ `
uniform vec3 u_sunDirection;
uniform vec3 u_sunLight;     // linear color * intensity
uniform vec3 u_skyLight;     // linear
uniform vec3 u_groundLight;  // linear
uniform float u_exposure;
uniform highp sampler2DShadow u_shadowMap;
uniform mat4 u_shadowMatrix;
// x: shadows on (1) or off (0), y: normal offset in meters, z: 1 / shadow map size
uniform vec3 u_shadowParams;
uniform vec3 u_fogColor;
uniform vec2 u_fogRange;

float sunShadow(vec3 worldPosition, vec3 normal) {
  if (u_shadowParams.x < 0.5) return 1.0;
  // Push the lookup off the surface a little so faces don't shadow themselves (acne).
  vec4 clip = u_shadowMatrix * vec4(worldPosition + normal * u_shadowParams.y, 1.0);
  vec3 coord = clip.xyz * 0.5 + 0.5;
  if (coord.z > 1.0) return 1.0;

  // 3x3 taps, each a hardware-filtered 2x2 compare: soft edges for cheap.
  float lit = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      vec2 offset = vec2(float(x), float(y)) * u_shadowParams.z;
      lit += texture(u_shadowMap, vec3(coord.xy + offset, coord.z - 0.0004));
    }
  }
  lit /= 9.0;

  // Fade out toward the edge of the shadowed area instead of cutting off.
  vec2 edge = min(coord.xy, 1.0 - coord.xy);
  float fade = smoothstep(0.0, 0.1, min(edge.x, edge.y));
  return mix(1.0, lit, fade);
}

vec3 toLinear(vec3 color) {
  return pow(color, vec3(2.2));
}

vec3 toneMap(vec3 color) {
  color *= u_exposure;
  color = clamp((color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14), 0.0, 1.0);
  return pow(color, vec3(1.0 / 2.2));
}

/** albedo: sRGB surface color. occlusion: 0 (fully occluded) .. 1 (open). */
vec3 shade(vec3 albedo, vec3 normal, vec3 worldPosition, float occlusion) {
  float facing = dot(normal, u_sunDirection);
  float sun = facing > 0.0 ? facing * sunShadow(worldPosition, normal) : 0.0;
  vec3 ambient = mix(u_groundLight, u_skyLight, normal.y * 0.5 + 0.5);
  vec3 light = ambient * occlusion + u_sunLight * sun;
  return toneMap(toLinear(albedo) * light);
}

vec3 applyFog(vec3 color, float distanceXZ) {
  return mix(color, u_fogColor, smoothstep(u_fogRange.x, u_fogRange.y, distanceXZ));
}
`;
