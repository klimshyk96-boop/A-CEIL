import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js';
import {Vector2} from 'three';
import {renderSize} from './presentation-materials.mjs';
// HDR bloom, not a CSS blur. Keep the HDR buffers bounded for mobile Safari.
export function photoSize(w,h){w=Math.max(1,w);h=Math.max(1,h);const scale=Math.min(2048/Math.max(w,h),Math.sqrt(2500000/(w*h)));return{width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale))};}
export function createPresentation(renderer,scene,camera){
 if(!renderer.extensions.has('EXT_color_buffer_float'))throw Error('HDR buffers unavailable');
 const composer=new EffectComposer(renderer);composer.setPixelRatio(1);
 const render=new RenderPass(scene,camera),bloom=new UnrealBloomPass(new Vector2(1,1),.12,.26,1.45),output=new OutputPass(),aa=new ShaderPass(FXAAShader);
 composer.addPass(render);composer.addPass(bloom);composer.addPass(output);composer.addPass(aa);
 function resizeExact(w,h){composer.setSize(w,h);aa.uniforms.resolution.value.set(1/w,1/h);}
 return {resizeExact,resize(w,h,dpr){const s=renderSize(w,h,dpr);resizeExact(s.width,s.height);return s;},render(){composer.render();},dispose(){bloom.dispose();output.dispose();aa.dispose();render.dispose();composer.dispose();}};
}
