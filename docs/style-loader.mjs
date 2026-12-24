// Stable URLs with content hashes supplied at publication time. Styles are
// installed before a gallery renders, then reused for language/back navigation.
import { STYLE_ASSETS } from "./style-assets.mjs";
const pending=new Map();
export async function ensureStyles(...names) {
  await Promise.all(names.map(name=>{
    if(!Object.hasOwn(STYLE_ASSETS,name))throw Error("Unknown stylesheet "+name);
    if(pending.has(name))return pending.get(name);
    const promise=new Promise((resolve,reject)=>{
      const link=document.createElement("link");
      link.rel="stylesheet";
      link.href="./"+name+"?v="+STYLE_ASSETS[name];
      link.dataset.routeStyle=name;
      link.addEventListener("load",()=>resolve(link),{once:true});
      link.addEventListener("error",()=>{
        link.remove();pending.delete(name);
        reject(Error("Could not load "+name));
      },{once:true});
      document.head.append(link);
    });
    pending.set(name,promise);
    return promise;
  }));
}
