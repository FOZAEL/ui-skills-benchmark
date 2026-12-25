/** No imports here: tools/bundle.mjs uses this file too, so pictures are taken of exactly what visitors get. */
// Tested pages are written by AI models, so they run locked in: no network, no cookies, no access to this site.
export const CSP = "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; worker-src blob:; img-src data: blob:; font-src data:; media-src data: blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";

/** Runs before the page's own code: sets the theme, stands in for blocked storage and keeps links from leaving the page. */
const guard = (mode: "light" | "dark") => `<script>(function(){var m="${mode}",r=document.documentElement,set=function(){r.setAttribute("data-theme",m)};set();
["localStorage","sessionStorage"].forEach(function(k){try{window[k].length}catch(e){var d={};Object.defineProperty(window,k,{value:{getItem:function(x){return x in d?d[x]:null},setItem:function(x,v){d[x]=String(v)},removeItem:function(x){delete d[x]},clear:function(){d={}},key:function(i){return Object.keys(d)[i]||null},get length(){return Object.keys(d).length}}})}});
document.addEventListener("DOMContentLoaded",set);window.addEventListener("load",set);
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(a){var h=a.getAttribute("href");e.preventDefault();if(h.length>1&&h[0]==="#"){var t=document.getElementById(decodeURIComponent(h.slice(1)));if(t)t.scrollIntoView({behavior:"smooth"})}}});
document.addEventListener("submit",function(e){e.preventDefault()});})()</script>`;

export function prepare(html: string, mode: "light" | "dark") {
  const themed = html.replace(/<html\b([^>]*)>/i, (_, attrs: string) => `<html${attrs.replace(/\sdata-theme\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")} data-theme="${mode}">`);
  const put = (at: RegExp) => (at.test(themed) ? themed.replace(at, (m) => m + guard(mode)) : null);
  return put(/<head\b[^>]*>/i) ?? put(/<html\b[^>]*>/i) ?? put(/<!doctype[^>]*>/i) ?? guard(mode) + themed;
}
