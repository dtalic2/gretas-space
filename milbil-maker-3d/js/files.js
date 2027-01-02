// ---------- Files for a slicer ----------
//
// A 3MF holds the milbil as one object made of a part for each colour. Slicers
// don't agree on how to say "this part is pink", so it is said two ways:
//   - a colour group on the part and on each triangle (the 3MF standard; Bambu
//     Studio reads the triangles, OrcaSlicer reads the part)
//   - a filament number for each part in Metadata/model_settings.config (Bambu
//     Studio and OrcaSlicer)
// The file never claims to have been saved by one of those slicers.

const enc = new TextEncoder();
const xml = (s) => String(s).replace(/[&<>"]/g, ch => `&#${ch.charCodeAt(0)};`);
const n = (v) => +v.toFixed(4);

/** Everything as one binary STL: no colours, one filament. */
export function stl({ positions: P, indices: I }, title = 'Milbil'){
  const count = I.length / 3, dv = new DataView(new ArrayBuffer(84 + count * 50));
  enc.encode(title).slice(0, 79).forEach((b, i) => dv.setUint8(i, b));
  dv.setUint32(80, count, true);
  for (let t = 0, at = 84; t < count; t++, at += 50){
    const v = [0, 1, 2].map(k => { const i = I[t * 3 + k] * 3; return [P[i], P[i + 1], P[i + 2]]; });
    const [a, b] = [1, 2].map(k => v[k].map((x, i) => x - v[0][i]));
    const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = Math.hypot(...c) || 1;
    [...c.map(x => x / len), ...v.flat()].forEach((x, i) => dv.setFloat32(at + i * 4, x, true));
  }
  return new Uint8Array(dv.buffer);
}

/** `parts` are { hex, name, positions, indices }, in filament order. */
export async function threeMF(parts, name = 'Milbil'){
  const main = parts.length + 1;
  const objects = parts.map(({ hex, positions: P, indices: I }, i) => {
    const id = i + 1, pid = 100 + i, v = [], t = [];
    for (let k = 0; k < P.length; k += 3) v.push(`<vertex x="${n(P[k])}" y="${n(P[k + 1])}" z="${n(P[k + 2])}"/>`);
    for (let k = 0; k < I.length; k += 3) t.push(`<triangle v1="${I[k]}" v2="${I[k + 1]}" v3="${I[k + 2]}" pid="${pid}" p1="0"/>`);
    return `<object id="${id}" name="${xml(parts[i].name || hex)}" type="model" pid="${pid}" pindex="0"><mesh><vertices>${v.join('')}</vertices><triangles>${t.join('')}</triangles></mesh></object>`;
  });
  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02">
<metadata name="Title">${xml(name)}</metadata><metadata name="Application">Milbil Maker 3D</metadata>
<resources>
${parts.map((p, i) => `<m:colorgroup id="${100 + i}"><m:color color="${p.hex.toUpperCase()}FF"/></m:colorgroup>`).join('\n')}
${objects.join('\n')}
<object id="${main}" name="${xml(name)}" type="model"><components>${parts.map((_, i) => `<component objectid="${i + 1}"/>`).join('')}</components></object>
</resources>
<build><item objectid="${main}"/></build>
</model>`;
  const settings = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <object id="${main}">
    <metadata key="name" value="${xml(name)}"/>
    <metadata key="extruder" value="1"/>
${parts.map((p, i) => `    <part id="${i + 1}" subtype="normal_part">
      <metadata key="name" value="${xml(p.name || p.hex)}"/>
      <metadata key="extruder" value="${i + 1}"/>
    </part>`).join('\n')}
  </object>
</config>`;
  return zip([
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="text/xml"/></Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`],
    ['3D/3dmodel.model', model],
    ['Metadata/model_settings.config', settings],
  ]);
}

// ---------- A plain zip ----------

const CRC = Uint32Array.from({ length: 256 }, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1; return i >>> 0; });
function crc32(u8){ let c = ~0; for (const b of u8) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; }

/** Squeezed with the browser's own deflate if it has one, stored if it hasn't. */
async function pack(data){
  if (typeof CompressionStream === 'function'){
    try {
      const small = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
      if (small.length < data.length) return [8, small];
    } catch { /* store it instead */ }
  }
  return [0, data];
}

async function zip(files){
  const out = [], dir = [];
  let at = 0;
  for (const [name, text] of files){
    const raw = enc.encode(text), file = enc.encode(name), [method, data] = await pack(raw);
    // Everything a local header and a directory entry have in common. Dated 1 Jan 1980.
    const info = new DataView(new ArrayBuffer(26));
    [[0, 20], [2, 0x800], [4, method], [6, 0], [8, 33]].forEach(([o, v]) => info.setUint16(o, v, true));
    [[10, crc32(raw)], [14, data.length], [18, raw.length]].forEach(([o, v]) => info.setUint32(o, v, true));
    info.setUint16(22, file.length, true);
    const same = new Uint8Array(info.buffer);
    out.push(Uint8Array.of(80, 75, 3, 4), same, file, data);
    const tail = new DataView(new ArrayBuffer(14));
    tail.setUint32(10, at, true);
    dir.push(Uint8Array.of(80, 75, 1, 2, 20, 0), same, new Uint8Array(tail.buffer), file);
    at += 30 + file.length + data.length;
  }
  const size = dir.reduce((a, b) => a + b.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, size, true); end.setUint32(16, at, true);
  const all = [...out, ...dir, new Uint8Array(end.buffer)], bytes = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
  let o = 0;
  for (const b of all){ bytes.set(b, o); o += b.length; }
  return bytes;
}
