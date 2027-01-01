// Lumière des œuvres : un projecteur par tableau, calculé directement dans les matières.
// Rien n'est figé : déplacer une œuvre déplace sa lumière et l'ombre de son cadre.
import * as THREE from 'three';
import { MAX_OEUVRES as MAX } from './scenographie.js';

export const uniformes = {
  uNb: { value: 0 },
  uSource: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },   // position, intensité
  uCentre: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },   // centre de l'œuvre, cos. du cône
  uDroite: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },   // axe horizontal, demi-largeur
  uNormale: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },  // normale du mur, demi-hauteur
  uCouleur: { value: new THREE.Color(1, 0.91, 0.79) },
};

const PARS = /* glsl */`
uniform int uNb; uniform vec4 uSource[${MAX}], uCentre[${MAX}], uDroite[${MAX}], uNormale[${MAX}]; uniform vec3 uCouleur;
varying vec3 vMonde;
vec3 eclatOeuvres;
vec3 lumiereOeuvres(vec3 p, vec3 n, vec3 vue, float rug, bool ombres){
  float e = 0.0, s = 0.0;
  for (int i = 0; i < ${MAX}; i++) {
    if (i >= uNb) break;
    vec3 d = uSource[i].xyz - p; float r2 = dot(d, d); vec3 l = d * inversesqrt(r2);
    vec3 axe = normalize(uSource[i].xyz - uCentre[i].xyz);
    float c = dot(l, axe), cone = smoothstep(uCentre[i].w, mix(uCentre[i].w, 1.0, 0.9), c);
    if (cone <= 0.0) continue;
    float f = uSource[i].w * cone * cone / r2;
    if (ombres) {
      vec3 nm = uNormale[i].xyz; float s0 = dot(p - uCentre[i].xyz, nm);
      if (s0 < 0.05 && s0 > -0.1) {
        vec3 q = p + l * ((0.055 - s0) / max(dot(l, nm), 0.05)) - uCentre[i].xyz;
        vec2 b = abs(vec2(dot(q, uDroite[i].xyz), q.y)) - vec2(uDroite[i].w, uNormale[i].w);
        f *= smoothstep(-0.03, 0.022, max(b.x, b.y));
      }
    }
    e += f * max(dot(n, l), 0.0);
    vec3 h = normalize(l + vue); float a = max(rug * rug, 0.02), nh = max(dot(n, h), 0.0), k = nh * nh * (a * a - 1.0) + 1.0;
    s += f * max(dot(n, l), 0.0) * a * a / (3.14159 * k * k) * 0.25 / max(0.15, dot(l, h));
  }
  eclatOeuvres = uCouleur * s;
  return uCouleur * e;
}
// assombrissement doux du mur tout autour des cadres
float contactCadres(vec3 p){
  float o = 1.0;
  for (int i = 0; i < ${MAX}; i++) {
    if (i >= uNb) break;
    vec3 q = p - uCentre[i].xyz; if (abs(dot(q, uNormale[i].xyz)) > 0.05) continue;
    vec2 b = abs(vec2(dot(q, uDroite[i].xyz), q.y)) - vec2(uDroite[i].w, uNormale[i].w);
    float dist = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0);
    o *= 1.0 - 0.42 * exp(-max(dist, 0.0) / 0.05);
  }
  return o;
}`;

/**
 * Branche sur une matière la lumière calculée à l'avance et celle des œuvres.
 * options : sommets (lumière par sommet), mur (ombres des cadres), fixe (lumière constante, objets mobiles), reflet (sol)
 */
export function eclairer(m, options = {}) {
  const { sommets = 0, mur = false, fixe = 0, reflet = null } = options;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniformes, reflet ? reflet.uniformes : {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMonde;\n${sommets ? 'attribute vec3 _lum; varying vec3 vLum;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvec4 monde_ = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nmonde_ = instanceMatrix * monde_;\n#endif\nvMonde = (modelMatrix * monde_).xyz;\n${sommets ? 'vLum = _lum;' : ''}`);
    let maps = THREE.ShaderChunk.lights_fragment_maps.replace('irradiance += getIBLIrradiance( geometryNormal );', '');
    if (sommets) maps = `irradiance += vLum * vLum * ${(sommets * Math.PI).toFixed(4)};\n` + maps;
    else if (fixe) maps = `irradiance += vec3(1.0, 0.975, 0.94) * ${(fixe * Math.PI).toFixed(4)};\n` + maps;
    else maps = maps.replace('irradiance += lightMapIrradiance;', 'irradiance += lightMapTexel.rgb * lightMapTexel.rgb * lightMapIntensity;');
    const corps = /* glsl */`
      ${maps}
      irradiance = mix(vec3(dot(irradiance, vec3(0.3, 0.6, 0.1))), irradiance, 0.5);   // balance des blancs, comme le ferait l'œil
      float clarte = clamp(dot(irradiance, vec3(0.333)) / 2.2, 0.0, 1.0);          // pas de reflets là où la lumière n'arrive pas
      ${mur ? 'irradiance *= contactCadres(vMonde);' : ''}
      vec3 nMonde = inverseTransformDirection(normal, viewMatrix);
      vec3 vueM = normalize(cameraPosition - vMonde);
      irradiance += lumiereOeuvres(vMonde, nMonde, vueM, roughnessFactor, ${mur});
      ${fixe ? 'reflectedLight.directSpecular += min(eclatOeuvres, vec3(1.6)) * material.specularColor;' : ''}   // éclat des dorures
      radiance *= mix(0.12, 1.0, clarte);`;
    let fin = '#include <lights_fragment_end>';
    if (reflet) fin += /* glsl */`
      #ifdef REFLET
      {
        vec2 e = vRefl.xy / vRefl.w + nMonde.xz * 0.35;
        float cosv = max(dot(vec3(0.0, 1.0, 0.0), vueM), 0.0);
        float pres = smoothstep(0.35, 0.8, cosv);   // à ses pieds, le reflet est plus diffus
        float lod = 1.6 + roughnessFactor * 3.2 + pres * 1.6; vec2 t = vec2(0.0035, 0.007) * (0.4 + roughnessFactor * 2.0) * (1.0 + pres * 5.0);
        vec3 r = textureLod(uReflet, e, lod).rgb * 0.36;
        r += (textureLod(uReflet, e + vec2(t.x, t.y), lod).rgb + textureLod(uReflet, e + vec2(-t.x, t.y), lod).rgb
            + textureLod(uReflet, e + vec2(t.x, -t.y), lod).rgb + textureLod(uReflet, e - t, lod).rgb) * 0.16;
        float pic = max(r.r, max(r.g, r.b)); r *= min(1.0, (0.75 + 0.25 * min(pic, 2.5)) / max(pic, 0.001) * step(1.0, pic) + step(pic, 1.0));   // la verrière ne voile pas le bois
        float F = 0.035 + 0.62 * pow(1.0 - cosv, 4.0) * (1.0 - roughnessFactor * 0.9);
        reflectedLight.indirectSpecular = r * F * mix(0.35, 1.0, clarte);
      }
      #endif`;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}\n${sommets ? 'varying vec3 vLum;' : ''}\n${reflet ? '#ifdef REFLET\nuniform sampler2D uReflet; varying vec4 vRefl;\n#endif' : ''}`)
      .replace('#include <lights_fragment_maps>', corps).replace('#include <lights_fragment_end>', fin);
    if (reflet) s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n#ifdef REFLET\nuniform mat4 uMatReflet; varying vec4 vRefl;\n#endif')
      .replace('vMonde = (modelMatrix * monde_).xyz;', 'vMonde = (modelMatrix * monde_).xyz;\n#ifdef REFLET\nvRefl = uMatReflet * vec4(vMonde, 1.0);\n#endif');
  };
  m.customProgramCacheKey = () => JSON.stringify([sommets, mur, fixe, !!reflet]);
  m.dithering = true;
  return m;
}

/** Recopie les œuvres accrochées dans les uniformes. À rappeler dès qu'une œuvre bouge. */
export function majLumieres(oeuvres) {
  const L = oeuvres.slice(0, MAX);
  uniformes.uNb.value = L.length;
  L.forEach((o, i) => {
    const d = o.source.distanceTo(o.centre);
    const portee = Math.hypot(o.demiL, o.demiH) + 0.55;
    uniformes.uSource.value[i].set(o.source.x, o.source.y, o.source.z, o.lumiere * d * d);
    uniformes.uCentre.value[i].set(o.centre.x, o.centre.y, o.centre.z, Math.cos(Math.atan(portee / d)));
    uniformes.uDroite.value[i].set(o.droite.x, o.droite.y, o.droite.z, o.demiL);
    uniformes.uNormale.value[i].set(o.normale.x, o.normale.y, o.normale.z, o.demiH);
  });
}
