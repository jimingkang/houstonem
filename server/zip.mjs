// A minimal ZIP writer for downloading a report folder: each entry is compressed
// (deflate, or stored when that is smaller) and written to the response as it is ready,
// followed by the central directory. Names are UTF-8 (flag bit 11), so Chinese names keep.
import { deflateRawSync } from 'node:zlib';

const CRC_TABLE = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
export function crc32(buffer) {
  let crc = -1;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ -1) >>> 0;
}

function dosTime(date) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const day = ((Math.max(1980, date.getFullYear()) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, day };
}

/** The largest folder that can be zipped (no ZIP64): 3.5 GB in all. */
export const MAX_ZIP_BYTES = 3.5 * 1024 ** 3;

/**
 * Writes a zip to a writable stream. next() returns the following entry
 * ({ name, content }) or null at the end; directories are entries whose name ends in "/".
 */
export async function writeZip(out, next, date = new Date()) {
  const { time, day } = dosTime(date);
  const central = [];
  let offset = 0;
  // Waits for 'drain' when the client reads slowly; a closed connection ends the download.
  const write = chunk => new Promise((resolve, reject) => {
    if (out.destroyed) return reject(new Error('Download cancelled.'));
    if (out.write(chunk)) return resolve();
    const done = error => { out.off('drain', done); out.off('close', done); error || !out.destroyed ? resolve() : reject(new Error('Download cancelled.')); };
    out.once('drain', done); out.once('close', done);
  });
  for (let entry = await next(); entry; entry = await next()) {
    const name = Buffer.from(entry.name, 'utf8');
    const raw = entry.content ?? Buffer.alloc(0);
    const deflated = raw.length ? deflateRawSync(raw) : raw;
    const store = deflated.length >= raw.length;
    const data = store ? raw : deflated;
    const crc = crc32(raw);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0); header.writeUInt16LE(20, 4); header.writeUInt16LE(0x0800, 6);
    header.writeUInt16LE(store ? 0 : 8, 8); header.writeUInt16LE(time, 10); header.writeUInt16LE(day, 12);
    header.writeUInt32LE(crc, 14); header.writeUInt32LE(data.length, 18); header.writeUInt32LE(raw.length, 22);
    header.writeUInt16LE(name.length, 26); header.writeUInt16LE(0, 28);
    const record = Buffer.alloc(46);
    record.writeUInt32LE(0x02014b50, 0); record.writeUInt16LE(20, 4); record.writeUInt16LE(20, 6); record.writeUInt16LE(0x0800, 8);
    record.writeUInt16LE(store ? 0 : 8, 10); record.writeUInt16LE(time, 12); record.writeUInt16LE(day, 14);
    record.writeUInt32LE(crc, 16); record.writeUInt32LE(data.length, 20); record.writeUInt32LE(raw.length, 24);
    record.writeUInt16LE(name.length, 28); record.writeUInt32LE(entry.name.endsWith('/') ? 0x10 : 0, 38); record.writeUInt32LE(offset, 42);
    central.push(Buffer.concat([record, name]));
    await write(Buffer.concat([header, name]));
    if (data.length) await write(data);
    offset += header.length + name.length + data.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length, 8); end.writeUInt16LE(central.length, 10);
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  await write(Buffer.concat([directory, end]));
}
