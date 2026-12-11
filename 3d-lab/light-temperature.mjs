// Screen-space approximations of CCT presets, not spectral photometry.
export const lightPresets=Object.freeze({warm:{kelvin:3000,hex:0xffb978},neutral:{kelvin:4000,hex:0xffedd7},daylight:{kelvin:6500,hex:0xe1edff}});
export function lightTint(mode){return (Object.hasOwn(lightPresets,mode)?lightPresets[mode]:lightPresets.neutral).hex;}
