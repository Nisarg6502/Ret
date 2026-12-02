// Footprints pressed into the sand around the walker; the wind slowly fills them in.
import { gl, program, target, FS_VS, fullscreen } from './gl.js';
import src from './glsl/fp.glsl';

export function createFootprints() {
  const pStamp = program(FS_VS, src, '#define STAMP\n'), pFade = program(FS_VS, src, '#define FADE\n');
  const S = 2048, rt = target(S, S, [[gl.RG8, gl.RG, gl.UNSIGNED_BYTE, gl.LINEAR]]);
  gl.bindTexture(gl.TEXTURE_2D, rt.tex[0].tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  const pending = [];
  let fadeAcc = 0;
  const m64 = (x) => ((x % 64) + 64) % 64;
  // id of the 64 m world tile (1..255), matched in the terrain shader
  const tileId = (x, z) => ((((Math.floor(x / 64) * 31 + Math.floor(z / 64) * 17) % 255) + 255) % 255 + 1) / 255;
  return {
    tex: rt.tex[0],
    stamp(x, z, yaw, k = 1) {
      pending.push([x, z, yaw, k]);
    },
    // windFill: 0..1 how fast blowing sand refills prints
    update(dt, windFill) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fb);
      gl.viewport(0, 0, S, S);
      gl.enable(gl.BLEND);
      fadeAcc += dt;
      if (fadeAcc > 0.25) {
        gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
        pFade.use({ uF: Math.exp(-fadeAcc * (0.003 + 0.028 * windFill)) });
        fullscreen();
        fadeAcc = 0;
      }
      if (pending.length) {
        gl.blendEquation(gl.MAX);
        pStamp.use();
        gl.enable(gl.SCISSOR_TEST);
        for (const [x, z, yaw, k] of pending) {
          const cx = m64(x) * 32, cz = m64(z) * 32;
          pStamp.set({ uC: [cx, cz], uYaw: yaw, uK: k, uTile: tileId(x, z) });
          // a print is tiny: draw only around it (and its wrapped copies at the edges)
          for (const ox of [0, -S, S]) for (const oz of [0, -S, S]) {
            const sx = Math.floor(cx + ox - 12), sz = Math.floor(cz + oz - 12);
            if (sx > S || sz > S || sx + 24 < 0 || sz + 24 < 0) continue;
            gl.scissor(sx, sz, 24, 24);
            fullscreen();
          }
        }
        gl.disable(gl.SCISSOR_TEST);
        gl.blendEquation(gl.FUNC_ADD);
        pending.length = 0;
      }
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    origin: (anchor) => [m64(anchor[0]), m64(anchor[1])],
    tile: (anchor) => [Math.floor(anchor[0] / 64), Math.floor(anchor[1] / 64)],
    progs: [pStamp, pFade],
  };
}
