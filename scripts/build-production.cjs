'use strict';
/*
 * Production-only static optimization. Keep source classic scripts and
 * stylesheet order intact. Never wrap global scripts or rename identifiers.
 * Only adjacent scripts proven to be standalone IIFEs can share a request.
 * Build output is tested by the same browser harness as the source.
 */
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const assert=require('node:assert/strict'),esbuild=require('esbuild'),acorn=require('acorn'),postcss=require('postcss');
const root=path.resolve(__dirname,'..'),out=path.join(root,'dist');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const write=(p,s)=>{const f=path.join(out,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s);};
const version=read('VERSION').trim();
assert.match(version,/^[0-9a-z-]+$/i);
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
for(const name of ['assets','js','vendor','calculator'])fs.cpSync(path.join(root,name),path.join(out,name),{recursive:true});
require('node:child_process').execFileSync(process.execPath,[path.join(root,'3d-lab/measurement-focus.test.cjs')],{stdio:'inherit'});
require('node:child_process').execFileSync(process.execPath,[path.join(root,'3d-lab/mobile-tools.test.cjs')],{stdio:'inherit'});
require('node:child_process').execFileSync(process.execPath,[path.join(root,'3d-lab/measurement-keypad.test.cjs')],{stdio:'inherit'});
// Experimental page, separate from editor startup.
if(fs.existsSync(path.join(root,'3d-lab/history-lexical.test.cjs')))require('node:child_process').execFileSync(process.execPath,[path.join(root,'3d-lab/history-lexical.test.cjs')],{stdio:'inherit'});
for(const test of ['model.test.mjs','room-scene.test.mjs','cloud-projects.test.mjs','camera-math.test.mjs','room-camera.test.mjs','walk-math.test.mjs','project-profiles.test.mjs','presentation.test.mjs','room-reference.test.mjs','room-polish.test.mjs','startup.test.mjs','settings-ui.test.mjs','light-temperature.test.mjs','editor-bridge.test.mjs','nomen-startup-guard.test.mjs','interior-framing.test.mjs','linear-diffuse.test.mjs','embedded-settings.test.mjs','classic-insert.test.mjs','material-polish.test.mjs','premium-films.test.mjs','custom-fixture.test.mjs','custom-scene.test.mjs','native-detail.test.mjs','fixture-finish.test.mjs','reference-fixtures.test.mjs','wall-cornice.test.mjs','wall-openings.test.mjs','opening-tap.test.mjs','opening-finish.test.mjs','opening-render.test.mjs','sash-cornice.test.mjs','curved-room.test.mjs','realism-polish.test.mjs','daylight-field.test.mjs','global-preview.test.mjs','cornice-strip-ui.test.mjs','door-jamb.test.mjs','photo-render.test.mjs','photo-pro.test.mjs','photo-share.test.mjs','photo-embedded.test.mjs','surface-track-joint.test.mjs','closed-track.test.mjs'])if(fs.existsSync(path.join(root,'3d-lab',test)))require('node:child_process').execFileSync(process.execPath,[path.join(root,'3d-lab',test)],{stdio:'inherit'});
if(fs.existsSync(path.join(root,'3d-lab/detail-spec.test.mjs')))require('node:child_process').execFileSync(process.execPath,[path.join(root,'3d-lab/detail-spec.test.mjs')],{stdio:'inherit'});
fs.mkdirSync(path.join(out,'3d-lab'),{recursive:true});
for(const f of ['index.html','lab.css'])fs.copyFileSync(path.join(root,'3d-lab',f),path.join(out,'3d-lab',f));
const labAuth=read('js/auth/033-aceil-supabase-auth-offline-access.js').match(/SUPABASE_URL="([^"]+)",SUPABASE_ANON="([^"]+)"/);
assert(labAuth,'LAB public client config not found');const labClaims=JSON.parse(Buffer.from(labAuth[2].split('.')[1],'base64url').toString('utf8'));assert.equal(labClaims.role,'anon');
fs.writeFileSync(path.join(out,'3d-lab/cloud-config.json'),JSON.stringify({url:labAuth[1],key:labAuth[2]}));
esbuild.buildSync({entryPoints:[path.join(root,'3d-lab/lab.mjs')],outfile:path.join(out,'3d-lab/lab.js'),bundle:true,format:'esm',minify:true,target:'es2020',legalComments:'inline'});
const labGzip=zlib.gzipSync(fs.readFileSync(path.join(out,'3d-lab/lab.js'))).length;
assert(labGzip<=500*1024,'3D LAB gzip exceeds 500 KiB');
console.log('3D LAB gzip:',labGzip,'bytes');
// Claude's isolated WebGL smoke page belongs only to preview deployments.
if(process.env.VERCEL_ENV==='preview'&&fs.existsSync(path.join(root,'preview/lab-test/index.html'))){
 fs.mkdirSync(path.join(out,'preview/lab-test'),{recursive:true});
 fs.copyFileSync(path.join(root,'preview/lab-test/index.html'),path.join(out,'preview/lab-test/index.html'));
 console.log('CUSTOM LIGHTING WEBGL PREVIEW INCLUDED');
}
require('node:child_process').execFileSync(process.execPath,[path.join(root,'tests/custom-lighting-core.test.cjs')],{stdio:'inherit'});
require('node:child_process').execFileSync(process.execPath,[path.join(root,'tests/single-project-profile-isolation.test.cjs')],{stdio:'inherit'});

for(const name of ['index.html','sw.js','VERSION','manifest.webmanifest','robots.txt','sitemap.xml','favicon.ico','404.html']){
 if(fs.existsSync(path.join(root,name)))fs.copyFileSync(path.join(root,name),path.join(out,name));
}
function walk(dir){
 return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
}
const bytes=s=>Buffer.byteLength(s),gzip=s=>zlib.gzipSync(s,{level:9}).length;
const stats={version,files:0,rawBefore:0,rawAfter:0,gzipBefore:0,gzipAfter:0,bundles:[],criticalCssBytes:0,cssFallbacks:[],criticalMode:'blocking-fallback'};
function minify(source,file,loader){
 const result=esbuild.transformSync(source,{loader,sourcefile:file,target:'esnext',
   minifyWhitespace:true,minifySyntax:false,minifyIdentifiers:false,legalComments:'inline',charset:'utf8'});
 // In classic scripts, top-level names and lexical bindings cross file boundaries.
 // No bundler format, tree-shaking, property mangling, or syntax lowering.
 if(loader==='css'&&result.warnings.length){
  stats.cssFallbacks.push({file,reason:result.warnings[0].text});
  return source;
 }
 const text=result.code;
 if(loader==='js')acorn.parse(text,{ecmaVersion:'latest',sourceType:'script'});
 return bytes(text)<bytes(source)?text:source;
}
for(const folder of ['js','assets','calculator']){
 for(const file of walk(path.join(root,folder))){
  const rel=path.relative(root,file).split(path.sep).join('/');
  if(!/\.(js|css)$/.test(rel)||/\.min\.(js|css)$/.test(rel))continue;
  const source=fs.readFileSync(file,'utf8');
  let text=source;
  try{text=minify(source,rel,rel.endsWith('.css')?'css':'js')}
  catch(error){
   if(!rel.endsWith('.css'))throw error;
   stats.cssFallbacks.push({file:rel,reason:String(error.message||error).slice(0,200)});
  }
  stats.files++;stats.rawBefore+=bytes(source);stats.rawAfter+=bytes(text);
  stats.gzipBefore+=gzip(source);stats.gzipAfter+=gzip(text);write(rel,text);
 }
}
let html=read('index.html');
const scriptRE=/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g;
const entries=Array.from(html.matchAll(scriptRE),m=>({tag:m[0],url:m[1],start:m.index,end:m.index+m[0].length,file:m[1].split('?')[0]}));
const runtime=JSON.parse(read('scripts/runtime-order.json'));
assert.deepEqual(entries.map(e=>e.file),runtime,'canonical runtime order changed');
const markupWithoutTags=html.replace(scriptRE,'');
const runtimeText=entries.filter(e=>!e.file.startsWith('vendor/')).map(e=>read(e.file)).join('\n');
function isIife(node){
 if(node.type==='EmptyStatement')return true;
 if(node.type!=='ExpressionStatement')return false;
 let e=node.expression;
 if(e.type==='UnaryExpression'&&['!','+','-','void','~'].includes(e.operator))e=e.argument;
 return e.type==='CallExpression'&&['FunctionExpression','ArrowFunctionExpression'].includes(e.callee.type);
}
function eligible(e){
 if(!e.file.startsWith('js/')||!/^\?v=[^&]+$/.test(e.url.slice(e.file.length))||!/^<script\s+defer\b/.test(e.tag))return false;
 // Keep source-path/version-sensitive loaders and SW precached files independent.
 if(/(?:229-aceil-theme-selector|230-aceil-project-archive)\.js$/.test(e.file))return false;
 const source=read(e.file),id=(e.tag.match(/\bid="([^"]+)"/)||[])[1];
 if(bytes(source)>48*1024||/currentScript|document\s*\.\s*scripts|getElementsByTagName\s*\(\s*['"]script|sourceMappingURL|queueMicrotask|\bPromise\b|\basync\b|\.then\s*\(/.test(source))return false;
 if(id&&(markupWithoutTags.includes(id)||runtimeText.includes(id)))return false;
 // Do not merge tags with attributes whose meaning would be lost.
 if(!/^<script\s+defer(?:\s+id="[^"]+")?\s+src="[^"]+"><\/script>$/.test(e.tag))return false;
 const ast=acorn.parse(source,{ecmaVersion:'latest',sourceType:'script'});
 return ast.body.length>0&&ast.body.every(isIife);
}
const groups=[];let group=[],size=0;
function flush(){if(group.length>1)groups.push(group);group=[];size=0;}
for(const e of entries){
 const n=bytes(read(e.file));
 if(!eligible(e)){flush();continue;}
 if(group.length&&(html.slice(group.at(-1).end,e.start).trim()!==''||group.length>=8||size+n>120*1024))flush();
 group.push(e);size+=n;
}
flush();
const replacements=[];
groups.forEach((g,i)=>{
 const file='assets/runtime/aceil-startup-'+String(i+1).padStart(3,'0')+'.js';
 const source=g.map(e=>fs.readFileSync(path.join(out,e.file),'utf8')).join('\n;\n');
 acorn.parse(source,{ecmaVersion:'latest',sourceType:'script'});
 write(file,source);
 const tag='<script defer src="'+file+'?v='+version+'"></script>';
 replacements.push({start:g[0].start,end:g.at(-1).end,tag});
 stats.bundles.push({file,modules:g.map(e=>e.file),bytes:bytes(source),gzip:gzip(source)});
});
for(const r of replacements.reverse())html=html.slice(0,r.start)+r.tag+html.slice(r.end);
stats.sourceScripts=entries.length;
stats.productionScripts=Array.from(html.matchAll(scriptRE)).length;
assert(stats.productionScripts<stats.sourceScripts,'no independent scripts were consolidated');

// Critical styles for the existing login markup. Full styles stay present,
// in their original cascade order, immediately after the auth subtree (not
// in the render-blocking head). The deferred classic runtime remains ordered.
// Only select rules that can match login nodes or the global CSS reset.
function extractCritical(){
const authStart=html.indexOf('<div id="authScreen"');
const authEnd=html.indexOf('<div id="syncBadge"',authStart);
assert(authStart>=0&&authEnd>authStart,'auth markup boundary not found');
const auth=html.slice(authStart,authEnd);
const names=new Set(['rp-home-pro','hidden','is-open','auth-locked','aceil-hide','aceil-spin','aceil-label','aceilBootOverlay','aceilBootOverlayStyle']);
for(const m of auth.matchAll(/\b(?:id|class)="([^"]+)"/g))m[1].split(/\s+/).forEach(n=>names.add(n));
function relevant(selector){
 const tokens=Array.from(selector.matchAll(/[.#]([-\w\u0080-\uFFFF]+)/g),m=>m[1]);
 if(!tokens.length)return true;
 if(tokens.every(n=>names.has(n)))return true;
 // Dynamic password visibility, translated login controls and auth states.
 return /(?:#authScreen|[.#](?:rm-auth|rm-pwd|rm-dark|rm-google|rm-classic|rm-bp|rm-lang|aceil-auth|aceil-a-mark|aceilPwReset|wm-))/.test(selector);
}
const stylePaths=['assets/app.css','assets/theme.css','assets/layout.css','assets/theme-mode.css'];
const critical=postcss.root();
function collect(container,target){
 for(const node of container.nodes||[]){
  if(node.type==='rule'){
   const selectors=node.selectors.filter(relevant);
   if(selectors.length){const clone=node.clone();clone.selectors=selectors;target.append(clone);}
  }else if(node.type==='atrule'){
   if(/^(?:-webkit-)?keyframes$|^font-face$|^property$/i.test(node.name))target.append(node.clone());
   else if(node.nodes&&/^(media|supports|layer|container)$/i.test(node.name)){
    const clone=node.clone({nodes:[]});collect(node,clone);if(clone.nodes.length)target.append(clone);
   }
  }
 }
}
for(const file of stylePaths){
 const selected=postcss.root();collect(postcss.parse(read(file)),selected);
 // Inline CSS is resolved against /, not /assets/. Preserve relative URLs.
 selected.walkDecls(d=>{
  d.value=d.value.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/g,(all,q,u)=>{
   if(/^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(u))return all;
   return 'url("'+new URL(u,'https://aceil.invalid/'+file).pathname+'")';
  });
 });
 critical.append(selected.nodes);
}
const criticalCss=minify(critical.toString(),'auth-critical.css','css');
assert(!/<\/style/i.test(criticalCss),'unsafe style terminator');
assert(criticalCss.includes('#authScreen'),'critical login stylesheet empty');
stats.criticalCssBytes=bytes(criticalCss);
stats.criticalCssGzip=gzip(criticalCss);
assert(stats.criticalCssGzip<24*1024,'critical CSS must remain small');
const headEnd=html.indexOf('</head>');
assert(headEnd>0);
let head=html.slice(0,headEnd),body=html.slice(headEnd);
const blocking=[];
for(const p of stylePaths.slice(0,2)){
 const match=head.match(new RegExp('<link\\b[^>]*href="'+p.replace('.','\\.')+'\\?[^"]+"[^>]*>'));
 assert(match,'expected head stylesheet: '+p);blocking.push(match[0]);head=head.replace(match[0],'');
}
// Preserve the original order: app.css -> theme.css -> split-screen style -> layout.css -> theme-mode.css.
const split=head.match(/<style id="aceil-all-split-v14-css">[\s\S]*?<\/style>/);
assert(split,'split-screen style missing');head=head.replace(split[0],'');
head+='<style id="aceil-auth-critical">'+criticalCss+'</style>\n';
assert(body.includes('<div id="syncBadge"'));
body=body.replace('<div id="syncBadge"',blocking.join('\n')+'\n'+split[0]+'\n<div id="syncBadge"');
return head+body;
}
try{const candidate=extractCritical();html=candidate;stats.criticalMode='extracted'}catch(error){
 stats.criticalCssBytes=0;stats.criticalCssGzip=0;stats.criticalFallback=String(error.message||error).slice(0,300);
 console.warn('CRITICAL_CSS_FALLBACK '+stats.criticalFallback);
}
// All local mutable script/style URLs must use the current build ID, even
// when an independent legacy loader has other query parameters. Vercel serves
// these assets as immutable; stale URLs can retain old code on installed PWAs.
const localAssetTag=/(<(?:script|link)\b[^>]*?\b(?:src|href)=")((?:\/)?(?:js|assets|calculator)\/[^"#?]+\.(?:js|css))([^"#]*)(?=")/g;
html=html.replace(localAssetTag,(_,prefix,file,query)=>prefix+file+(/[?&]v=/.test(query)?query.replace(/([?&]v=)[^&]*/g,'$1'+version):(query?query+'&v=':'?v=')+version));
for(const match of html.matchAll(localAssetTag)){
 const params=new URLSearchParams(match[3].slice(1));
 assert.equal(params.get('v'),version,'stale production asset URL: '+match[2]);
}
assert(html.includes('175-aceil-side-input-stepper.js?fix=modal-tap-1&v='+version),'measurement keypad must have a fresh immutable URL');
assert(html.includes('aceil-pwa-update-'+version),'PWA reload guard must match release');
assert(html.includes('/sw.js?v='+version),'PWA registration must match release');
write('index.html',html);

// Preserve standalone calculator URL and ensure any optimized asset gets
// a fresh immutable URL with the same app version.
const calculatorHtml=path.join(out,'calculator','index.html');
if(fs.existsSync(calculatorHtml)){
 const text=fs.readFileSync(calculatorHtml,'utf8').replace(/((?:src|href)="(?:\.\.\/)?[^"]+\.(?:js|css)\?v=)[^"&]+/g,'$1'+version);
 fs.writeFileSync(calculatorHtml,text);
}
stats.htmlBefore=bytes(read('index.html'));stats.htmlAfter=bytes(html);
stats.htmlGzipBefore=gzip(read('index.html'));stats.htmlGzipAfter=gzip(html);
function scriptGzip(sourceHtml,dir){
 return Array.from(sourceHtml.matchAll(scriptRE),m=>m[1].split('?')[0])
 .reduce((n,p)=>n+gzip(fs.readFileSync(path.join(dir,p))),0);
}
stats.startupJsGzipBefore=scriptGzip(read('index.html'),root);
stats.startupJsGzipAfter=scriptGzip(html,out);
for(const m of html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="([^"]+)"[^>]*>/g)){
 const url=m[1];if(!/\.(?:js|css|webmanifest|png)(?:\?|$)/.test(url)||/^(?:https?:|\/\/)/.test(url))continue;
 const file=url.split('?')[0].replace(/^\//,'');
 assert(fs.existsSync(path.join(out,file)),'missing production asset '+file);
}
assert(!fs.existsSync(path.join(out,'supabase'))&&!fs.existsSync(path.join(out,'tests')),'private/source-only directories in output');
assert(stats.startupJsGzipAfter<stats.startupJsGzipBefore,'startup JS transfer must shrink');
fs.mkdirSync(path.join(root,'qa-artifacts'),{recursive:true});
fs.writeFileSync(path.join(root,'qa-artifacts','production-build.json'),JSON.stringify(stats,null,2)+'\n');
console.log('PRODUCTION_BUILD '+JSON.stringify({...stats,bundles:stats.bundles.length}));
