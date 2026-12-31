import {defaults,options,palette,parsePreferences,preferenceKey,type Preferences} from "./preferences";
import {glyph,type IconName} from "./icons";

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
export type PanelActions={openCache?:()=>void;clearCache?:()=>void;clearHidden?:()=>void;checkUpdates?:()=>void};

export function appearancePanel(close:()=>void,actions:PanelActions={}){
 const panel=node("section","","preferences");
 const status=node("span","Değişiklikler otomatik kaydedilir.","pref-status");
 status.setAttribute("role","status");
 const refresh:(()=>void)[]=[];
 function update(message="Kaydedildi"){
  apply();refresh.forEach(fn=>fn());
  try{
   localStorage.setItem(preferenceKey,JSON.stringify(prefs));
   status.textContent=message;
  }catch{status.textContent="Yalnızca bu oturumda geçerli.";}
 }
 function section(icon:IconName,title:string,hint:string){
  const sec=node("section","","pref-section");
  const head=node("div","","pref-section-head");
  const mark=node("span","","pref-section-icon");mark.append(glyph(icon));
  const copy=node("div","","pref-section-copy");
  copy.append(node("h3",title),node("p",hint,"muted"));
  head.append(mark,copy);sec.append(head);panel.append(sec);return sec;
 }
 function choices<K extends keyof Preferences>(parent:HTMLElement,key:K,label:string){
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
  group.append(row);parent.append(group);
 }
 function select<K extends keyof Preferences>(parent:HTMLElement,key:K,label:string,hint:string){
  const row=node("label","","pref-row");
  const copy=node("span","","pref-row-text");copy.append(node("strong",label),node("small",hint,"muted"));
  const menu=node("select");menu.name=key;
  for(const [value,name] of Object.entries(options[key]))menu.add(new Option(String(name),value));
  menu.onchange=()=>{prefs[key]=menu.value as Preferences[K];update();};
  refresh.push(()=>menu.value=String(prefs[key]));
  row.append(copy,menu);parent.append(row);
 }
 const look=section("sparkles","Görünüm","Tema, vurgu rengi ve kart sıklığı");
 choices(look,"theme","Tema");choices(look,"accent","Vurgu rengi");choices(look,"density","Kart sıklığı");
 const behavior=section("settings","Davranış","Açılış, tarama ve güncelleme görünümü");
 const behaviorRows=node("div","","pref-rows");
 select(behaviorRows,"startup","Açılışta tarama","Önbellek yoksa otomatik WinGet taraması başlasın mı?");
 select(behaviorRows,"external","Katalog dışı güncellemeler","Güncelleme Merkezi katalog dışı paketleri gösterir");
 select(behaviorRows,"start","Açılış sayfası","Uygulama açıldığında hangi görünüm gelsin");
 select(behaviorRows,"glow","Arka plan ışıması","Çalışma alanının renkli ışıma efekti");
 select(behaviorRows,"tools","Araç kartları","Kenar çubuğundaki araçların renkli görünümü");
 behavior.append(behaviorRows);
 const reading=section("eye","Okunabilirlik","Simgeler, yazılar, hareket ve terminal");
 const readRows=node("div","","pref-rows");
 select(readRows,"icons","Uygulama simgeleri","Kartlardaki simgelerin boyutu");
 select(readRows,"text","Kart yazıları","Kart açıklamalarında yazı boyutu");
 select(readRows,"motion","Animasyonlar","Sistem hareket tercihini izle veya kapat");
 select(readRows,"terminal","Terminal teması","WinGet çıktısı için renk paleti");
 reading.append(readRows);
 const quick=section("bolt","Hızlı işlemler","Önbellek ve güncelleme görünümü için kısayollar");
 const quickActions=node("div","","pref-actions");
 function action(label:string,title:string,fn:(()=>void)|undefined,done:string){
  const b=node("button",label);b.title=title;b.setAttribute("aria-label",title);
  if(!fn)b.disabled=true;
  else b.onclick=()=>{try{fn();status.textContent=done;}catch(e){status.textContent=String(e);}};
  quickActions.append(b);
 }
 action("Güncellemeyi denetle","Yeni sürüm var mı denetle",actions.checkUpdates,"Güncelleme denetleniyor…");
 action("Önbellek klasörünü aç","Önbellek klasörünü aç",actions.openCache,"Önbellek klasörü açıldı.");
 action("Tarama önbelleğini temizle","Tarama önbelleğini temizle",actions.clearCache,"Tarama önbelleği temizlendi.");
 action("Gizlenen güncellemeleri sıfırla","Gizlenen güncellemeleri sıfırla",actions.clearHidden,"Gizlenen güncellemeler sıfırlandı.");
 quick.append(quickActions);
 const footer=node("footer");const reset=node("button","Varsayılana dön");
 reset.onclick=()=>{Object.assign(prefs,defaults);update("Varsayılan tercihler geri yüklendi.");};
 const done=node("button","Bitti","primary");done.onclick=close;
 footer.append(reset,status,done);panel.append(footer);
 refresh.forEach(fn=>fn());return panel;
}
