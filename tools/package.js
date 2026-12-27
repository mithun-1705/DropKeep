// ZIP only the reviewed runtime files. Fixed dates and forward slashes make
// the archive portable across operating systems, without a build dependency.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { crc32, deflateRawSync } from 'node:zlib';

const root = new URL('../extension/', import.meta.url);
const out = new URL('../dist/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', root)));
const paths = [
  'manifest.json', 'worker.js', 'catalog.js', 'offers.js', 'popup.html',
  'popup.css', 'popup.js', 'valley.png', ...Object.values(manifest.icons),
];

function u16(n) {
  const buf = Buffer.alloc(2);
  buf.writeUInt16LE(n);
  return buf;
}
function u32(n) {
  const buf = Buffer.alloc(4);
  buf.writeUInt32LE(n);
  return buf;
}

const records = [];
const index = [];
let offset = 0;
for (const path of paths) {
  if (!/^(?:icons\/)?[a-z0-9]+\.[a-z]+$/.test(path)) throw new Error('Unexpected path');
  const name = Buffer.from(path);
  const data = readFileSync(new URL(path, root));
  const compressed = deflateRawSync(data, { level: 9 });
  const fields = Buffer.concat([
    u16(20), u16(0), u16(8), u16(0), u16(0x5821), u32(crc32(data)),
    u32(compressed.length), u32(data.length), u16(name.length), u16(0),
  ]);
  const record = Buffer.concat([u32(0x04034b50), fields, name, compressed]);
  index.push(Buffer.concat([
    u32(0x02014b50), u16(20), fields, u16(0), u16(0), u16(0), u32(0), u32(offset), name,
  ]));
  records.push(record);
  offset += record.length;
}
const directory = Buffer.concat(index);
const end = Buffer.concat([
  u32(0x06054b50), u16(0), u16(0), u16(paths.length), u16(paths.length),
  u32(directory.length), u32(offset), u16(0),
]);
mkdirSync(out, { recursive: true });
const name = 'Dropkeep-' + manifest.version + '.zip';
writeFileSync(new URL(name, out), Buffer.concat([...records, directory, end]));
console.log('Created dist/' + name);
