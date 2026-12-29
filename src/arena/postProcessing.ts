import type { ArcRotateCamera } from '@babylonjs/core';
import { DefaultRenderingPipeline, Scene, SSAO2RenderingPipeline } from '@babylonjs/core';
import type { ArenaTheme } from './arenaThemes';

/**
 * Screen-space post-processing: no new meshes/textures/assets, just how the
 * already-built scene gets shaded on the way to the screen. This is the
 * single biggest lever available without a real art pipeline — bloom makes
 * emissive accents (neon, chandelier bulbs, the ring) actually glow instead
 * of being a flat bright color; SSAO adds contact shadows so geometry reads
 * as solid instead of floating; tone mapping + a slight vignette + contrast
 * lift away the "flat shaded primitives" look.
 *
 * Kept deliberately light (no grain, no chromatic aberration, no depth of
 * field) so it stays readable on mid-range mobile GPUs — this is a PWA, not
 * a desktop-only build.
 */
export function applyArenaPostProcessing(scene: Scene, camera: ArcRotateCamera, theme: ArenaTheme): void {
  // Fog: tints distant geometry toward the arena's own mood instead of a
  // hard cut to flat clear color, and hides the floor's tiling repeat seam.
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogColor = theme.fogColor;
  scene.fogDensity = theme.fogDensity;

  const pipeline = new DefaultRenderingPipeline('arena-pipeline', true, scene, [camera]);
  pipeline.samples = 4;

  pipeline.bloomEnabled = true;
  pipeline.bloomThreshold = 0.55;
  pipeline.bloomWeight = 0.5;
  pipeline.bloomKernel = 48;

  pipeline.fxaaEnabled = true;

  pipeline.imageProcessingEnabled = true;
  pipeline.imageProcessing.contrast = 1.15;
  pipeline.imageProcessing.exposure = 1.05;
  pipeline.imageProcessing.vignetteEnabled = true;
  pipeline.imageProcessing.vignetteWeight = 1.4;
  pipeline.imageProcessing.vignetteStretch = 0.4;

  // SSAO2 needs a geometry buffer, which has a real GPU cost — keep its
  // internal render targets at half resolution (the `ratio` option) so it
  // stays affordable on phones.
  const ssao = new SSAO2RenderingPipeline('arena-ssao', scene, { ssaoRatio: 0.5, blurRatio: 0.5 }, [camera]);
  ssao.radius = 1.4;
  ssao.totalStrength = 0.9;
  ssao.base = 0.2;
}
