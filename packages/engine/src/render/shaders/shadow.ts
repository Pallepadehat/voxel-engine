export const SHADOW_VERTEX = /* glsl */ `#version 300 es
layout(location = 0) in vec3 a_position;

uniform mat4 u_lightViewProjection;
uniform mat4 u_model;

void main() {
  gl_Position = u_lightViewProjection * u_model * vec4(a_position, 1.0);
}
`;

export const SHADOW_FRAGMENT = /* glsl */ `#version 300 es
precision mediump float;
void main() {}
`;
