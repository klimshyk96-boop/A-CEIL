import assert from 'node:assert/strict';import fs from 'node:fs';
// Photo PRO screen contract (v63). Replaces the v62 path-tracing contract: same guarantees, new entry points.
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8'),ui=read('./photo-pro-ui.mjs'),lab=read('./lab.mjs'),html=read('./index.html'),css=read('./lab.css'),bridge=read('../js/rooms/239-aceil-room-3d.js');
// Overlay above the expanded viewer, toolbar visible, no header hiding the controls
assert.match(ui,/z-index:2100/);assert.match(css,/viewer\.expanded\{[^}]*z-index:1000/);assert.match(ui,/class="pro-toolbar"/);assert.doesNotMatch(ui,/<header>/);
// Explicit launch from the normal 3D quick bar and from client mode
assert.match(ui,/button\?\.addEventListener\('click',/);assert.match(ui,/clientButton\?\.addEventListener\('click',/);
assert.match(lab,/setupPhotoPro\(\{button:\$\('quickPhoto'\),clientButton:\$\('clientPhoto'\)/);
assert.match(html,/id="clientPhoto"/);assert.match(html,/id="quickPhoto"/);
// Support check before start, with a visible fallback to Фото HD
assert.match(ui,/proSupport\(ctx\.renderer\)/);assert.match(ui,/\$\('proHD'\)\.hidden=false/);
// Guarded resize while the job runs; the raster renderer canvas is never moved into the overlay
assert.match(lab,/function resize\(\)\{if\(photoBusy\)return/);
assert.doesNotMatch(ui,/stage\.append\(ctx\.renderer|appendChild\(ctx\.renderer/);
// Camera restored after the high-quality rebuild and on return to 3D
assert.match(ui,/roomCamera\.restore\(pose\)/);
// Quality rebuild is redrawn so wall and ceiling visibility match Фото HD
assert.match(lab,/function photoRebuild\(\)\{const busy=photoBusy;build\(\);photoBusy=false;try\{draw\(\);\}finally\{photoBusy=busy;\}\}/);
// Parent dock messages for embedded mode are unchanged
assert.match(bridge,/aceil-3d-photo-mode/);
// Save is only available with a frame; the button state follows the job
assert.match(ui,/\$\('proSave'\)\.disabled=!ready\|\|saving/);assert.match(ui,/id="proShare"/);assert.match(ui,/makePhotoFile\(await created.snapshot\(\),plan\)/);assert.match(ui,/const pending=sharePhoto\(readyFile\)/);assert.match(ui,/quality:'high'/);assert.doesNotMatch(ui,/id="proQuality"|id="proStart"/);assert.doesNotMatch(html,/id="clientImage"|id="photoHD"|Photo PRO/);assert.equal((html.match(/>📷 Зберегти фото<\/button>/g)||[]).length,2);
console.log('PHOTO PRO EMBEDDED PASS — overlay above viewer, toolbar visible, explicit launch from quick and client buttons, support fallback, guarded resize, canvas never moved, camera restore, parent dock messages');
