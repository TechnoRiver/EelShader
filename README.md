# EelShader

![Ten mottled eels swimming in a white pail of clear water, rendered by EelShader](docs/media/pail.png)

> **This is not a video. The live app generates every pixel of the scene in real time using mathematical functions in GLSL. There isn't a single imported 3D polygon mesh, image texture, or precomputed geometry asset anywhere in the scene. Each eel is sculpted entirely from mathematical signed distance functions (SDFs).**

Follow an eel as it turns along the wall of the pail, or switch to the overhead view to watch the school weave past one another. Change the length of the body, taper the tail or slow the swimming motion to see how each bend travels from head to tail.

## 10-second sample

[![Animated preview of the school swimming in the pail. Select to open the MP4.](docs/media/swimming.webp)](docs/media/swimming.mp4)

[Watch the full-resolution sample (MP4, 10 seconds, 1280 × 720, 24 fps)](docs/media/swimming.mp4)

This clip was rendered from the shader. The screenshots and recordings in `docs/media` are for this README only. The app never loads them.

## Run locally

Open **index.html** in a browser with WebGL 2 and graphics acceleration enabled. Keep the JavaScript files and stylesheet in the same directory. The app works offline with no build step. The separate **EelShader.html** distribution bundles the same app into a single file.

## Screenshots

![EelShader with the Anatomy panel open beside the pail](docs/media/studio.png)

*Anatomy controls let you adjust the eels while they swim or inspect a paused frame.*

| Overhead view | Follow camera |
| --- | --- |
| [![Overhead view of the swimming paths](docs/media/overhead.png)](docs/media/overhead.png) | [![Close-up of a swimming eel showing the procedural skin pattern and fins](docs/media/detail.png)](docs/media/detail.png) |
| Watch the school turn and cross paths. | Inspect the head, fins and mottled skin. |

## Controls

- **Anatomy** changes the entire school while preserving individual differences. Body length ranges from 55% to 145% of each animal's usual length. Other sliders adjust girth, tail taper, head width, eyes, pectoral fins and skin mottling. Double-click a slider to restore its default.
- **Scene** changes the population from 1 to 12, swim speed, wave amplitude, surface ripples and camera elevation. Setting the undulation to zero leaves the gradual turns of the swimming paths.
- **Pail** restores the starting view. **Overhead** looks down from above. **Follow** tracks an eel near the head. Use **Follow next eel** under Scene to switch animals.
- Drag to orbit, Shift-drag or right-drag to pan, and scroll to zoom. Double-click the scene to recenter. Use the zoom buttons on touch screens.
- The transport bar pauses playback, rewinds and scrubs simulation time. The timeline extends as the simulation runs. Space toggles playback when the viewport has focus. F toggles fullscreen. Escape exits fullscreen.
- **Reset** restores the default settings, camera and start time.

## Rendering and export

Auto quality adjusts the preview resolution as the browser measures frame rate. Choose a smaller preview or reduce the population on slower devices. Software-only WebGL can be very slow. Export resolution is independent of preview quality.

PNG captures a clean frame. MP4 and WebM render silent clips frame by frame from the current playhead and camera. Video export needs WebCodecs with the corresponding encoder. If H.264 is unavailable, try WebM in a recent desktop browser. Long, high-resolution exports can take time and use substantial memory. Keep the tab open until the download starts.

## How the scene works

- **swim.js** evaluates periodic cubic B-splines by travel distance and adds a traveling wave along each animal. The wave grows toward the tail. The script calculates positions and radii, constrains them to a rounded rectangle and water depth, and gently separates nearby spines. These parameters go to a WebGL uniform block.
- **field.js** contains the GLSL fragment shader. It sphere-traces tapered round-cone distance fields along each spine, ellipsoid distance bounds for eyes and fins, and a hollow rounded-box SDF for the pail. Bounding spheres reject groups of segments that a ray cannot hit. Water and the supporting plane use analytical plane intersections. Procedural functions create ripple normals, refraction, highlights, shadows, skin markings and surface grain.
- **studio.js** manages playback, camera, controls and export. The only rasterized primitive is a fullscreen triangle generated from the vertex ID to invoke the fragment shader. No scene meshes, vertex assets, images, texture samplers, prerecorded frames or external services are used. The reference photograph and video are not part of the app.
- **mp4-muxer.js** and **webm-muxer.js** package browser-encoded video. Their MIT licenses are included alongside them.

The motion is a kinematic approximation. At crowded settings, eels may briefly intersect. The water uses procedural waves and approximate transmission through the plastic, without a fluid simulation.

## License

EelShader is MIT licensed. See [LICENSE](LICENSE). The bundled mp4-muxer and webm-muxer scripts by Vanilagy keep their own MIT licenses, included alongside those scripts.
