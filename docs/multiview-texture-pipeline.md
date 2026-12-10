# Multi-view texture pipeline (visual assets only)

Use a single canonical design per prop. Never assemble unrelated AI views as if they were calibrated photographs. Front/left/back/right should have matching silhouette, ornament locations, proportions and material IDs; avoid background clutter and baked glow. Keep source images and license records. Prefer Guardian Shield first; do not replace the existing procedural engineering twin, teardown, hardware status or physical safety gates.

## Choose a route

- Existing approved geometry, poor texture: Meshy v2 Retexture with 1–4 consistent views, front first. Preserve UV only if inspected; regenerate if invalid; recheck size and origin.
- Missing visual mesh: Meshy v2 Multi-Image to 3D, mesh 7.5, texture 7, PBR, 2K master, triangle remesh target 30k. Provider targets are not guarantees.
- Physical object: photograph matte, stationary object under diffuse light from overlapping angles (start with 40–80 shots around several elevations). COLMAP estimates cameras; OpenMVS or AliceVision Meshroom reconstructs and projects photos to UV; check scale with physical measurement.
- Splat experiment: COLMAP cameras + 3D Gaussian Splatting -> SuGaR textured mesh -> cleanup/remesh/UV/bake. Splats themselves are not UV mesh assets. Keep original splats for review only.
- Local AI paint: Hunyuan3D-Paint 2.1 on a compatible GPU, render depth/normal multi-view from approved mesh, generate consistent materials, project/bake and inpaint. Check model weight license/territory, GPU requirements and commercial terms before production. No engine installed or executed here.
- xatlas or Blender unwrap, pack with padding; if UV changed, rebake rather than attaching old textures. Clean geometry first; inspect overlaps, seams, material boundaries, texel density and all hidden faces. Verify albedo has no baked harsh light, metallic/roughness/normal maps follow glTF conventions. Keep emission separate. Export a master GLB plus 1K web derivative, <=60k hero triangles, <=100k boss; verify mobile performance. No automatic acceptance from counts.

## Meshy CLI (Node 20+)

Example local config (save outside repo, front first):

```json
{"images":["./front.png","./left.png","./back.png","./right.png"]}
```

```sh
node scripts/meshy-texture.mjs generate config.json
# Check dry run, actual API plan, credits and cost before enabling submit.
# Set MESHY_API_KEY in your local environment, never browser or Git.
node scripts/meshy-texture.mjs generate config.json --submit
node scripts/meshy-texture.mjs status TASK_ID
```

For retexture, add either "taskId" (successful API task you own) or "modelUrl" (HTTPS GLB URL), and optional "uvMode": "auto", "preserve", or "regenerate". Run the same commands with retexture rather than generate. Download GLB and texture maps from successful task output before URLs expire; record asset/task ID and actual cost. API balance may differ from web subscription credits; confirm before submitting. No API credentials, credit spend or generated assets verified in this revision. If API unavailable, use Meshy web UI and export GLB manually. No retry or batch spend.

Open dist/texture-lab.html via the static web server (link in Meshy queue). Local file preview, UV0 sample diagram, material map counts and triangle budgets are diagnostics; manual visual approval is still required. Compressed GLBs requiring external decoders are not supported by this first viewer; re-export uncompressed, self-contained GLB. Front/back/side views assume glTF Y-up and chosen front axis. No production deployment or live API test is implied.

## Upstream

- https://docs.meshy.ai/en/api/v2/multi-image-to-3d
- https://docs.meshy.ai/en/api/v2/retexture
- https://github.com/colmap/colmap
- https://github.com/cdcseacave/openMVS (AGPL-3.0; review obligations before integration)
- https://github.com/Anttwo/SuGaR
- https://github.com/jpcy/xatlas (MIT)
- https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1 (review weights terms)
