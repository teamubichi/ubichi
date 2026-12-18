(() => {
"use strict";
const LIMIT = 12;
const proto = XMLHttpRequest.prototype;
const { open, send, abort } = proto;
const queued = new WeakMap();
const limited = new WeakSet();
const waiting = [];
let active = 0;
function drain() {
  while (active < LIMIT && waiting.length) {
    const job = waiting.shift();
    if (job.cancelled) continue;
    queued.delete(job.xhr);
    active++;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      active--;
      job.xhr.removeEventListener("loadend", finish);
      drain();
    };
    job.xhr.addEventListener("loadend", finish);
    try {
      send.apply(job.xhr, job.args);
    } catch (e) {
      finish();
      job.xhr.dispatchEvent(new Event("error"));
      job.xhr.dispatchEvent(new Event("loadend"));
    }
  }
}
function cancel(xhr) {
  const job = queued.get(xhr);
  if (!job) return;
  job.cancelled = true;
  queued.delete(xhr);
}
proto.open = function (method, url, async = true, ...rest) {
  cancel(this);
  if (async === false) limited.delete(this);
  else limited.add(this);
  return open.call(this, method, url, async, ...rest);
};
proto.send = function (...args) {
  if (!limited.has(this)) return send.apply(this, args);
  const job = { xhr: this, args, cancelled: false };
  queued.set(this, job);
  waiting.push(job);
  drain();
};
proto.abort = function () {
  cancel(this);
  return abort.call(this);
};
})();
