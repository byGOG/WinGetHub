import {defaults,options,palette,parsePreferences,preferenceKey,type Preferences} from "./preferences";
import {glyph} from "./icons";

const light=matchMedia("(prefers-color-scheme: light)");
export const prefs=(()=>{try{return parsePreferences(localStorage.getItem(preferenceKey));}catch{return {...defaults};}})();
const colors={
 sky:["#82d2ff","#0067ae"],mint:["#6ee3ba","#007055"],iris:["#bfa6ff","#6940ba"],
 rose:["#ffa4cc","#ac265e"],gold:["#ffca79","#905100"],aqua:["#64e1ea","#006d79"]
};
function apply(){
 const root=document.documentElement;
 const mode=palette(prefs.theme,light.matches);
 // Swap foregrounds and backgrounds together, including OS theme changes.
 const switching=root.dataset.palette!==undefined && root.dataset.palette!==mode;
 if(switching) root.classList.add("switching-palette");
 Object.assign(root.dataset,prefs,{palette:mode});
 root.style.setProperty("--accent",colors[prefs.accent][mode==="light"?1:0]);
 if(switching){
  void root.offsetWidth;
  root.classList.remove("switching-palette");
 }
}
apply();
light.addEventListener("change",apply);

function node<K extends keyof HTMLElementTagNameMap>(tag:K,text="",cls=""){
 const n=document.createElement(tag); n.textContent=text;n.className=cls;return n;
}
export function appearancePanel(close:()=>void){
 const panel=node("section","","preferences");
 const status=node("span","Değişiklikler otomatik kaydedilir.","pref-status");
 status.setAttribute("role","status");
 const refresh:(()=>void)[]=[];
 function update(){
  apply();refresh.forEach(fn=>fn());
  try{
   localStorage.setItem(preferenceKey,JSON.stringify(prefs));
   status.textContent="Kaydedildi";
  }catch{status.textContent="Yalnızca bu oturumda geçerli.";}
 }
 function choices<K extends keyof Preferences>(key:K,label:string){
  const group=node("fieldset","","pref-"+key);
  group.append(node("legend",label));
  const row=node("div","","choices");
  for(const value of Object.keys(options[key]) as Preferences[K][]){
   const name=String(options[key][value]);
   const b=node("button");b.title=name;b.setAttribute("aria-label",name);b.dataset.value=String(value);
   if(key==="theme"){
    const sample=node("span","","mini");sample.append(node("i"),node("i"),node("i"));
    b.append(sample,node("span",name));
   }else if(key==="accent"){
    b.style.setProperty("--chip",colors[value as Preferences["accent"]][0]);b.append(glyph("check"));
   }else b.textContent=name;
   b.onclick=()=>{prefs[key]=value;update();};
   refresh.push(()=>b.setAttribute("aria-pressed",String(prefs[key]===value)));
   row.append(b);
  }
  group.append(row);panel.append(group);
 }
 choices("theme","Tema");choices("accent","Vurgu rengi");choices("density","Kart sıklığı");
 const rows=node("div","","pref-rows");
 function select<K extends keyof Preferences>(key:K,label:string){
  const row=node("label",label);const menu=node("select");menu.name=key;
  for(const [value,name] of Object.entries(options[key]))menu.add(new Option(String(name),value));
  menu.onchange=()=>{prefs[key]=menu.value as Preferences[K];update();};
  refresh.push(()=>menu.value=String(prefs[key]));
  row.append(menu);rows.append(row);
 }
 select("icons","Uygulama simgeleri");select("text","Kart yazıları");select("motion","Animasyonlar");
 select("terminal","Terminal teması");select("start","Açılış sayfası");
 const footer=node("footer");const reset=node("button","Varsayılana dön");
 reset.onclick=()=>{Object.assign(prefs,defaults);update();};
 const done=node("button","Bitti","primary");done.onclick=close;
 footer.append(reset,status,done);panel.append(rows,footer);
 refresh.forEach(fn=>fn());return panel;
}
