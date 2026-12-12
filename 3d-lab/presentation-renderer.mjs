import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js';
import {Vector2} from 'three';
import {renderSize} from './presentation-materials.mjs';
// HDR bloom, not a CSS blur. Keep the HDR buffers bounded for mobile Safari.
export function createPresentation(renderer,scene,camera){
 if(!renderer.extensions.has('EXT_color_buffer_float'))throw Error('HDR buffers unavailable');
 const composer=new EffectComposer(renderer);composer.setPixelRatio(1);
 const render=new RenderPass(scene,camera),bloom=new UnrealBloomPass(new Vector2(1,1),.12,.26,1.45),output=new OutputPass(),aa=new ShaderPass(FXAAShader);
 composer.addPass(render);composer.addPass(bloom);composer.addPass(output);composer.addPass(aa);
 return {resize(w,h,dpr){const s=renderSize(w,h,dpr);composer.setSize(s.width,s.height);aa.uniforms.resolution.value.set(1/s.width,1/s.height);return s;},render(){composer.render();},dispose(){bloom.dispose();output.dispose();aa.dispose();render.dispose();composer.dispose();}};
}
