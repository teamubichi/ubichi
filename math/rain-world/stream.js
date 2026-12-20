async function loadRainFiles() {
  if (location.href === 'about:srcdoc' && parent.ubichiAssets?.readSync) {
    window.readRainAsset = parent.ubichiAssets.readSync
    return
  }
  const response = await fetch('pack.json')
  if (!response.ok) throw Error('Rain World files unavailable')
  const {files, partSize, bytes} = await response.json()
  const base = new URL('.', document.baseURI).href
  let last = -1
  const data = new Uint8Array(partSize)

  function part(index) {
    if (index === last) return data
    const xhr = new XMLHttpRequest()
    xhr.open('GET', base + 'parts/' + String(index).padStart(4, '0') + '.bin', false)
    xhr.overrideMimeType('text/plain; charset=x-user-defined')
    xhr.send()
    const text = xhr.responseText
    if (xhr.status !== 200 || text.length !== Math.min(partSize, bytes - index * partSize))
      throw Error('Incomplete Rain World download')
    for (let i = 0; i < text.length; i++) data[i] = text.charCodeAt(i)
    last = index
    return data
  }

  window.readRainAsset = url => {
    const entry = files[decodeURIComponent(url.slice(base.length))]
    if (!entry) throw Error('Missing Rain World file ' + url)
    const [offset, size] = entry
    const result = new Uint8Array(size)
    for (let pos = 0; pos < size;) {
      const start = (offset + pos) % partSize
      const chunk = part(Math.floor((offset + pos) / partSize))
      const slice = chunk.subarray(start, start + size - pos)
      result.set(slice, pos)
      pos += slice.length
    }
    return result
  }
}
