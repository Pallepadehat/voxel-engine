import { LIGHTING_GLSL } from './lighting';

export const PARTICLE_VERTEX = /* glsl */ `#version 300 es
layout(location = 0) in vec3 a_corner;   // unit cube, -0.5..0.5
layout(location = 1) in vec3 a_normal;
layout(location = 2) in vec4 a_instance; // xyz = center (meters), w = size (meters)
layout(location = 3) in vec3 a_color;

uniform mat4 u_viewProjection;
uniform vec3 u_cameraPosition;

out vec3 v_color;
out vec3 v_normal;
out vec3 v_worldPosition;
out float v_distance;

void main() {
  vec3 worldPosition = a_instance.xyz + a_corner * a_instance.w;
  v_color = a_color;
  v_normal = a_normal;
  v_worldPosition = worldPosition;
  v_distance = distance(worldPosition.xz, u_cameraPosition.xz);
  gl_Position = u_viewProjection * vec4(worldPosition, 1.0);
}
`;

export const PARTICLE_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;

in vec3 v_color;
in vec3 v_normal;
in vec3 v_worldPosition;
in float v_distance;

out vec4 outColor;
${LIGHTING_GLSL}
void main() {
  // Colors above 1 glow: they skip lighting (sparks, fire, muzzle flashes).
  float emissive = step(1.0001, max(v_color.r, max(v_color.g, v_color.b)));
  vec3 lit = shade(v_color, v_normal, v_worldPosition, 1.0);
  vec3 color = mix(lit, min(v_color, vec3(1.0)), emissive);
  outColor = vec4(applyFog(color, v_distance), 1.0);
}
`;
