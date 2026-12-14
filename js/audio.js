(() => {
  if (window.ubichiSetMuted) return;
  const outputs = new Map();
  const media = new Map();
  const connect = window.AudioNode?.prototype.connect;
  const disconnect = window.AudioNode?.prototype.disconnect;
  const play = window.HTMLMediaElement?.prototype.play;
  const mutedProperty = window.HTMLMediaElement
    ? Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'muted')
    : null;
  let muted = false;
  try {
    muted = localStorage.getItem('ubichi:muted') === 'true';
  } catch {}
  function output(context) {
    let gain = outputs.get(context);
    if (!gain) {
      gain = context.createGain();
      gain.gain.value = muted ? 0 : 1;
      connect.call(gain, context.destination);
      outputs.set(context, gain);
      context.addEventListener('statechange', () => {
        if (context.state === 'closed') outputs.delete(context);
      });
    }
    return gain;
  }
  function isLive(node) {
    return node.context && !('startRendering' in node.context);
  }
  if (connect) {
    AudioNode.prototype.connect = function (destination, ...args) {
      if (destination === this.context?.destination && isLive(this)) {
        connect.call(this, output(this.context), ...args);
        return destination;
      }
      return connect.call(this, destination, ...args);
    };
    AudioNode.prototype.disconnect = function (destination, ...args) {
      if (destination === this.context?.destination && outputs.has(this.context)) {
        return disconnect.call(this, outputs.get(this.context), ...args);
      }
      if (arguments.length === 0) return disconnect.call(this);
      return disconnect.call(this, destination, ...args);
    };
  }
  function setElementMuted(element, value) {
    if (mutedProperty?.set) mutedProperty.set.call(element, value);
    else element.muted = value;
  }
  function track(element) {
    if (!media.has(element)) media.set(element, mutedProperty?.get?.call(element) ?? false);
    if (muted) setElementMuted(element, true);
  }
  if (mutedProperty?.set) {
    Object.defineProperty(HTMLMediaElement.prototype, 'muted', {
      configurable: true,
      enumerable: mutedProperty.enumerable,
      get() {
        return media.has(this) ? media.get(this) : mutedProperty.get.call(this);
      },
      set(value) {
        media.set(this, Boolean(value));
        mutedProperty.set.call(this, muted || Boolean(value));
      },
    });
  }
  if (play) {
    HTMLMediaElement.prototype.play = function (...args) {
      track(this);
      return play.apply(this, args);
    };
  }
  function apply() {
    for (const [context, gain] of outputs) {
      try {
        gain.gain.cancelScheduledValues(context.currentTime);
        if (context.state === 'running') {
          gain.gain.setValueAtTime(gain.gain.value, context.currentTime);
          gain.gain.setTargetAtTime(muted ? 0 : 1, context.currentTime, 0.015);
        } else gain.gain.value = muted ? 0 : 1;
      } catch {
        gain.gain.value = muted ? 0 : 1;
      }
    }
    for (const element of document.querySelectorAll('audio, video')) track(element);
    for (const [element, original] of media) setElementMuted(element, muted || original);
    for (let index = 0; index < frames.length; index++) {
      try {
        frames[index].ubichiSetMuted?.(muted);
      } catch {}
    }
  }
  window.ubichiSetMuted = (value) => {
    if (muted === (value === true)) return;
    muted = value === true;
    apply();
  };
  new MutationObserver(() => {
    if (muted) for (const element of document.querySelectorAll('audio, video')) track(element);
  }).observe(document, { childList: true, subtree: true });
  document.addEventListener('play', (event) => track(event.target), true);
  function resume() {
    for (const context of outputs.keys()) {
      if (context.state === 'suspended') context.resume().catch(() => {});
    }
  }
  document.addEventListener('pointerdown', resume, true);
  document.addEventListener('keydown', resume, true);
  window.addEventListener('message', (event) => {
    if (
      event.source === parent &&
      event.origin === location.origin &&
      event.data?.source === 'ubichi-player' &&
      event.data.type === 'mute'
    ) {
      window.ubichiSetMuted(event.data.muted);
    }
  });
  window.addEventListener('storage', (event) => {
    if (event.key === 'ubichi:muted') window.ubichiSetMuted(event.newValue === 'true');
  });
})();
