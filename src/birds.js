// A flock over the nearest oasis (and raptors soaring above it), drawn as instanced silhouettes.
import { gl, program } from './gl.js';
import { oasisNear } from './world.js';
import src from './glsl/bird.glsl';

export function createBirds() {
  const prog = program('#define VERT\n' + src, src);
  // body (part 0), inner wings (1) and outer wings (2); x across the wings, z forward
  const P = [
    0, 0, 0.4, 0.06, 0.04, -0.1, -0.06, 0.04, -0.1, // body
    0, 0, 0.18, 0.34, 0, 0.08, 0.05, 0, -0.16, -0.34, 0, 0.08, 0, 0, 0.18, -0.05, 0, -0.16, // inner wings
    0.34, 0, 0.08, 0.85, 0, -0.08, 0.05, 0, -0.16, -0.34, 0, 0.08, -0.05, 0, -0.16, -0.85, 0, -0.08, // outer wings
  ];
  const part = [0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2];
  const data = [];
  for (let i = 0; i < 15; i++) data.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], part[i]);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 16, 12);
  gl.bindVertexArray(null);
  let oa = null, last = [1e9, 0];
  return {
    // returns distance to the flock's oasis (for bird calls)
    draw(VP, cam, uniforms) {
      if (Math.hypot(cam[0] - last[0], cam[2] - last[1]) > 100) (oa = oasisNear(cam[0], cam[2])), (last = [cam[0], cam[2]]);
      if (!oa || oa.d > 3500) return 1e9;
      gl.disable(gl.CULL_FACE);
      prog.use({ ...uniforms, uVP: VP, uCamO: [0, cam[1], 0], uOa: [oa.x - cam[0], oa.z - cam[2], oa.wl, oa.r] });
      gl.bindVertexArray(vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 15, 31);
      gl.bindVertexArray(null);
      return Math.hypot(cam[0] - oa.x, cam[2] - oa.z) - oa.r;
    },
    progs: [prog],
  };
}
