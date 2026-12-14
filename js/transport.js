let loading;
export function getScienceTransport() {
  loading ||= import('../science/vendor/transport.mjs').then(async ({ default: Transport }) => {
    const transport = new Transport({ wisp: 'wss://truffled.cfd/wisp/' });
    await transport.init();
    return transport;
  }).catch(error => { loading = undefined; throw error; });
  return loading;
}
