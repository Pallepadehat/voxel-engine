export const PARTICLE_VERTEX = /* glsl */ `#version 300 es
layout(location = 0) in vec3 a_corner;   // unit cube, -0.5..0.5
layout(location = 1) in float a_shade;
layout(location = 2) in vec4 a_instance; // xyz = center (meters), w = size (meters)
layout(location = 3) in vec3 a_color;

uniform mat4 u_viewProjection;
uniform vec3 u_cameraPosition;

out vec3 v_color;
out float v_distance;

void main() {
  vec3 worldPosition = a_instance.xyz + a_corner * a_instance.w;
  v_color = a_color * a_shade;
  v_distance = distance(worldPosition.xz, u_cameraPosition.xz);
  gl_Position = u_viewProjection * vec4(worldPosition, 1.0);
}
`;

export const PARTICLE_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;

in vec3 v_color;
in float v_distance;

uniform vec3 u_fogColor;
uniform vec2 u_fogRange;

out vec4 outColor;

void main() {
  float fog = smoothstep(u_fogRange.x, u_fogRange.y, v_distance);
  outColor = vec4(mix(v_color, u_fogColor, fog), 1.0);
}
`;
