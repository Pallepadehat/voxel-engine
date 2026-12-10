import { LIGHTING_GLSL } from './lighting';

export const MODEL_VERTEX = /* glsl */ `#version 300 es
layout(location = 0) in vec3 a_position; // model space, meters
layout(location = 1) in vec3 a_color;
layout(location = 2) in float a_occlusion;

uniform mat4 u_model;          // model space -> world space
uniform mat4 u_viewProjection;
uniform vec3 u_cameraPosition;

out vec3 v_color;
out float v_occlusion;
out vec3 v_worldPosition;
out float v_distance;

void main() {
  vec4 worldPosition = u_model * vec4(a_position, 1.0);
  v_color = a_color;
  v_occlusion = a_occlusion;
  v_worldPosition = worldPosition.xyz;
  v_distance = distance(worldPosition.xz, u_cameraPosition.xz);
  gl_Position = u_viewProjection * worldPosition;
}
`;

export const MODEL_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;

in vec3 v_color;
in float v_occlusion;
in vec3 v_worldPosition;
in float v_distance;

uniform float u_fogAmount; // 0 for held items

out vec4 outColor;
${LIGHTING_GLSL}
void main() {
  vec3 normal = normalize(cross(dFdx(v_worldPosition), dFdy(v_worldPosition)));
  vec3 color = shade(v_color, normal, v_worldPosition, v_occlusion);
  outColor = vec4(mix(color, applyFog(color, v_distance), u_fogAmount), 1.0);
}
`;
