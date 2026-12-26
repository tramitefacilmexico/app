/* ZIP sin compresión (los PDF y las fotos ya vienen comprimidos). archivos = [{ nombre, bytes: Uint8Array }]. */
(function (g) {
  const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const bloque = (campos) => { // [valor, bytes] en little-endian
    const out = new Uint8Array(campos.reduce((s, c) => s + c[1], 0)); let p = 0;
    for (const [v, n] of campos) { for (let i = 0; i < n; i++) out[p + i] = (v >>> (8 * i)) & 255; p += n; }
    return out;
  };
  function arma(archivos) {
    const partes = [], central = [], enc = new TextEncoder(); let pos = 0;
    for (const a of archivos) {
      const n = enc.encode(a.nombre), c = crc(a.bytes), t = a.bytes.length;
      // 0x0800 = nombre en UTF-8; 0x21 = fecha 1-ene-1980
      const comun = [[20, 2], [0x0800, 2], [0, 2], [0, 2], [0x21, 2], [c, 4], [t, 4], [t, 4], [n.length, 2], [0, 2]];
      const local = bloque([[0x04034b50, 4]].concat(comun));
      central.push(bloque([[0x02014b50, 4], [20, 2]].concat(comun, [[0, 2], [0, 2], [0, 2], [0, 4], [pos, 4]])), n);
      partes.push(local, n, a.bytes); pos += local.length + n.length + t;
    }
    const tc = central.reduce((s, x) => s + x.length, 0);
    const fin = bloque([[0x06054b50, 4], [0, 2], [0, 2], [archivos.length, 2], [archivos.length, 2], [tc, 4], [pos, 4], [0, 2]]);
    return new Blob(partes.concat(central, [fin]), { type: 'application/zip' });
  }
  g.ZipTFM = { arma };
})(typeof window !== 'undefined' ? window : globalThis);
