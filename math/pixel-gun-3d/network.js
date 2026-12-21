const SITE=new URL(".",document.baseURI).href;const SITE_ORIGIN=new URL(SITE).origin;
const BACKEND_RE = /^https?:\/\/pg3d\.dawnhighschool\.com(?=\/(?:action\.php|getBanList\.php|config\/))/i;
const BACKEND_PROXY="https://pixel-g3d-port.pages.dev";
const OLD_SERVER_RE = /^https?:\/\/secure\.pixelgunserver\.com\/(?=pixelgun3d-config\/gift\/)/i;
const DEAD_OLD_SERVER_RE = /^https?:\/\/secure\.pixelgunserver\.com\//i;

function isBackendUrl(url) {
  return typeof url === "string" && BACKEND_RE.test(url);
}
function isDeadOldServer(url) {
  return DEAD_OLD_SERVER_RE.test(url) && !OLD_SERVER_RE.test(url);
}
function rewriteBackendUrl(url) {
  if (typeof url !== "string") return url;
  if (OLD_SERVER_RE.test(url)) return url.replace(OLD_SERVER_RE, BACKEND_PROXY + "/pgs/");
  if (isBackendUrl(url)) return url.replace(BACKEND_RE, BACKEND_PROXY);
  return url;
}
window.rewriteBackendUrl = rewriteBackendUrl;

function urlOf(input) {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  if (input && typeof input.url === "string") return input.url;
  return String(input || "");
}

const nativeFetch=window.fetch.bind(window);
window.fetch=(input,options)=>{
 const url=urlOf(input);
 if(isDeadOldServer(url))return Promise.reject(new TypeError('Failed to fetch'));
 const rewritten=rewriteBackendUrl(url);
 if(rewritten!==url)input=typeof input==='string'||input instanceof URL?rewritten:new Request(rewritten,input);
 return nativeFetch(input,options);
};
const nativeOpen=XMLHttpRequest.prototype.open,nativeSend=XMLHttpRequest.prototype.send;
XMLHttpRequest.prototype.open=function(method,url,async=true,...rest){this.pgBlocked=isDeadOldServer(String(url));if(!this.pgBlocked)return nativeOpen.call(this,method,rewriteBackendUrl(String(url)),async,...rest)};
XMLHttpRequest.prototype.send=function(body){if(this.pgBlocked){queueMicrotask(()=>{this.dispatchEvent(new ProgressEvent('error'));this.dispatchEvent(new ProgressEvent('loadend'))});return}return nativeSend.call(this,body)};
        const OrigWebSocket = window.WebSocket;
        const PatchedWebSocket = function (url, protocols) {
          let target = String(url || "");
          if (/^wss?:\/\/[^/]*(exitgames\.com|photonengine\.io)/i.test(target)) {
            target = target
              .replace(/^ws:\/\//i, "wss://")
              .replace(/ns\.exitgames\.com/i, "ns.photonengine.io")
              .replace(/:(19090|19091|19092|19093|9090|9091|9093)(\/|$)/, "$2");
          }
          return protocols ? new OrigWebSocket(target, protocols) : new OrigWebSocket(target);
        };
        PatchedWebSocket.prototype = OrigWebSocket.prototype;
        ["CONNECTING", "OPEN", "CLOSING", "CLOSED"].forEach((k) => {
          PatchedWebSocket[k] = OrigWebSocket[k];
        });
        window.WebSocket = PatchedWebSocket;
