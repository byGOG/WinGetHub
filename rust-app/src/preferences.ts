export const options = {
 theme: {night:"Gece mavisi", system:"Sistem", graphite:"Grafit", black:"AMOLED", light:"Aydınlık"},
 accent: {sky:"Mavi", mint:"Nane", iris:"Mor", rose:"Pembe", gold:"Kehribar", aqua:"Turkuaz"},
 density: {compact:"Kompakt", normal:"Normal", spacious:"Geniş"},
 icons: {small:"Küçük", normal:"Normal", large:"Büyük"},
 text: {normal:"Normal", large:"Büyük"},
 motion: {auto:"Sistemi izle", off:"Kapalı"},
 terminal: {classic:"Gece", black:"Siyah", forest:"Orman"},
 start: {all:"Tüm uygulamalar", updates:"Güncelleme Merkezi"},
 startup: {auto:"Otomatik tara", cache:"Yalnızca önbellek"},
 external: {show:"Göster", hide:"Gizle"},
 glow: {on:"Açık", off:"Kapalı"},
 tools: {colorful:"Renkli", sade:"Sade"}
} as const;
export type Preferences = {[K in keyof typeof options]:keyof typeof options[K]};
export const defaults:Preferences = {theme:"night",accent:"sky",density:"normal",icons:"normal",text:"normal",motion:"auto",terminal:"classic",start:"all",startup:"auto",external:"show",glow:"on",tools:"colorful"};
export const preferenceKey="wingethub.appearance.v1";

export function parsePreferences(raw:string|null):Preferences {
 const result={...defaults};
 try {
  const input=JSON.parse(raw??"null");
  for(const k of Object.keys(options) as (keyof Preferences)[]){
   const value=input?.[k];
   if(typeof value==="string" && Object.hasOwn(options[k],value)) Object.assign(result,{[k]:value});
  }
 } catch { /* Ignore corrupt storage. */ }
 return result;
}
export function palette(theme:Preferences["theme"],light:boolean){
 return theme==="system"?(light?"light":"night"):theme;
}
