export type LatestRelease={version:string;url:string};
type Version=[number,number,number];

export function parseVersion(value:string):Version|null {
 const match=/^v?(\d+)\.(\d+)\.(\d+)$/.exec(value.trim());
 return match?[Number(match[1]),Number(match[2]),Number(match[3])]:null;
}
export function isNewerVersion(candidate:string,current:string):boolean {
 const next=parseVersion(candidate), today=parseVersion(current);
 if(!next||!today)return false;
 for(let i=0;i<3;i++)if(next[i]!==today[i])return next[i]>today[i];
 return false;
}
export function latestRelease(payload:unknown):LatestRelease|null {
 if(!payload||typeof payload!=="object")return null;
 const data=payload as {tag_name?:unknown;html_url?:unknown;draft?:unknown;prerelease?:unknown};
 if(data.draft===true||data.prerelease===true||typeof data.tag_name!=="string")return null;
 const version=parseVersion(data.tag_name);
 if(!version)return null;
 const url=typeof data.html_url==="string"&&/^https:\/\/github\.com\/byGOG\/WinGetHub\/releases\/tag\/[^/]+$/.test(data.html_url)
  ?data.html_url:"https://github.com/byGOG/WinGetHub/releases/latest";
 return {version:version.join("."),url};
}
