// ---------- Snake skins ----------
//
// Colour only — every skin uses the same body, so a skin can never make the
// snake easier or harder to steer. `at` is the lifetime-coin threshold that
// unlocks it; `band` is the second colour used for the ring pattern, and
// `pattern` picks how the two are mixed down the body.
//
//   plain   solid body, band only on the belly highlight
//   rings   every third bead takes the band colour
//   split   the back half of each bead is banded (candy stripe)
//   fade    a hue sweep between the two colours down the length

export const SKINS = [
  { id: 'lime',    name: 'Garden Lime',  body: 0x63d13a, band: 0x2f8b1e, pattern: 'plain', at: 0 },
  { id: 'coral',   name: 'Coral',        body: 0xfb6f92, band: 0xb4235a, pattern: 'rings', at: 150 },
  { id: 'ocean',   name: 'Ocean',        body: 0x38a9f0, band: 0x14568f, pattern: 'rings', at: 400 },
  { id: 'sunset',  name: 'Sunset',       body: 0xff9f2e, band: 0xd63c14, pattern: 'fade',  at: 800 },
  { id: 'grape',   name: 'Grape Soda',   body: 0xa964f7, band: 0x5a2196, pattern: 'split', at: 1400 },
  { id: 'mint',    name: 'Mint Choc',    body: 0x4fe0c0, band: 0x2b4a45, pattern: 'rings', at: 2200 },
  { id: 'candy',   name: 'Candy Cane',   body: 0xfff3f3, band: 0xef3f3f, pattern: 'split', at: 3200 },
  { id: 'shadow',  name: 'Shadow',       body: 0x4a5468, band: 0x161b26, pattern: 'plain', at: 4600 },
  { id: 'magma',   name: 'Magma',        body: 0xff6a2b, band: 0x7c1d0c, pattern: 'fade',  at: 6500 },
  { id: 'gold',    name: 'Solid Gold',   body: 0xffc531, band: 0xa96b06, pattern: 'rings', at: 9000 },
  { id: 'rainbow', name: 'Rainbow',      body: 0xffffff, band: 0xffffff, pattern: 'rainbow', at: 13000 },
];

export const skinById = (id) => SKINS.find((s) => s.id === id) || SKINS[0];
