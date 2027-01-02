import { terminalWriter } from "./terminal";
import { Channel, invoke } from "@tauri-apps/api/core";
import "./style.css";
import "./appearance.css";
import {appearancePanel,prefs} from "./appearance";
import { logoPaths } from "./generated/logo-paths";
import { APP_VERSION } from "./generated/version";
import { isNewerVersion, latestRelease, type LatestRelease } from "./update";
import { glyph, type IconName } from "./icons";
import { hiddenVersion, readSnapshot, type Snapshot, cachedResult, updateSummary, type CachedLookup, installedVersionKnown, updateKind, searchMatch } from "./package-status";

type Entry = { Name:string; Description:string; Category:string; Initial:string; Color:string; Id?:string|null; Action?:string|null; Url?:string|null; InstallArguments:string[]; AdditionalPackages:{Name:string;Id:string}[] };
type Catalog = { SchemaVersion:number; UpdatedAt:string; Categories:{Name:string; Display:string}[]; Applications:Entry[]; OfficialWebsites:Record<string,string> };
type Operation = "install"|"upgrade"|"uninstall"|"download";
type Plan = {name:string;id:string;source:string;args:string[]};
type ExternalRef = {name:string;id:string;source:string};
type ShellIconRequest = {key:string;name:string};
type ShellIconResult = {key:string;name:string;dataUrl:string};
type ReadResult = {success:boolean;code:number|null;stdout:string;stderr:string};
type Package = {name:string;id:string;installed:string;available:string|null;source:string|null};
type Inventory = {winget_version:string|null;packages:Package[];complete:boolean;error:string|null};
type State = "installed"|"update"|"review"|"missing"|"unknown"|"web"|"script";
const labels:Record<State,string> = {installed:"KURULU",update:"GÜNCELLEME",review:"SÜRÜM BELİRSİZ",missing:"KURULU DEĞİL",unknown:"BELİRSİZ",web:"WEB",script:"POWERSHELL"};
const categoryVisuals:Record<string,{icon:IconName,color:string}>={
 "İnternet Tarayıcıları":{icon:"globe",color:"#3b82f6"},
 "Eklentiler":{icon:"plug",color:"#8b5cf6"},
 "İletişim & Sosyal":{icon:"chat",color:"#ec4899"},
 "Üretkenlik":{icon:"briefcase",color:"#f59e0b"},
 "Multimedya":{icon:"media",color:"#ef4444"},
 "Geliştirme":{icon:"code",color:"#06b6d4"},
 "Yapay Zeka":{icon:"sparkles",color:"#a855f7"},
 "Donanım & Test":{icon:"cpu",color:"#f97316"},
 "Ağ & Uzaktan Erişim":{icon:"network",color:"#14b8a6"},
 "Mobil & Araçlar":{icon:"phone",color:"#22c55e"},
 "Sistem Araçları":{icon:"wrench",color:"#60a5fa"},
 "Güvenlik":{icon:"shield",color:"#dc2626"},
 "Gizlilik & Ağ Ayarları":{icon:"eye",color:"#94a3b8"},
 "Oyun & Platformlar":{icon:"gamepad",color:"#e11d48"},
 "Dosya Yönetimi":{icon:"folder",color:"#eab308"},
 "Sanallaştırma":{icon:"cube",color:"#6366f1"},
 "İndirme Yöneticileri":{icon:"download",color:"#0ea5e9"},
 "Film & Medya":{icon:"film",color:"#d946ef"},
 "Uygulama Arşivleri":{icon:"archive",color:"#84cc16"},
 "İnternet Testleri":{icon:"activity",color:"#f43f5e"},
 "Betikler & Otomasyon":{icon:"terminal",color:"#10b981"}
};
function el<K extends keyof HTMLElementTagNameMap>(tag:K,text="",cls="") { const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node; }
function button(text:string,title:string,fn:()=>void,cls=""){const b=el("button",text,cls);b.title=title;b.setAttribute("aria-label",title);b.onclick=fn;
const symbols:Record<string,IconName>={"▶":"play","ⓘ":"info","↗":"external","🗑︎":"trash","×":"close"};
if(symbols[text])b.replaceChildren(glyph(symbols[text]));
return b;}
const root=document.querySelector<HTMLDivElement>("#app")!;
let catalog:Catalog|null=null, inventory:Inventory|null=null, scanning=false, category="", updatesView=prefs.start==="updates";
const installSelection=new Set<string>();
const updateSelection=new Set<string>();
const externalSelection=new Set<string>();
const shellIcons=new Map<string,string>();
const shellIconNames=new Map<string,string>();
const requestedShellIcons=new Set<string>();
const shellIconQueue=new Map<string,ShellIconRequest>();
let shellIconWorker=false;
let selected=installSelection;
let packageMap=new Map<string,Package>();
let detailSequence=0, updateFilter:"all"|"update"|"review"|"hidden"="all";
let lastScan:string|null=null;
const absent=new Set<string>();
let refreshDetail:(()=>void)|null=null;
let layout=localStorage.getItem("wingethub.layout")==="grid"?"grid":"list";
let filter="all";
const cacheKey="wingethub.lookup.v2";
let reused=0;
function unresolvedCount(){return catalog?.Applications.filter(a=>state(a)==="unknown").length??0;}
function lookupCache(key:string,force:boolean):Record<string,unknown>{
 try {
  const raw=force?null:localStorage.getItem(cacheKey);
  localStorage.removeItem(cacheKey);
  if(raw){
   const data=JSON.parse(raw);
   if(data?.key===key&&data.entries&&typeof data.entries==="object")return data.entries;
  }
 }catch{ /* Storage is optional. */ }
 return {};
}
async function resolveMissingEntries(snapshot:Inventory,force:boolean){
 if(!catalog)return;
 const key=JSON.stringify([catalog.SchemaVersion,catalog.UpdatedAt,snapshot.winget_version,
  catalog.Applications.filter(isPackage).map(a=>[a.Id,source(a)])]);
 const previous=lookupCache(key,force);
 if(snapshot.complete||!snapshot.winget_version)return;
 const results:Record<string,CachedLookup>={};
 const queue:Entry[]=[];
 function accept(a:Entry,entry:CachedLookup){
  results[a.Name]=entry;
  const p=entry.value;
  if(!p)absent.add(a.Name);
  else if(!record(a)){packageMap.set(p.id.toLowerCase(),p);snapshot.packages.push(p);}
 }
 for(const a of catalog.Applications){
  if(!isPackage(a)||record(a))continue;
  const hit=cachedResult(previous[a.Name],a.Id!,Date.now());
  if(hit){accept(a,hit);reused++;}
  else queue.push(a);
 }
 if(reused)render();
 const count=queue.length;
 const started=performance.now();
 let done=0;
 async function worker(){
  while(queue.length&&performance.now()-started<90000){
   const a=queue.shift()!;
   try {
    const value=await invoke<Package|null>("check_package",{name:a.Name});
    const now=Date.now();
    const entry=cachedResult({time:now,value},a.Id!,now);
    if(entry)accept(a,entry);
   }catch{ /* Retry failures on the next scan. */ }
   scanNote.textContent="Paketler doğrulanıyor · "+(++done)+" / "+count;
   if(drawer.open)refreshDetail?.();
   const mark=grid.querySelector<HTMLElement>('[data-package="'+CSS.escape(a.Name)+'"]');
   if(mark&&state(a)!=="unknown")mark.replaceWith(badge(a));
  }
 }
 await Promise.all([worker(),worker()]);
 try{localStorage.setItem(cacheKey,JSON.stringify({key,entries:results}));}catch{ /* Continue without cache. */ }
}
const isPackage=(a:Entry)=>Boolean(a.Id)&&(!a.Action||a.Action==="Winget");
const record=(a:Entry)=>a.Id?packageMap.get(a.Id.toLowerCase()):undefined;
const state=(a:Entry):State=>{
 const p=record(a);
 return !isPackage(a)?(a.Action==="PowerShell"?"script":"web"):p?(hidden(p)?"installed":updateKind(p)??"installed"):inventory?.complete||absent.has(a.Name)?"missing":"unknown";
};
const hiddenKey="wingethub.hidden-updates.v1";
const hiddenUpdates=new Map<string,string>();
try{
 const pairs=JSON.parse(localStorage.getItem(hiddenKey)??"[]");
 if(Array.isArray(pairs))for(const pair of pairs){
  if(Array.isArray(pair)&&pair.length===2&&pair.every(s=>typeof s==="string"))hiddenUpdates.set(pair[0],pair[1]);
 }
}catch{ /* Ignore invalid preferences. */ }
const hidden=(p:Package)=>hiddenVersion(p,hiddenUpdates);
function matchesUpdate(p:Package){
 const kind=updateKind(p);
 if(!kind)return false;
 if(hidden(p))return updateFilter==="hidden";
 return updateFilter==="all"||updateFilter===kind;
}
function visibilityButton(p:Package,name:string){
 const restore=hidden(p);
 const label=restore?"Yeniden göster":"Bu sürümü gizle";
 return button(label,name+" · "+label,()=>{
  if(restore)hiddenUpdates.delete(p.id.toLowerCase());
  else{
   hiddenUpdates.set(p.id.toLowerCase(),p.available!);
   selected.delete(name);
   externalSelection.delete(p.id.toLowerCase());
  }
  try{localStorage.setItem(hiddenKey,JSON.stringify([...hiddenUpdates]));}
  catch{showError("Gizleme tercihi yalnızca bu oturumda geçerli.");}
  render();
 },"visibility-toggle");
}
type HistoryResult={name:string;verified:boolean;message:string;code:number|null;agreement?:string|null};
type HistoryEntry={id:string;time:number;operation:Operation;names:string[];external:ExternalRef[];acceptSource:boolean;results:HistoryResult[];log:string};
const historyKey="wingethub.history.v1";
function loadHistory():HistoryEntry[]{
 try{
  const raw:unknown=JSON.parse(localStorage.getItem(historyKey)??"[]");
  if(!Array.isArray(raw))return [];
  return raw.filter((entry):entry is HistoryEntry=>{
   if(!entry||typeof entry!=="object")return false;
   const e=entry as Partial<HistoryEntry>;
   return typeof e.id==="string"&&typeof e.time==="number"&&e.time<=Date.now()
    &&["install","upgrade","uninstall","download"].includes(String(e.operation))
    &&Array.isArray(e.names)&&e.names.every(n=>typeof n==="string")&&typeof e.log==="string"
    &&(e.external===undefined||(Array.isArray(e.external)&&e.external.every(ref=>ref&&typeof ref.name==="string"&&typeof ref.id==="string"&&(ref.source==="winget"||ref.source==="msstore"))))
    &&Array.isArray(e.results)&&e.results.every(r=>r&&typeof r.name==="string"&&typeof r.verified==="boolean"&&typeof r.message==="string");
  }).map(e=>({...e,external:Array.isArray(e.external)?e.external:[],acceptSource:Boolean(e.acceptSource)})).slice(0,20);
 }catch{return [];}
}
const history:HistoryEntry[]=loadHistory();
let historyStatus:HTMLElement|null=null;
function saveHistory(){try{localStorage.setItem(historyKey,JSON.stringify(history.slice(0,20)));}catch{/* History remains in memory. */}}
function setHistoryStatus(text:string){if(historyStatus?.isConnected)historyStatus.textContent=text;}
function historyResultText(r:HistoryResult){const code=r.code?" · 0x"+(r.code>>>0).toString(16).toUpperCase():"";return (r.verified?"✓ ":"! ")+r.name+" · "+r.message+code;}
function historyNames(entry:{names:string[];external:ExternalRef[]}){return [...entry.names,...entry.external.map(ref=>ref.name)].join(", ");}
function historyExportText(entry:HistoryEntry){
 return ["WinGetHub işlem geçmişi","Zaman: "+new Date(entry.time).toLocaleString("tr-TR"),"İşlem: "+(verbs[entry.operation]??entry.operation),"Paketler: "+historyNames(entry),"Kaynak anlaşması: "+(entry.acceptSource?"kabul edildi":"kabul edilmedi"),"",...entry.results.map(historyResultText),"","--- Log ---",entry.log||""].join("\n");
}
function historyDetail(){
 if(!history.length)return "Son işlemler ve loglar";
 const failed=history.filter(e=>e.results.some(r=>!r.verified)).length;
 return history.length+" işlem"+(failed?" · "+failed+" hata":"");
}
function recordHistory(operation:Operation,names:string[],external:ExternalRef[],acceptSource:boolean,results:Outcome[],log:string,error=""){
 const clean:HistoryResult[]=results.length?results.map(r=>({name:r.name,verified:r.verified,message:r.message,code:r.code??null,agreement:r.agreement??null})):
  error?[{name:historyNames({names,external})||"İşlem",verified:false,message:error,code:null,agreement:null}]:[];
 if(!clean.length)return;
 history.unshift({id:Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8),time:Date.now(),operation,names:[...names],external:[...external],acceptSource,results:clean,log:log.slice(-32000)});
 history.splice(20);saveHistory();renderTools();
}
async function copyText(text:string){
 try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return true;}}catch{}
 try{const area=document.createElement("textarea");area.value=text;area.style.position="fixed";area.style.opacity="0";document.body.append(area);area.select();const ok=document.execCommand("copy");area.remove();return ok;}catch{return false;}
}
async function copyHistoryLog(entry:HistoryEntry){setHistoryStatus(await copyText(historyExportText(entry))?"Log panoya kopyalandı.":"Log kopyalanamadı.");}
async function exportHistoryLog(entry:HistoryEntry){
 try{const path=await invoke<string>("export_history_log",{text:historyExportText(entry)});setHistoryStatus("Log kaydedildi: "+path);}
 catch(e){setHistoryStatus("Log kaydedilemedi: "+String(e));}
}
function showHistory(){
 historyStatus=null;
 const body=el("section","","history");
 if(!history.length)body.append(el("p","Henüz kayıtlı bir işlem yok. Paket işlemleri tamamlandığında burada listelenir.","history-empty"));
 else{
  const failed=history.filter(e=>e.results.some(r=>!r.verified)).length;
  body.append(el("p",history.length+" işlem · "+failed+" hatalı","history-summary"));
  const list=el("div","","history-list");
  for(const entry of history){
   const failedEntry=entry.results.some(r=>!r.verified);
   const needsSource=entry.results.some(r=>r.agreement==="source")&&!entry.acceptSource;
   const item=el("article","","history-item"+(failedEntry?" failed":""));
   const head=el("div","","history-head");
   head.append(el("span",failedEntry?"HATA":"BAŞARILI","history-state "+(failedEntry?"error":"ok")),el("strong",verbs[entry.operation]??entry.operation),el("small",new Date(entry.time).toLocaleString("tr-TR"),"muted"));
   item.append(head,el("p",historyNames(entry),"history-names"));
   const results=el("div","","history-results");
   for(const r of entry.results){
    const row=el("div","","history-result");
    row.append(el("span",r.verified?"✓":"!","history-result-mark "+(r.verified?"ok":"error")),el("span",historyResultText(r),"history-result-text"));
    results.append(row);
   }
   if(entry.results.length)item.append(results);
   if(entry.log){const details=el("details","","history-log");details.append(el("summary","Log ("+entry.log.length+" karakter)"),el("pre",entry.log,"history-log-text"));item.append(details);}
   const actions=el("div","","history-actions");
   if(failedEntry)actions.append(button(needsSource?"Anlaşmaları kabul et ve yeniden dene":"Tekrar dene",needsSource?"WinGet kaynak anlaşmalarını kabul edip işlemi yeniden dene":"Geçmişteki başarısız işlemi yeniden dene",()=>void retryHistory(entry,needsSource||entry.acceptSource),"primary history-retry"));
   actions.append(button("Logu kopyala","İşlem logunu panoya kopyala",()=>void copyHistoryLog(entry),"history-copy"));
   actions.append(button("Logu kaydet","İşlem logunu dosyaya kaydet",()=>void exportHistoryLog(entry),"history-save"));
   item.append(actions);list.append(item);
  }
  body.append(list);
 }
 const status=el("p","","history-status");status.setAttribute("role","status");historyStatus=status;body.append(status);
 const clear=button("Geçmişi temizle","İşlem geçmişini temizle",()=>{history.splice(0,history.length);saveHistory();renderTools();showHistory();},"quiet");
 systemPopup("İşlem geçmişi",body,panelActions(clear,button("Kapat","Geçmiş penceresini kapat",()=>popup.close(),"primary")));
}
async function retryHistory(entry:HistoryEntry,acceptSource=entry.acceptSource){
 if(running){showQueue();return;}
 try{
  const plans=await invoke<Plan[]>("plan_packages",{names:entry.names,external:entry.external,operation:entry.operation,acceptSource});
  if(!plans.length)throw Error("İşlem planı oluşturulamadı.");
  popup.close();
  await startQueue(entry.names,entry.operation,plans,acceptSource,entry.external);
 }catch(e){setHistoryStatus("İşlem başlatılamadı: "+String(e));}
}
function knownPackageId(id:string){return catalog?.Applications.some(a=>a.Id?.toLowerCase()===id.toLowerCase())??false;}
function externalRef(p:Package):ExternalRef|null{
 const source=p.source?.toLowerCase();
 if(!p.id||!/^[A-Za-z0-9][A-Za-z0-9._+-]{0,199}$/.test(p.id)||!p.available||(source!=="winget"&&source!=="msstore"))return null;
 return {name:p.name,id:p.id,source};
}
function externalSelectable(p:Package){
 return prefs.external==="show"&&!!externalRef(p)&&updateKind(p)==="update"&&!hidden(p);
}
function selectedExternalPackages(){
 if(!updatesView||!inventory)return [];
 return inventory.packages.filter(p=>externalSelection.has(p.id.toLowerCase())&&!knownPackageId(p.id)&&externalSelectable(p));
}
function selectedExternalRefs(){
 const refs:ExternalRef[]=[];
 for(const p of selectedExternalPackages()){const ref=externalRef(p);if(ref)refs.push(ref);}
 return refs;
}
function visibleExternalPackages(){
 if(!updatesView||!inventory||prefs.external!=="show")return [];
 const q=search.value.trim();
 return inventory.packages.filter(p=>!knownPackageId(p.id)&&matchesUpdate(p)&&searchMatch(q,p.name,p.id));
}
function selectionTotal(){return selected.size+(updatesView?selectedExternalPackages().length:0);}
function shellIconTarget(p:Package):ShellIconRequest{return {key:p.id.toLowerCase(),name:p.name};}
function queueShellIcons(targets:ShellIconRequest[]){
 for(const target of targets){
  if(!target.key||shellIcons.has(target.key)||requestedShellIcons.has(target.key)||shellIconQueue.has(target.key))continue;
  requestedShellIcons.add(target.key);shellIconQueue.set(target.key,target);
 }
 if(shellIconQueue.size)void drainShellIcons();
}
async function drainShellIcons(){
 if(shellIconWorker)return;
 shellIconWorker=true;
 try{
  while(shellIconQueue.size){
   const batch=[...shellIconQueue.values()].slice(0,200);
   for(const target of batch)shellIconQueue.delete(target.key);
   try{
    const results=await invoke<ShellIconResult[]>("installed_icons",{requests:batch});
    let changed=false;
    for(const result of results){
     if(!result?.key||!result.dataUrl)continue;
     shellIcons.set(result.key,result.dataUrl);
     if(result.name)shellIconNames.set(result.name.toLowerCase(),result.dataUrl);
     changed=true;
    }
    if(changed&&!scanning&&!running)render();
   }catch{
    for(const target of batch)requestedShellIcons.delete(target.key);
   }
  }
 }finally{
  shellIconWorker=false;
  if(shellIconQueue.size)void drainShellIcons();
 }
}
function loadInstalledIcons(){
 if(!catalog||!inventory)return;
 queueShellIcons(inventory.packages.map(shellIconTarget));
}
function updateCounts(){
 let confirmed=0,review=0,concealed=0;
 const known=prefs.external==="hide"?new Set(catalog?.Applications.map(a=>a.Id?.toLowerCase())):null;
 for(const p of inventory?.packages??[]){
  if(known&&!known.has(p.id.toLowerCase()))continue;
  if(hidden(p))concealed++;
  else if(updateKind(p)==="update")confirmed++;
  else if(updateKind(p)==="review")review++;
 }
 return {confirmed,review,concealed};
}
const versionLabel=(value:string|null|undefined)=>installedVersionKnown(value)?value!:"Bilinmiyor";
const updateText=()=>{const n=updateCounts();return updateSummary(n.confirmed,n.review);};
const source=(a:Entry)=>a.InstallArguments?.includes("msstore")?"Microsoft Store":"WinGet";
const website=(a:Entry)=>!!(a.Url||catalog?.OfficialWebsites[a.Name]);

const skip=el("a","İçeriğe geç","skip-link");skip.href="#app-grid";skip.addEventListener("click",event=>{event.preventDefault();grid.focus();});root.append(skip);
const shell=el("div","","shell");root.append(shell);
const sidebar=el("aside","","sidebar");const brand=el("div","","brand");const brandImg=el("img");brandImg.src="/brand-logos/wingethub.png";brandImg.alt="";const updateCenterLogo="/brand-logos/update-center.png";
const brandText=el("div");brandText.append(el("strong","WinGetHub"),el("p","Uygulama merkezi","muted"));brand.append(brandImg,brandText);
const nav=el("nav");nav.setAttribute("aria-label","Kategoriler");
const sideTools=el("div","","side-tools");sideTools.setAttribute("role","group");sideTools.setAttribute("aria-label","Araçlar");
 sidebar.append(brand,el("p","KATEGORİLER","side-label"),nav,el("p","ARAÇLAR","side-label tools-label"),sideTools);
const workspace=el("main","","workspace");shell.append(sidebar,workspace);
const top=el("header","","top");const heading=el("h1","Paket merkezi");const search=el("input");search.type="search";search.placeholder="Uygulama veya paket kimliği ara…";search.setAttribute("aria-label","Uygulama ara");
const topLine=el("div","","top-line");const searchBox=el("label","","search-box");searchBox.append(glyph("search"),search,el("kbd","Ctrl F"));
const sync=button("","WinGet ile yeniden tara (F5)",()=>void scan(),"sync");sync.append(glyph("refresh"));
topLine.append(heading,searchBox,sync);
const stats=el("div","","stats");const catalogStat=el("span","Katalog yükleniyor…","pill");const installedStat=el("span","Tarama bekleniyor","pill");const updateStat=el("span","Güncellemeler —","pill");
stats.append(catalogStat,installedStat,updateStat);top.append(topLine,stats);
const updateBanner=el("div","","update-banner");updateBanner.hidden=true;updateBanner.setAttribute("role","status");
const sectionHeading=el("div","","section-heading");const categoryTitle=el("h2","Tüm uygulamalar");const help=button("F1","Klavye yardımı",showHelp);const status=el("span","","muted");sectionHeading.append(categoryTitle,status,help);
const notice=button("Kuyruğu göster","İşlem kuyruğunu göster",showQueue,"notice");notice.hidden=true;
const filters=el("div","","filter-strip");
const modes=el("div","","modes");
const sort=el("select");sort.setAttribute("aria-label","Sıralama");
for(const [value,label] of [["default","Katalog sırası"],["az","Ad · A–Z"],["za","Ad · Z–A"]])sort.add(new Option(label,value));
sort.onchange=()=>{render();grid.scrollTop=0;};
for(const [name,title] of [["list","Liste görünümü"],["grid","Kart görünümü"]] as const){
 const b=button("",title,()=>{layout=name;localStorage.setItem("wingethub.layout",name);render();});
 b.dataset.layout=name;b.append(glyph(name));modes.append(b);
}
const viewBar=el("div","","view-bar");viewBar.append(filters,sort,modes);
const scanBar=el("div","","scan-bar");
const scanNote=el("p","WinGet taraması bekleniyor…","scan-note");scanNote.setAttribute("role","status");
const grid=el("section","","cards");grid.id="app-grid";grid.tabIndex=-1;grid.setAttribute("aria-label","Uygulama listesi");
const actions=el("footer","","actions");actions.setAttribute("role","group");actions.setAttribute("aria-label","Paket işlemleri");
const total=button("","Seçilen uygulamaları göster",showSelection,"count");
total.setAttribute("aria-haspopup","dialog");
const clear=button("","Seçimi temizle",()=>{selected.clear();if(updatesView)externalSelection.clear();render();},"quiet");
clear.append(glyph("close"));
const all=button("Görünenleri seç","Görünen uygun paketleri seç",()=>{
 for(const a of visibleEntries())if(selectable(a))selected.add(a.Name);
 if(updatesView)for(const p of visibleExternalPackages())if(externalSelectable(p))externalSelection.add(p.id.toLowerCase());
 render();
},"quiet");
const cache=button("","Önbellek klasörünü aç",()=>openTool("cache"),"folder");
cache.append(glyph("folder"));
const download=button("Önbelleğe indir","Önbelleğe indir",()=>showPlan([...selected],"download"),"download");
download.prepend(glyph("download"));
const install=button("Kur","Seçilenleri kur",()=>showPlan([...selected],"install"),"primary");
install.prepend(glyph("install"));
const upgrade=button("Seçilenleri güncelle","Seçilenleri güncelle",()=>showPlan([...selected],"upgrade",selectedExternalRefs()),"primary");
upgrade.prepend(glyph("refresh"));
actions.append(total,clear,all,cache,download,install);
scanBar.append(scanNote,notice);
workspace.append(top,updateBanner,sectionHeading,viewBar,grid,actions,scanBar);
const popup=el("dialog","","popup");const popupTitle=el("h2");const popupBody=el("div","","popup-body");popupTitle.id="popup-title";popup.setAttribute("aria-labelledby","popup-title");
const popupHead=el("div","","popup-head");popupHead.append(popupTitle,button("×","Kapat",()=>popup.close(),"icon-button"));popup.append(popupHead,popupBody);root.append(popup);
const drawer=el("dialog","","drawer");const drawerTitle=el("h2","Uygulama ayrıntıları");drawerTitle.id="drawer-title";drawer.setAttribute("aria-labelledby","drawer-title");
const drawerHead=el("div","","popup-head");drawerHead.append(drawerTitle,button("×","Ayrıntıları kapat",()=>drawer.close(),"icon-button"));
const drawerBody=el("div","","drawer-body");const drawerFooter=el("footer","","drawer-footer");drawer.append(drawerHead,drawerBody,drawerFooter);root.append(drawer);
drawer.addEventListener("close",()=>{detailSequence++;refreshDetail=null;});
function openPopup(title:string,...nodes:Node[]){popup.classList.remove("system-dialog","selection-window");popupTitle.textContent=title;popupBody.replaceChildren(...nodes);if(!popup.open)popup.showModal();}
function systemPopup(title:string,...nodes:Node[]){openPopup(title,...nodes);popup.classList.add("system-dialog");}
function panelHero(icon:string,title:string,description:string,tone="blue"){
 const hero=el("div","","panel-hero "+tone);
 const mark=el("span",icon,"panel-mark");mark.setAttribute("aria-hidden","true");
 const copy=el("div");copy.append(el("h3",title),el("p",description));hero.append(mark,copy);return hero;
}
function metric(label:string,value:string,detail?:string,tone=""){
 const tile=el("div","","metric "+tone);tile.append(el("span",label,"metric-label"),el("strong",value,"metric-value"));if(detail)tile.append(el("small",detail,"muted"));return tile;
}
function metrics(...tiles:HTMLElement[]){const group=el("div","","metric-grid");group.append(...tiles);return group;}
function statusLine(title:string,detail:string,status:string,tone="neutral"){
 const row=el("div","","status-line");const copy=el("div","","status-copy");copy.append(el("strong",title),el("small",detail,"muted"));row.append(copy,el("span",status,"status-chip "+tone));return row;
}
function panelActions(...buttons:HTMLButtonElement[]){const footer=el("div","","panel-actions");footer.append(...buttons);return footer;}
function refreshFromPopup(){popup.close();void scan();}
function statusList(...rows:HTMLElement[]){const list=el("div","","status-list");list.append(...rows);return list;}
function diagnostics(text:string){return el("p",text,"panel-note");}

function showHelp(){openPopup("Klavye kısayolları",el("p","F1 — Yardım"),el("p","Ctrl+, — Ayarlar"),el("p","F5 — WinGet taramasını yenile"),el("p","Ctrl+F — Arama"),el("p","Esc — Açık pencereyi kapat"));}
function showError(e:unknown){scanNote.textContent=String(e);scanNote.title=String(e);}
async function openTool(target:"activation"|"defender"|"uac"|"cache"|"winget"){try{await invoke("open_system_tool",{target});}catch(e){showError(e);}}
let releaseInfo:LatestRelease|null=null;
let releaseCheck:"idle"|"checking"|"done"="idle";
function showUpdateBanner(release:LatestRelease){
 if(releaseInfo?.version===release.version&&!updateBanner.hidden)return;
 releaseInfo=release;
 const mark=el("span","","update-banner-icon");mark.append(glyph("sparkles"));
 const copy=el("div","","update-banner-copy");
 copy.append(el("strong","Yeni sürüm "+release.version+" mevcut"),el("small","Şu anki sürüm "+APP_VERSION+" · güncellemeyi indirebilirsin","muted"));
 const download=button("İndir","Yeni sürümü indir",()=>void openReleasesPage(),"primary update-download");download.prepend(glyph("download"));
 const dismiss=button("×","Güncelleme bildirimini kapat",()=>{updateBanner.hidden=true;},"icon-button");
 updateBanner.replaceChildren(mark,copy,download,dismiss);updateBanner.hidden=false;
}
async function openReleasesPage(){try{await invoke("open_releases_page");}catch(e){showError(e);}}
async function checkForUpdates(manual=false){
 if(releaseCheck==="checking")return;
 releaseCheck="checking";
 try{
  const response=await fetch("https://api.github.com/repos/byGOG/WinGetHub/releases/latest",{headers:{Accept:"application/vnd.github+json"},cache:"no-store"});
  if(!response.ok)throw Error("HTTP "+response.status);
  const release=latestRelease(await response.json());
  if(!release)throw Error("Sürüm bilgisi okunamadı.");
  if(isNewerVersion(release.version,APP_VERSION)){
   showUpdateBanner(release);
   if(manual)scanNote.textContent="Yeni sürüm bulundu: "+release.version;
  }else{
   releaseInfo=null;updateBanner.hidden=true;
   if(manual)scanNote.textContent="WinGetHub güncel: "+APP_VERSION;
  }
 }catch(e){
  if(manual)scanNote.textContent="Güncelleme denetlenemedi: "+String(e);
 }finally{releaseCheck="done";}
}
function scriptButton(a:Entry){
 const b=button("Çalıştır",a.Name+" PowerShell betiğini çalıştır",()=>void runScript(a),"script-launch");
 b.prepend(glyph("play"));
 return b;
}
function adminScriptButton(a:Entry){
 const b=button("Yönetici olarak çalıştır",a.Name+" PowerShell betiğini yönetici olarak çalıştır",()=>void runScript(a,true));
 b.prepend(glyph("shield"));
 return b;
}
async function runScript(a:Entry,elevated=false){
 if(running){showQueue();return;}
 if(drawer.open)drawer.close();
 scanNote.textContent=a.Name+" PowerShell penceresi açılıyor…";
 scanNote.title=scanNote.textContent;
 try{
  const started=await invoke<boolean>("run_catalog_script",{name:a.Name,elevated});
  const result=started?a.Name+" PowerShell penceresi kapandı.":elevated?"Yönetici onayı iptal edildi.":a.Name+" PowerShell betiği başlatılamadı.";
  scanNote.textContent=result;scanNote.title=result;
 }catch(e){showError(e);}
}
async function openSite(a:Entry){try{await invoke("open_website",{name:a.Name});}catch(e){showError(e);}}
async function launch(a:Entry){try{await invoke("launch_application",{name:a.Name});}catch(e){showError(e);}}
function showSettings(){
 openPopup("Ayarlar",appearancePanel(()=>popup.close(),{
  openCache:()=>void openTool("cache"),
  clearCache:()=>clearScanCache(),
  clearHidden:()=>{hiddenUpdates.clear();try{localStorage.removeItem(hiddenKey);}catch{}render();},
  checkUpdates:()=>void checkForUpdates(true)
 }));
}
function showAbout(){
 const hero=panelHero("","WinGetHub","byGOG · Uygulama merkezi");
 const mark=hero.querySelector(".panel-mark")!;
 const img=el("img");img.src=brandImg.src;img.alt="";mark.append(img);
 systemPopup("Hakkında",hero,
  metrics(metric("Uygulama sürümü",APP_VERSION,"Rust önizleme"),metric("Katalog",catalog?catalog.Applications.length+" uygulama":"—",catalog?catalog.Categories.length+" kategori":undefined)),
  statusList(statusLine("Altyapı","Rust · Tauri · TypeScript","Masaüstü"),statusLine("WinGet",currentVersion||"Sürüm bilgisi yok",healthLabels[availability],availability==="ready"?"green":"neutral")),
  diagnostics("Kurulum, kaldırma ve güncelleme işlem planı onaylandıktan sonra başlar."),
  panelActions(button("Kapat","Hakkında penceresini kapat",()=>popup.close(),"primary")));
}
function sideButton(label:string,detail:string,_icon:string,fn:()=>void,cls=""){
 const b=button("",label,fn,"side-action "+cls);const text=el("span","","side-action-text");text.append(el("strong",label),el("small",detail,"muted"));const types:Record<string,IconName>={"Microsoft Defender":"shield","UAC Ayarları":"settings","Ayarlar":"settings","Geçmiş":"history","Hakkında":"info","WinGet":"terminal"};
 const mark=el("span","","side-icon");
 if(label==="Güncelleme Merkezi"){mark.classList.add("update-logo");const logo=el("img");logo.src=updateCenterLogo;logo.alt="";mark.append(logo);}else mark.append(glyph(types[label]??"info"));b.append(mark,text,el("span","›","muted"));
 if(label==="Güncelleme Merkezi"){b.classList.toggle("active",updatesView);b.setAttribute("aria-pressed",String(updatesView));}
 return b;
}
function renderTools(){
 sideTools.replaceChildren(
 sideButton("Güncelleme Merkezi",inventory?updateText():"Tarama bekleniyor","↻",()=>{updatesView=true;search.value="";updateFilter="all";renderNav();render();grid.scrollTop=0;},"gold"),
 sideButton("Microsoft Defender","Windows Güvenliği'ni aç","◈",()=>openTool("defender"),"tool-defender"),
 sideButton("UAC Ayarları","Windows ayarlarını aç","◉",()=>openTool("uac"),"tool-uac"),
 sideButton("Ayarlar","Görünüm ve kişiselleştirme","",showSettings,"tool-settings"),
 sideButton("Geçmiş",historyDetail(),"↺",showHistory,"tool-history"),
 sideButton("Hakkında","WinGetHub · byGOG","ⓘ",showAbout,"tool-about"),
 wingetButton());
}
type Availability="checking"|"ready"|"missing"|"unknown";
let availability:Availability="checking";
let currentVersion="";
let fromCache=false;
let probeSequence=0;
const healthLabels:Record<Availability,string>={
 checking:"Kontrol ediliyor",ready:"Kurulu",missing:"Bulunamadı",unknown:"Doğrulanamadı"
};
function reportVersion(version?:string|null,error?:string|null){
 currentVersion=version?.trim()??"";
 availability=currentVersion?"ready":error==="WinGet bulunamadı."?"missing":"unknown";
}
function wingetButton(){
 const b=sideButton("WinGet",healthLabels[availability],"",showWinget,"winget-card "+availability);
 const mark=b.querySelector(".side-icon")!;
 mark.replaceChildren(glyph(availability==="ready"?"check":availability==="checking"?"refresh":"info"));
 b.setAttribute("aria-description",healthLabels[availability]);
 b.title="WinGet · "+healthLabels[availability]+(currentVersion?" · "+currentVersion:"");
 return b;
}
async function showWinget(){
 const seq=++probeSequence;
 const body=el("div","","winget-report");
 body.setAttribute("aria-live","polite");
 systemPopup("WinGet durumu",body);
 body.append(panelHero("…","WinGet kontrol ediliyor","Windows paket yöneticisinin yanıtı bekleniyor."));
 try{
  const result=await invoke<ReadResult>("read_winget",{operation:"version"});
  if(seq!==probeSequence)return;
  reportVersion(result.success?result.stdout:null);
 }catch(error){
  if(seq!==probeSequence)return;
  reportVersion(null,String(error));
 }
 renderTools();
 renderWingetReport();
}
function renderWingetReport(){
 const body=popupBody.querySelector<HTMLElement>(".winget-report");
 if(!body||!popup.open||availability==="checking")return;
 const ready=availability==="ready";
 const missing=availability==="missing";
 const hero=panelHero(ready?"✓":"!",ready?"WinGet kurulu ve çalışıyor":missing?"WinGet bulunamadı":"WinGet durumu doğrulanamadı",
  ready?"WinGetHub, uygulamaları kurmak, güncellemek ve kaldırmak için WinGet kullanır.":
  missing?"Windows, WinGet komutunu bulamadı. Uygulama Yükleyicisi eksik veya komut kısayolu kapalı olabilir.":
  "WinGet sürümü okunamadı. Bu durum tek başına WinGet’in kaldırıldığı anlamına gelmez.",
  ready?"teal":"amber");
 body.replaceChildren(hero);
 const help=button("Microsoft rehberi ↗","Microsoft WinGet yardım sayfası",()=>openTool("winget"));
 if(ready){
  const left=unresolvedCount();
  const available=!!inventory?.winget_version;
  const summary=scanning?"Uygulamalar kontrol ediliyor.":!available?"Uygulamaları görmek için listeyi yenile.":left?
   left+" uygulamanın kurulu olup olmadığı belirlenemedi.":"Katalogdaki tüm WinGet uygulamaları kontrol edildi.";
  body.append(statusList(
   statusLine("WinGet sürümü","Bilgisayarındaki Windows paket yöneticisi",currentVersion,"green"),
   statusLine("Uygulama listesi",summary,scanning?"Taranıyor":!available?"Yenile":left?"Eksik":"Tamamlandı",scanning?"neutral":!available||left?"amber":"green")
  ));
  if(lastScan&&available)body.append(el("p","Son tarama · "+lastScan+(fromCache?" · Kayıtlı sonuçlar gösteriliyor.":""),"report-time"));
  const refresh=button("Uygulamaları yeniden tara","WinGet paketlerini yeniden tara",refreshFromPopup,"primary");
  refresh.disabled=scanning||running;
  body.append(panelActions(help,refresh));
 }else{
  const steps=el("ol","","winget-steps");
  for(const step of ["Microsoft Store’da Uygulama Yükleyicisi’ni (App Installer) aç ve yükle veya güncelle.",
   "Windows Ayarları’nda Uygulama yürütme diğer adları bölümünden winget.exe seçeneğini kontrol et.",
   "WinGetHub’a dön ve Tekrar dene düğmesine bas."])steps.append(el("li",step));
  body.append(steps,panelActions(help,button("Tekrar dene","WinGet durumunu tekrar kontrol et",showWinget,"primary")));
 }
}
function showLogoImage(icon:HTMLElement,src:string,onError?:()=>void){
 const image=el("img");image.alt="";image.loading="lazy";image.decoding="async";
 image.addEventListener("load",()=>{icon.classList.add("has-logo");icon.style.removeProperty("background-color");},{once:true});
 image.addEventListener("error",()=>{image.remove();icon.classList.remove("has-logo");onError?.();},{once:true});
 icon.append(image);image.src=src;
}
function logo(a:Entry){
 const icon=el("div","","app-icon");icon.setAttribute("aria-hidden","true");
 if(/^#[0-9a-f]{6}$/i.test(a.Color))icon.style.backgroundColor=a.Color;
 icon.append(el("span",a.Initial,"app-initial"));
 const p=record(a);
 const shell=p?shellIcons.get(p.id.toLowerCase()):undefined;
 if(Object.hasOwn(logoPaths,a.Name))showLogoImage(icon,logoPaths[a.Name],()=>{if(shell)showLogoImage(icon,shell);});
 else if(shell)showLogoImage(icon,shell);
 return icon;
}
function externalLogo(p:Package){
 const mark=el("span","","app-icon update-fallback");mark.setAttribute("aria-hidden","true");
 const shell=shellIcons.get(p.id.toLowerCase());
 if(shell)showLogoImage(mark,shell,()=>mark.append(glyph("refresh")));
 else mark.append(glyph("refresh"));
 return mark;
}
function badge(a:Entry){
 const value=state(a);
 const mark=el("span",value==="unknown"&&scanning?"TARANIYOR":labels[value],"state "+value);
 mark.dataset.package=a.Name;
 return mark;
}
function filteredEntries(){
 if(!catalog)return [];
 const q=search.value.trim();
 return catalog.Applications.filter(a=>{
  const p=record(a);
  const inScope=updatesView?p&&matchesUpdate(p):!!q||!category||a.Category===category;
  return inScope&&searchMatch(q,a.Name,a.Description,a.Id??"",a.Category);
 });
}
function matchesFilter(a:Entry,key:string){
 if(key==="all")return true;
 if(key==="installed")return isPackage(a)&&!!record(a);
 if(key==="selected")return selected.has(a.Name);
 return state(a)===key;
}
function visibleEntries(){
 const rows=filteredEntries().filter(a=>updatesView||matchesFilter(a,filter));
 if(sort.value!=="default")rows.sort((a,b)=>a.Name.localeCompare(b.Name,"tr")*(sort.value==="az"?1:-1));
 return rows;
}
function renderControls(){
 const rows=filteredEntries();
 viewBar.hidden=updatesView;
 grid.classList.toggle("gallery",!updatesView&&layout==="grid");
 filters.replaceChildren();
 for(const [key,title] of [["all","Tümü"],["installed","Kurulu"],["missing","Kurulu değil"],["unknown",scanning?"Taranıyor":"Belirsiz"],["web","Web"],["script","Betik"],["selected","Seçili"]]){
  const count=rows.filter(a=>matchesFilter(a,key)).length;
  const b=button(title,title,()=>{filter=key;render();grid.scrollTop=0;});
  b.append(el("small",String(count)));b.setAttribute("aria-pressed",String(filter===key));filters.append(b);
 }
 modes.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.layout===layout)));
 sync.disabled=scanning||running;sync.classList.toggle("spinning",scanning);
}
function renderNav(){
 nav.replaceChildren();if(!catalog)return;
 for(const item of [{Name:"",Display:"Tüm uygulamalar"},...catalog.Categories]){
  const active=!updatesView&&item.Name===category;
  const b=button("",item.Display,()=>{category=item.Name;search.value="";filter="all";updatesView=false;renderNav();render();grid.scrollTop=0;},active?"active":"");
  b.setAttribute("aria-pressed",String(active));
  const icon=el("span","","nav-icon");
  const visual=item.Name?categoryVisuals[item.Name]:undefined;
  if(visual){icon.style.setProperty("--cat",visual.color);icon.append(glyph(visual.icon));}
  else if(!item.Name){icon.classList.add("all");icon.append(glyph("grid"));}
  else icon.append(glyph("folder"));
  b.append(icon,el("span",item.Display,"nav-label"),el("small",String(catalog.Applications.filter(a=>!item.Name||a.Category===item.Name).length),"nav-count"));nav.append(b);
 }
}
function showSelection(){
 const entries=catalog?.Applications.filter(a=>selected.has(a.Name))??[];
 const external=updatesView?selectedExternalPackages():[];
 if(!entries.length&&!external.length){popup.close();return;}
 const list=el("div","","selection-list");
 const summary=el("div","","selection-summary");
 const count=el("strong");
 const caption=el("span");
 const action=updatesView?"upgrade":"install";
 const review=button(updatesView?"Güncellemeleri incele":"Kurulumu incele","İşlem planını incele",
  ()=>void showPlan([...selected],action,updatesView?selectedExternalRefs():[]),"primary");
 review.append(glyph("arrow"));
 const mark=el("span","","selection-mark");
 mark.append(glyph("check"));
 summary.append(mark,count,caption);
 function updateSummary(){
  count.textContent=selectionTotal()+" uygulama";
  caption.textContent=updatesView?"Güncelleme için seçildi":"Kurulum için seçildi";
 }
 updateSummary();
 for(const a of entries){
  const item=el("div","","selection-item");
  const copy=el("div");
  const subtitle=el("small","","selection-subtitle");
  subtitle.append(el("span",a.Category,"selection-category"),
   el("span",a.Description.trim()||a.Category,"selection-description"));
  copy.append(el("strong",a.Name),subtitle);
  item.addEventListener("mouseenter",()=>item.classList.add("show-description"));
  item.addEventListener("mouseleave",()=>item.classList.remove("show-description"));
  const remove=button("×",a.Name+" seçimini kaldır",()=>{
   const next=item.nextElementSibling??item.previousElementSibling;
   selected.delete(a.Name);
   item.remove();
   render();
   if(!selectionTotal()){popup.close();return;}
   updateSummary();
   next?.querySelector("button")?.focus();
  },"icon-button");
  item.append(logo(a),copy,el("span",source(a),"selection-source"),remove);
  list.append(item);
 }
 for(const p of external){
  const item=el("div","","selection-item");
  const copy=el("div");
  const subtitle=el("small","","selection-subtitle");
  const ref=externalRef(p);
  subtitle.append(el("span","Katalog dışı","selection-category"),
   el("span",(ref?.source==="msstore"?"Microsoft Store · ":"WinGet · ")+p.id,"selection-description"));
  copy.append(el("strong",p.name),subtitle);
  item.addEventListener("mouseenter",()=>item.classList.add("show-description"));
  item.addEventListener("mouseleave",()=>item.classList.remove("show-description"));
  const remove=button("×",p.name+" seçimini kaldır",()=>{
   const next=item.nextElementSibling??item.previousElementSibling;
   externalSelection.delete(p.id.toLowerCase());
   item.remove();
   render();
   if(!selectionTotal()){popup.close();return;}
   updateSummary();
   next?.querySelector("button")?.focus();
  },"icon-button");
  item.append(externalLogo(p),copy,el("span",ref?.source==="msstore"?"Microsoft Store":"WinGet","selection-source"),remove);
  list.append(item);
 }
 const footer=panelActions(button("Seçimi temizle","Tüm seçimleri temizle",()=>{
  selected.clear();if(updatesView)externalSelection.clear();render();popup.close();
 },"quiet"),review);
 systemPopup("Seçilen uygulamalar",summary,list,footer);
 popup.classList.add("selection-window");
}
function setSelection(){
 const chosen=catalog?.Applications.filter(a=>selected.has(a.Name))??[];
 const external=updatesView?selectedExternalPackages():[];
 const count=chosen.length+external.length;
 total.disabled=!count;
 total.setAttribute("aria-label","Seçilen uygulamaları göster · "+count);
 total.replaceChildren(el("strong",String(count)),el("span",count?"Seçili":"Uygulama seç"));
 if(count){
  const stack=el("div","","selection-stack");
  for(const a of chosen.slice(0,3))stack.append(logo(a));
  for(const p of external){
   if(stack.childElementCount>=3)break;
   stack.append(externalLogo(p));
  }
  total.append(stack,glyph("arrow"));
 }
 clear.disabled=!count;
 download.disabled=!count||running;
 install.disabled=scanning||running||!chosen.some(a=>eligible(a,"install"));
 upgrade.disabled=scanning||running||!(chosen.some(a=>eligible(a,"upgrade"))||external.length>0);
 install.hidden=download.hidden=cache.hidden=updatesView;
}
function renderStats(){
 if(!catalog)return;
 const installed=catalog.Applications.filter(a=>isPackage(a)&&record(a)).length;
 catalogStat.textContent=catalog.Applications.length+" uygulama · "+catalog.Categories.length+" kategori";
 installedStat.textContent=scanning?"Sistem taranıyor…":inventory?installed+" kurulu"+(unresolvedCount()?" (doğrulanan)":""):"Tarama bekleniyor";
 updateStat.textContent=inventory?updateText():"Güncellemeler —";
 renderTools();
}
function updateDashboard(){
 const n=updateCounts();const dash=el("section","","update-dashboard");
 const title=el("div","","update-dashboard-head");
 const heading=el("div","","update-heading");
 const mark=el("span","","update-mark");const markImg=el("img");markImg.src=updateCenterLogo;markImg.alt="";mark.append(markImg);
 const copy=el("div","","update-copy");copy.append(el("small","WINGETHUB  /  WINGET","update-kicker"),el("h3","Güncelleme Merkezi"),el("p",lastScan?"Son tarama: "+lastScan:"Sistem taraması bekleniyor","muted"));
 const refresh=button(scanning?"Taranıyor…":"Yenile","Güncellemeleri yeniden tara",()=>void scan());refresh.disabled=scanning;refresh.prepend(glyph("refresh"));
 heading.append(mark,copy);title.append(heading,refresh);
 const filters=el("div","","update-filters");
 for(const [value,label,num] of [["all","Tümü",n.confirmed+n.review],["update","Güncelleme",n.confirmed],["review","Sürümü belirsiz",n.review],["hidden","Gizlenenler",n.concealed]] as const){
  const b=button(label+" · "+num,label,()=>{updateFilter=value;render();},updateFilter===value?"active":"");b.setAttribute("aria-pressed",String(updateFilter===value));filters.append(b);
 }
 if(updateFilter!=="hidden")filters.append(upgrade);
 dash.append(title,metrics(metric("Güncelleme",inventory?String(n.confirmed):"—","Bilinen kurulu sürüm","accent"),metric("Kontrol gerekli",inventory?String(n.review):"—","Kurulu sürüm bilinmiyor","caution")),filters);
 return dash;
}
function versionPair(p:Package){
 const row=el("div","","version-pair");
 const left=el("div");left.append(el("small","Kurulu"),el("strong",versionLabel(p.installed)));
 const right=el("div");right.append(el("small","Sunulan"),el("strong",versionLabel(p.available)));
 row.append(left,el("span","→","version-arrow"),right);return row;
}
function selectable(a:Entry){
 return eligible(a,updatesView?"upgrade":"install");
}
function render(){
 if(!catalog)return;
 grid.setAttribute("aria-busy",String(scanning||running));
 selected=updatesView?updateSelection:installSelection;
 if(!scanning){
  for(const app of catalog.Applications){
   if(!eligible(app,"install"))installSelection.delete(app.Name);
   if(!eligible(app,"upgrade"))updateSelection.delete(app.Name);
  }
  const viableExternal=new Set((inventory?.packages??[]).filter(externalSelectable).map(p=>p.id.toLowerCase()));
  for(const id of [...externalSelection])if(!viableExternal.has(id))externalSelection.delete(id);
 }
 renderStats();renderControls();
 const vis=visibleEntries();categoryTitle.textContent=updatesView?"Güncelleme Merkezi":search.value.trim()?"Katalogda arama":category||"Tüm uygulamalar";
 status.textContent=vis.length+" katalog kaydı";
 grid.replaceChildren();
 if(updatesView)grid.append(updateDashboard());
 let renderedRows=0;
 for(const a of vis){
  renderedRows++;
  const card=el("article","",updatesView?"app-card update-card":"app-card");
  const content=el("div","","app-content");content.append(el("h2",a.Name),el("p",a.Description,"muted"));
  const p=record(a);if(p&&updateKind(p)&&(updatesView||!hidden(p)))content.append(updatesView?versionPair(p):el("small",versionLabel(p.installed)+" → "+p.available,"version-text"));
  if(updatesView&&p)content.append(visibilityButton(p,a.Name));
  card.classList.toggle("chosen",selected.has(a.Name));
  const row=el("div","","card-actions");
  row.append(updatesView&&p&&hidden(p)?el("span","GİZLENDİ","state unknown"):badge(a));
  if(a.Action==="PowerShell")row.append(scriptButton(a));
  if(p)row.append(button("▶",a.Name+" uygulamasını aç",()=>void launch(a),"icon-button launch"));
  row.append(button("ⓘ",a.Name+" uygulama ayrıntıları",()=>void showDetail(a),"icon-button"));
  if(website(a))row.append(button("↗",a.Name+" resmî sitesini aç",()=>void openSite(a),"icon-button link"));
  if(p)row.append(button("🗑︎",a.Name+" kaldırma planını göster",()=>void showPlan([a.Name],"uninstall"),"icon-button danger"));
  if(selectable(a)){
   const check=el("input");check.type="checkbox";check.checked=selected.has(a.Name);check.setAttribute("aria-label",a.Name+" seç");check.onchange=()=>{check.checked?selected.add(a.Name):selected.delete(a.Name);card.classList.toggle("chosen",check.checked);if(filter==="selected")render();else{setSelection();renderControls();}};row.append(check);
   card.classList.add("selectable");
   card.addEventListener("click",event=>{
    if(!(event.target instanceof Element)||event.target.closest("button,input,select,a,label,details,summary"))return;
    if(window.getSelection()?.type==="Range")return;
    check.click();
   });
  }
  const mark=logo(a);
  const tick=el("span","","selection-tick");tick.append(glyph("check"));mark.append(tick);
  card.append(mark,content,row);grid.append(card);
 }
if(updatesView){
  for(const p of visibleExternalPackages()){
   renderedRows++;
   const card=el("article","","app-card update-card external");
   const content=el("div","","app-content");
   content.append(el("h2",p.name),el("p","Katalog dışı · "+p.id,"muted"),versionPair(p),visibilityButton(p,p.name));
   const mark=externalLogo(p);
   const row=el("div","","card-actions");
   row.append(hidden(p)?el("span","GİZLENDİ","state unknown"):el("span",labels[updateKind(p)!],"state "+updateKind(p)));
   const canSelect=externalSelectable(p);
   card.classList.toggle("chosen",canSelect&&externalSelection.has(p.id.toLowerCase()));
   if(canSelect){
    const check=el("input");check.type="checkbox";check.checked=externalSelection.has(p.id.toLowerCase());
    check.setAttribute("aria-label",p.name+" seç");
    check.onchange=()=>{
     if(check.checked)externalSelection.add(p.id.toLowerCase());else externalSelection.delete(p.id.toLowerCase());
     card.classList.toggle("chosen",check.checked);
     if(filter==="selected")render();else{setSelection();renderControls();}
    };
    row.append(check);card.classList.add("selectable");
    card.addEventListener("click",event=>{
     if(!(event.target instanceof Element)||event.target.closest("button,input,select,a,label,details,summary"))return;
     if(window.getSelection()?.type==="Range")return;
     check.click();
    });
   }
   card.append(mark,content,row);grid.append(card);
  }
}
 if(updatesView)status.textContent=renderedRows+" paket";
 if(!renderedRows)grid.append(el("p",updatesView?(scanning?"Güncellemeler taranıyor…":"Bu görünümde paket bulunamadı."):"Eşleşen uygulama bulunamadı.","empty-state"));
all.disabled=!(vis.some(selectable)||(updatesView&&visibleExternalPackages().some(externalSelectable)));setSelection();
}
const inventoryKey="wingethub.inventory.v1";
let scannedAt=0;
function packageIds(data:Catalog){
 return new Map(data.Applications.filter(isPackage).map(a=>[a.Name,a.Id!] as const));
}
function catalogKey(data:Catalog){
 return JSON.stringify([data.SchemaVersion,data.UpdatedAt,
  data.Applications.filter(isPackage).map(a=>[a.Name,a.Id,source(a)])]);
}
function clearScanCache(){
 try{localStorage.removeItem(inventoryKey);localStorage.removeItem(cacheKey);}catch{}
}
function saveInventory(){
 if(!catalog||!inventory?.winget_version||!scannedAt)return;
 const saved:Snapshot={
  key:catalogKey(catalog),time:scannedAt,winget:inventory.winget_version,
  packages:inventory.packages,absent:[...absent]
 };
 try{localStorage.setItem(inventoryKey,JSON.stringify(saved));}catch{}
}
function restoreInventory(data:Catalog){
 let raw:string|null;
 try{raw=localStorage.getItem(inventoryKey);}catch{return false;}
 const saved=readSnapshot(raw,catalogKey(data),Date.now(),packageIds(data));
 if(!saved)return false;
 scannedAt=saved.time;
 lastScan=new Date(scannedAt).toLocaleTimeString("tr-TR");
 inventory={winget_version:saved.winget,packages:saved.packages,complete:false,error:null};
 fromCache=true;reportVersion(saved.winget);
 packageMap=new Map(saved.packages.map(p=>[p.id.toLowerCase(),p]));
 absent.clear();
 for(const name of saved.absent)absent.add(name);
 const remaining=unresolvedCount();
 inventory.complete=!remaining;
 if(remaining)inventory.error=remaining+" paket doğrulanamadı.";
 scanNote.textContent="Önbellekten · "+lastScan+(remaining?" · "+remaining+" belirsiz":"")+" · F5 ile yenile";
 scanNote.title=scanNote.textContent;
 render();
 loadInstalledIcons();
 return true;
}
async function refreshChanged(names:string[]){
 if(!catalog||!inventory||!names.length)return;
 const ids=packageIds(catalog);
 const changed=new Set(names);
 scanning=true;
 scanNote.textContent="İşlem yapılan paketler doğrulanıyor…";
 // Keep known absences when a formerly complete scan becomes partial.
 inventory.complete=false;
 for(const [name,id] of ids){
  if(!changed.has(name))continue;
  packageMap.delete(id.toLowerCase());
  absent.delete(name);
  try{
   const value=await invoke<Package|null>("check_package",{name});
   const time=Date.now();
   const entry=cachedResult({time,value},id,time);
   if(entry?.value)packageMap.set(id.toLowerCase(),entry.value);
   else if(entry?.value===null)absent.add(name);
  }catch{ /* An unverified target stays unknown. */ }
 }
 inventory.packages=[...packageMap.values()];
 const remaining=unresolvedCount();
 inventory.complete=!remaining;
 inventory.error=remaining?remaining+" paket doğrulanamadı.":null;
 saveInventory();
 scanning=false;
 scanNote.textContent=inventory.error??"İşlem yapılan paketler yenilendi · F5 ile tümünü tara";
 scanNote.title=scanNote.textContent;
 render();renderWingetReport();
 if(drawer.open)refreshDetail?.();
 loadInstalledIcons();
}
async function scan(force=true){
 if(scanning||running)return;
 fromCache=false;availability="checking";currentVersion="";
 scanning=true;absent.clear();reused=0;lastScan=null;
 if(force)clearScanCache();
 scanNote.textContent="WinGet ile kurulu paketler ve güncellemeler taranıyor…";render();
 try{
  inventory=await invoke<Inventory>("scan_system");
  reportVersion(inventory.winget_version,inventory.error);
  packageMap=new Map(inventory.packages.map(p=>[p.id.toLowerCase(),p]));
  render();
  await resolveMissingEntries(inventory,force);
  if(inventory.complete&&catalog){
   for(const a of catalog.Applications)if(isPackage(a)&&!record(a))absent.add(a.Name);
  }
  scannedAt=Date.now();
  lastScan=new Date(scannedAt).toLocaleTimeString("tr-TR");
  saveInventory();
  const remaining=unresolvedCount();
  const note=!inventory.winget_version?"WinGet · "+healthLabels[availability]+" · Yardım için sol menüden WinGet’i aç":
   remaining?"Kısmi tarama · "+remaining+" paket doğrulanamadı":"Katalog tarandı · "+lastScan;
  scanNote.textContent=note+(reused?" · "+reused+" sonuç önbellekten":"");
  scanNote.title=remaining&&inventory.error?inventory.error:scanNote.textContent;
 }catch(e){reportVersion(null,String(e));inventory=null;packageMap.clear();showError(e);}
 finally{scanning=false;render();renderWingetReport();if(drawer.open)refreshDetail?.();loadInstalledIcons();}
}
function metadata(text:string){
 const fields:Record<string,string>={};for(const line of text.split(/\r?\n/)){const m=line.match(/^\s*([^:]{2,70}):\s*(.+)$/);if(m)fields[m[1].trim().toLocaleLowerCase("tr")]=m[2].trim();}
 const get=(...keys:string[])=>keys.map(k=>fields[k.toLocaleLowerCase("tr")]).find(Boolean);
 return {version:get("Version","Sürüm"),publisher:get("Publisher","Yayıncı"),developer:get("Author","Developer","Yazar","Geliştirici"),license:get("License","Lisans"),type:get("Installer Type","Yükleyici Türü"),hash:get("Installer SHA256","Installer SHA-256","Yükleyici SHA256","Yükleyici SHA-256"),architecture:get("Architecture","Mimari"),tags:get("Tags","Etiketler"),url:get("Installer Url","Installer URL","Yükleyici URL'si")};
}
function field(label:string,value:string|undefined){const row=el("div","","field-row");row.append(el("dt",label),el("dd",value||"Belirtilmemiş"));return row;}
async function showDetail(a:Entry){
 const seq=++detailSequence;
 drawerTitle.textContent="Uygulama ayrıntıları";
 const hero=el("section","","app-hero");
 if(/^#[0-9a-f]{6}$/i.test(a.Color))hero.style.setProperty("--brand",a.Color);
 const identity=el("div","","identity");
 const name=el("div");name.append(el("h2",a.Name),el("p",a.Category,"muted"));
 const stateBar=el("div","","hero-status");
 identity.append(logo(a),name,stateBar);
 hero.append(identity,el("p",a.Description,"hero-description"));
 const versions=el("section","","versions");
 const installed=el("div","","version-box"),installedText=el("strong");
 installed.append(el("small","Kurulu sürüm"),installedText);
 const available=el("div","","version-box"),versionText=el("strong",record(a)?.available??"—");
 available.append(el("small","Güncel sürüm"),versionText);
 versions.append(installed,glyph("arrow"),available);versions.hidden=!isPackage(a);
 const fields=el("dl","","fields");
 fields.append(field("Paket kimliği",a.Id??undefined),field("Kaynak",isPackage(a)?source(a):a.Action??"Web"));
 const metaStatus=el("p",isPackage(a)?"WinGet ayrıntıları alınıyor…":a.Action==="PowerShell"?"Çalıştır betiği hemen başlatır.":"Bu bağlantı tarayıcıda açılır.","muted");
 const meta=el("section","","detail-section");
 drawerBody.replaceChildren(hero,versions,el("h3","Paket bilgileri","detail-label"),fields,metaStatus,meta);
 drawerBody.scrollTop=0;
 let previous="";
 refreshDetail=()=>{
  const p=record(a);
  const key=state(a)+String(scanning)+(p?.installed??"");
  if(key===previous)return;
  previous=key;
  stateBar.replaceChildren(badge(a));
  installedText.textContent=p?versionLabel(p.installed):state(a)==="missing"?"Kurulu değil":scanning?"Taranıyor…":"—";
  if(versionText.textContent==="—"&&p?.available)versionText.textContent=p.available;
  drawerFooter.replaceChildren();
  if(state(a)==="update")drawerFooter.append(button("Güncelle","Güncelleme planını göster",()=>void showPlan([a.Name],"upgrade"),"primary"));
  if(p)drawerFooter.append(button("Kaldır","Kaldırma komutunu önizle",()=>void showPlan([a.Name],"uninstall"),"danger"));
  if(a.Action==="PowerShell")drawerFooter.append(scriptButton(a),adminScriptButton(a));
  if(a.Name==="Microsoft Activation Scripts")drawerFooter.append(button("Etkinleştirme ayarları","Windows Etkinleştirme ayarlarını aç",()=>openTool("activation"),"activation-settings"));
  if(website(a))drawerFooter.append(button("Resmî site ↗","Resmî siteyi aç",()=>void openSite(a)));
  if(p)drawerFooter.append(button("Uygulamayı aç","Uygulamayı başlat",()=>void launch(a),"primary"));
  else if(isPackage(a))drawerFooter.append(button("Kur","Kurulum komutunu önizle",()=>void showPlan([a.Name],"install"),"primary"));
 };
 refreshDetail();
 if(!drawer.open)drawer.showModal();
 if(!isPackage(a))return;
 try{
   const result=await invoke<ReadResult>("package_details",{name:a.Name});if(seq!==detailSequence||!drawer.open)return;
   if(!result.success){metaStatus.textContent="WinGet ayrıntıları alınamadı: "+result.code;meta.append(el("pre",result.stderr||result.stdout));return;}
   const m=metadata(result.stdout);versionText.textContent=m.version??record(a)?.available??"—";
   for(const [label,value] of [["Yayıncı",m.publisher],["Geliştirici",m.developer],["Lisans",m.license]] as const){
    if(value)fields.append(field(label,value));
   }
   const technical=el("details"),extra=el("dl","","fields");
   for(const [label,value] of [["Yükleyici türü",m.type],["Mimari",m.architecture],["Etiketler",m.tags],["SHA-256",m.hash]] as const){
    if(value)extra.append(field(label,value));
   }
   if(extra.childElementCount){technical.append(el("summary","Teknik ayrıntılar"),extra);meta.append(technical);}
   metaStatus.hidden=true;
   const raw=el("details");raw.append(el("summary","WinGet ham çıktısı"),el("pre",result.stdout));meta.append(raw);
 }catch(e){if(seq===detailSequence&&drawer.open)metaStatus.textContent=String(e);}
}
const verbs:Record<Operation,string>={install:"Kur",upgrade:"Güncelle",uninstall:"Kaldır",download:"Önbelleğe indir"};
type Outcome={name:string;verified:boolean;message:string;code:number|null;agreement?:string|null};
const queueDialog=el("dialog","","popup system-dialog terminal-window");
const queueTitle=el("h2","İşlem kuyruğu");
const queueHead=el("div","","popup-head"),queueBody=el("div","","popup-body");
queueTitle.id="queue-title";queueDialog.setAttribute("aria-labelledby","queue-title");
queueHead.append(queueTitle,button("×","Kuyruğu gizle",()=>queueDialog.close(),"icon-button"));
queueDialog.append(queueHead,queueBody);root.append(queueDialog);
for(const dialog of [popup,drawer,queueDialog]){
 let pressedOutside=false;
 function outside(e:PointerEvent){
  const r=dialog.getBoundingClientRect();
  return e.target===dialog&&(e.clientX<r.left||e.clientX>=r.right||e.clientY<r.top||e.clientY>=r.bottom);
 }
 dialog.addEventListener("pointerdown",e=>{pressedOutside=e.button===0&&outside(e);});
 dialog.addEventListener("pointercancel",()=>{pressedOutside=false;});
 dialog.addEventListener("pointerup",e=>{
  if(pressedOutside&&outside(e)&&e.button===0)dialog.close();
  pressedOutside=false;
 });
}
let running=false;
function showQueue(){
 if(!queueDialog.open)queueDialog.showModal();
 const output=queueBody.querySelector("pre");
 if(output)output.scrollTop=output.scrollHeight;
}
function eligible(a:Entry,op:Operation){
 if(!isPackage(a))return false;
 if(op==="install")return state(a)==="missing";
 if(op==="upgrade")return state(a)==="update";
 return op==="download"?state(a)==="missing":!!record(a);
}
async function showPlan(names:string[],operation:Operation,external:ExternalRef[]=[]){
 const requests=operation==="upgrade"?external.filter((ref,index,list)=>list.findIndex(item=>item.id.toLowerCase()===ref.id.toLowerCase())===index):[];
 if(!names.length&&!requests.length)return;
 if(running){showQueue();return;}
 if(drawer.open)drawer.close();
 const pending=el("p","Paketler kontrol ediliyor…");
 openPopup("İşlem planı",pending);
 if(scanning&&operation!=="download"){pending.textContent="Tarama devam ediyor. Tamamlandığında tekrar deneyin.";return;}
 const targets=names.filter(name=>catalog?.Applications.some(a=>a.Name===name&&eligible(a,operation)));
 if(!targets.length&&!requests.length){
  pending.textContent=operation==="upgrade"?"Sürümü bilinen ve güncellemesi olan bir paket seçin.":operation==="uninstall"?"Kaldırmak için kurulu bir paket seçin.":"Kurulum için kurulu olmadığı doğrulanan bir paket seçin.";
  return;
 }
 try{
   const plans=await invoke<Plan[]>("plan_packages",{names:targets,external:requests,operation,acceptSource:false});
  if(!popup.open||!pending.isConnected)return;
  const skipped=names.length-targets.length;
   const warning=(operation==="download"?"Yükleyiciler WinGetHub önbelleğine kaydedilecek. Kurulum yapılmayacak.":operation==="uninstall"?"Uygulama verileri silinebilir. Kaldırma işlemi hemen başlayacak.":"Paketler sırayla işlenecek. Yönetici izni istenebilir.")+" WinGet kaynak anlaşmalarını otomatik kabul etmez; gerekirse işlem sonrası onay istenir.";
  const list=el("div","","queue-list");
  popupTitle.textContent=verbs[operation]+" · "+plans.length+" paket";
  popupBody.replaceChildren(diagnostics(warning),list);
  if(skipped)list.append(el("p",skipped+" uygun olmayan seçim işleme alınmayacak.","muted"));
  for(const p of plans){
   const item=el("details","","plan-item");
   item.append(el("summary",p.name+" · "+p.id+" · "+p.source),el("pre","winget "+p.args.join(" ")));
   list.append(item);
  }
  const proceed=button(verbs[operation]+" →","İşlemi başlat",()=>{
   if(running||!proceed.isConnected||!popup.open)return;
   if(scanning&&operation!=="download"){popupBody.replaceChildren(diagnostics("Tarama tamamlandığında planı yeniden açın."));return;}
   proceed.disabled=true;popup.close();void startQueue(targets,operation,plans,false,requests);
  },operation==="uninstall"?"danger":"primary");
  popupBody.append(panelActions(button("Vazgeç","İşlemden vazgeç",()=>popup.close()),proceed));
 }catch(e){if(pending.isConnected)pending.textContent=String(e);}
}
function terminalLogo(name:string){
 const icon=el("span","","terminal-logo");
 icon.setAttribute("aria-hidden","true");
 icon.append(glyph("install"));
 if(Object.hasOwn(logoPaths,name)){
  const img=el("img");
  img.alt="";
  img.addEventListener("error",()=>img.remove(),{once:true});
  img.src=logoPaths[name];
  icon.append(img);
 }else{
  const shell=shellIconNames.get(name.toLowerCase());
  if(shell){
   const img=el("img");
   img.alt="";
   img.addEventListener("error",()=>img.remove(),{once:true});
   img.src=shell;
   icon.append(img);
  }
 }
 return icon;
}
async function startQueue(names:string[],operation:Operation,plans:Plan[],acceptSource=false,external:ExternalRef[]=[]){
 running=true;setSelection();sync.disabled=true;notice.hidden=false;notice.textContent="Kuyruğu göster";
 const line=el("p","İşlem başlatılıyor…");
 line.setAttribute("role","status");
 const log=el("pre","","console-output");
 log.tabIndex=0;
 log.setAttribute("aria-label","WinGet komut çıktısı");
 const screen=el("section","","console");
 const caption=el("div","","console-caption");
 caption.append(glyph("terminal"),el("strong","WinGet"),line);
 screen.append(caption,log);
 const paintLog=terminalWriter(log);
 let historyLog="";
 const write=(chunk:string,icon?:HTMLElement)=>{if(chunk)historyLog=(historyLog+chunk).slice(-32000);paintLog(chunk,icon);};
 const output=new Channel<string>(write);
 const bar=el("progress");bar.max=plans.length;bar.value=0;bar.setAttribute("aria-label","İşlem ilerlemesi");
 const stop=button("Kalanları durdur","Kalan paketleri durdur",async()=>{
  stop.disabled=true;
  try{await invoke("stop_packages");stop.textContent="Mevcut işlem bekleniyor…";}
  catch(e){stop.disabled=false;showError(e);}
 });
 stop.disabled=true;
 queueTitle.textContent=verbs[operation]+" · "+plans.length+" paket";
 queueBody.replaceChildren(screen,bar,panelActions(stop));
 showQueue();
 let refresh=false;
 let changed=plans.map(p=>p.name);
 let needsAgreement=false;
 let recordedResults:Outcome[]=[];
 let recordedError="";
 try{
  const progress=new Channel<number>(index=>{
   if(!bar.isConnected||!plans[index])return;
   const name=plans[index].name;
   caption.replaceChildren(terminalLogo(name),el("strong",name),line);
   bar.value=index;line.textContent=(index+1)+" / "+plans.length+" · WinGet";
   if(index===0&&plans.length>1)stop.disabled=false;
  });
  refresh=operation!=="download";
  if(refresh)clearScanCache();
   const results=await invoke<Outcome[]>("execute_packages",{names,external,operation,acceptSource,progress,output});
   recordedResults=results;
  changed=results.map(r=>r.name);
  if(refresh&&!changed.length)saveInventory();
  refresh=refresh&&changed.length>0;
  const done=results.filter(r=>r.verified);
  for(const r of done)(operation==="upgrade"?updateSelection:installSelection).delete(r.name);
  if(operation==="upgrade")for(const r of done)for(const ref of external)if(ref.name===r.name)externalSelection.delete(ref.id.toLowerCase());
   const remaining=plans.length-results.length;
   queueTitle.textContent=!results.length?"İşlem iptal edildi":remaining?"Kuyruk durdu":done.length===results.length?"İşlem tamamlandı":"İşlem doğrulanamadı";
   line.textContent=done.length+" / "+plans.length+" tamamlandı";
   if(results.some(r=>r.agreement==="source")&&!acceptSource){
    needsAgreement=true;
    queueTitle.textContent="Kaynak anlaşması gerekiyor";
    line.textContent="WinGet kaynak anlaşmaları bekleniyor";
   }
  if(results.length)write("\n");
  for(const r of results){
   const code=r.code?" · 0x"+(r.code>>>0).toString(16).toUpperCase():"";
   write((r.verified?"✓ ":"! ")+r.name+" · "+r.message+code+"\n",terminalLogo(r.name));
  }
   if(remaining)write(remaining+" işlem başlatılmadı.\n");
   if(needsAgreement)write("WinGet kaynak anlaşmalarını kabul etmek için aşağıdaki düğmeyi kullan.\n");
 }catch(e){recordedError=String(e);queueTitle.textContent="İşlem doğrulanamadı";line.textContent="Hata";write("\n"+String(e));}
 finally{
  caption.replaceChildren(glyph("terminal"),el("strong","WinGet"),line);
  running=false;notice.textContent="Komut çıktısı";renderWingetReport();
   const controls=panelActions();
   if(operation==="download")controls.append(button("Önbelleği aç","İndirilen dosyaları göster",()=>openTool("cache")));
   if(needsAgreement&&!acceptSource){
    controls.append(button("Kapat","Sonucu kapat",()=>queueDialog.close()));
    controls.append(button("Anlaşmaları kabul et ve yeniden dene","WinGet kaynak anlaşmalarını kabul edip işlemi yeniden dene",()=>void retryWithAgreements(names,operation,external),"primary"));
   }else controls.append(button("Kapat","Sonucu kapat",()=>queueDialog.close(),"primary"));
  queueBody.replaceChildren(screen,controls);
  log.scrollTop=log.scrollHeight;
  if(recordedResults.length||recordedError)recordHistory(operation,names,external,acceptSource,recordedResults,historyLog,recordedError);
  if(refresh){if(external.length)void scan(true);else void refreshChanged(changed);}else render();
 }
}
async function retryWithAgreements(names:string[],operation:Operation,external:ExternalRef[]=[]){
 if(running)return;
 try{
  const plans=await invoke<Plan[]>("plan_packages",{names,external,operation,acceptSource:true});
  if(!plans.length)throw Error("Kaynak anlaşmalarıyla plan oluşturulamadı.");
  await startQueue(names,operation,plans,true,external);
 }catch(e){showError(e);}
}
search.oninput=()=>{filter="all";render();grid.scrollTop=0;};
document.addEventListener("keydown",e=>{if(e.ctrlKey&&e.key===","&&!popup.open&&!drawer.open){e.preventDefault();showSettings();}else if(e.key==="F5"){e.preventDefault();void scan();}else if(e.key==="F1"){e.preventDefault();showHelp();}else if(e.ctrlKey&&e.key.toLowerCase()==="f"){e.preventDefault();search.focus();}});
invoke<Catalog>("catalog").then(data=>{catalog=data;category="";renderNav();if(!restoreInventory(data)){render();if(prefs.startup==="auto")void scan(false);}}).catch(showError);
void checkForUpdates();
