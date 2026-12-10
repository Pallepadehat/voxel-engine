// Shaders live in .ts strings so any bundler can consume the engine without .glsl plugins.

export const VOXEL_VERTEX = /* glsl */ `#version 300 es
layout(location = 0) in vec3 a_position; // chunk-local, in voxels
layout(location = 1) in vec3 a_color;

uniform mat4 u_viewProjection;
uniform vec3 u_chunkOrigin;  // in voxels
uniform float u_voxelSize;   // meters per voxel
uniform vec3 u_cameraPosition;

out vec3 v_color;
out vec3 v_voxelPosition;
out float v_distance;

void main() {
  vec3 voxelPosition = u_chunkOrigin + a_position;
  vec3 worldPosition = voxelPosition * u_voxelSize;

  v_color = a_color;
  v_voxelPosition = voxelPosition;
  v_distance = distance(worldPosition.xz, u_cameraPosition.xz);
  gl_Position = u_viewProjection * vec4(worldPosition, 1.0);
}
`;

export const VOXEL_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;

in vec3 v_color;
in vec3 v_voxelPosition;
in float v_distance;

uniform vec3 u_fogColor;
uniform vec2 u_fogRange;
uniform float u_colorVariation;

out vec4 outColor;

float hash(vec3 p) {
  p = mod(p, 289.0);
  return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}

void main() {
  // Which voxel does this pixel belong to? Greedy quads span many voxels, so we work it out
  // here: take the flat face normal from screen-space derivatives and step half a voxel
  // off the face, then floor. Each voxel gets its own slight brightness, for a chunky look.
  vec3 normal = normalize(cross(dFdx(v_voxelPosition), dFdy(v_voxelPosition)));
  vec3 cell = floor(v_voxelPosition - normal * 0.5);
  float variation = (hash(cell) * 2.0 - 1.0) * u_colorVariation;
  vec3 color = v_color * (1.0 + variation);

  float fog = smoothstep(u_fogRange.x, u_fogRange.y, v_distance);
  outColor = vec4(mix(color, u_fogColor, fog), 1.0);
}
`;
