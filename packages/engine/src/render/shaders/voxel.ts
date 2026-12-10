// Shaders live in .ts strings so any bundler can consume the engine without .glsl plugins.
import { LIGHTING_GLSL } from './lighting';

export const VOXEL_VERTEX = /* glsl */ `#version 300 es
layout(location = 0) in vec3 a_position; // chunk-local, in voxels
layout(location = 1) in vec3 a_color;
layout(location = 2) in float a_occlusion;

uniform mat4 u_viewProjection;
uniform vec3 u_chunkOrigin;  // in voxels
uniform float u_voxelSize;   // meters per voxel
uniform vec3 u_cameraPosition;

out vec3 v_color;
out float v_occlusion;
out vec3 v_voxelPosition;
out vec3 v_worldPosition;
out float v_distance;

void main() {
  vec3 voxelPosition = u_chunkOrigin + a_position;
  vec3 worldPosition = voxelPosition * u_voxelSize;

  v_color = a_color;
  v_occlusion = a_occlusion;
  v_voxelPosition = voxelPosition;
  v_worldPosition = worldPosition;
  v_distance = distance(worldPosition.xz, u_cameraPosition.xz);
  gl_Position = u_viewProjection * vec4(worldPosition, 1.0);
}
`;

export const VOXEL_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;

in vec3 v_color;
in float v_occlusion;
in vec3 v_voxelPosition;
in vec3 v_worldPosition;
in float v_distance;

uniform float u_colorVariation;

out vec4 outColor;
${LIGHTING_GLSL}
float hash(vec3 p) {
  p = mod(p, 289.0);
  return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}

void main() {
  // The flat face normal, from screen-space derivatives (no normal attribute needed).
  vec3 normal = normalize(cross(dFdx(v_voxelPosition), dFdy(v_voxelPosition)));

  // Which voxel does this pixel belong to? Greedy quads span many voxels, so step half a voxel
  // into the face and floor. Each voxel gets its own slight brightness, for a chunky look.
  vec3 cell = floor(v_voxelPosition - normal * 0.5);
  float variation = (hash(cell) * 2.0 - 1.0) * u_colorVariation;
  vec3 albedo = v_color * (1.0 + variation);

  vec3 color = shade(albedo, normal, v_worldPosition, v_occlusion);
  outColor = vec4(applyFog(color, v_distance), 1.0);
}
`;
