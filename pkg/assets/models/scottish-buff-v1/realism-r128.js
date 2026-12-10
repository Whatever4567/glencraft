// Glencraft buff highlander: phone-safe r128 realism shader patches (no new materials, no extra passes).
// Usage: GlencraftRealism.apply(root)  after GLTFLoader, before first render.
//  - skin (HeadSkin*, FP_ArmSkin): wrap-lighting + red-tinted terminator (cheap SSS approximation)
//  - cloth (Linen, Tartan, Kilt, Hose): fresnel sheen/fuzz rim
// Each patch is a few ALU ops per light in the existing MeshStandardMaterial shader.
(function(){
const SSS = `
	float dotNLraw = dot( geometry.normal, directLight.direction );
	float dotNL = saturate( dotNLraw );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef GC_SKIN
	float wrapNL = saturate( ( dotNLraw + 0.45 ) / 1.45 );
	irradiance += directLight.color * vec3( 0.55, 0.16, 0.08 ) * max( wrapNL - dotNL, 0.0 );
	#endif`;
function patch(m, kind){
  m.onBeforeCompile = (sh)=>{
    sh.defines = sh.defines||{};
    if(kind==='skin') sh.defines.GC_SKIN='';
    if(kind==='cloth') sh.defines.GC_CLOTH='';
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>',
      THREE.ShaderChunk.lights_physical_pars_fragment.replace(
        /float dotNL = saturate\( dot\( geometry\.normal, directLight\.direction \) \);\s*vec3 irradiance = dotNL \* directLight\.color;/, SSS));
    if(kind==='cloth') sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>',
      `#include <aomap_fragment>
       { float fr = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 );
         reflectedLight.indirectDiffuse += fr * 0.35 * diffuseColor.rgb * ( reflectedLight.indirectDiffuse + reflectedLight.directDiffuse * 0.6 + 0.04 ); }`);
  };
  m.customProgramCacheKey = ()=>'gc_'+kind;
  m.needsUpdate = true;
}
function apply(root){
  root.traverse(o=>{ if(!o.isMesh) return; (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{
    if(m.userData.gcPatched) return; const n=m.name||'';
    if(/HeadSkin|FP_ArmSkin/.test(n)) patch(m,'skin');
    else if(/Linen|Tartan|Kilt|Hose/.test(n)) patch(m,'cloth');
    m.userData.gcPatched=true; }); });
}
(typeof window!=='undefined'?window:globalThis).GlencraftRealism={apply};
})();
