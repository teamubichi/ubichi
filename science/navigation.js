export function keepBrowsingInside(frame, tap) {
  // keep links here
  tap(frame.hooks.init.pre, ({ client }) => {
    const store = client.nativeStore.get('window');
    const open = store.open;
    store.open = { ...open, value(url) {
      return Reflect.apply(open.value, frame.element.contentWindow, [url, '_self']);
    } };
    const attributes = client.attributes;
    const rewrite = attributes.rewriter.bind(attributes);
    attributes.rewriter = (element, name) =>
      ['target', 'formtarget'].includes(name.toLowerCase()) ? () => '_self' : rewrite(element, name);
  });
  tap(frame.hooks.init.post, ({ window: page, client }) => {
    const events = new client.native.EventTarget(page);
    function link(event) {
      const anchor = event.composedPath().find(node => node?.matches?.('a[href], area[href]'));
      if (!anchor) return;
      client.attributes.set(anchor, 'target', '_self');
      if (event.type === 'auxclick' && event.button !== 1) return;
      if (event.button === 1 || event.ctrlKey || event.metaKey || event.shiftKey) {
        event.preventDefault();
        const href = client.attributes.raw.get(anchor, 'href');
        if (href) Reflect.apply(client.nativeStore.get('window').open.value, page, [href, '_self']);
      }
    }
    events.addEventListener('click', link, true);
    events.addEventListener('auxclick', link, true);
    events.addEventListener('submit', event => {
      client.attributes.set(event.target, 'target', '_self');
      if (event.submitter) client.attributes.set(event.submitter, 'formtarget', '_self');
    }, true);
    client.Proxy('HTMLFormElement.prototype.submit', {
      apply(context) { client.attributes.set(context.this, 'target', '_self'); },
    });
  });
}
