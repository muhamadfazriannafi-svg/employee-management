/**
 * Minimal ZIP writer (store / no compression).
 *
 * An `.xlsx` file is just a ZIP archive of XML parts. Adding a zip/spreadsheet
 * dependency only for the export would bloat the server, so the handful of
 * headers required by the format are written here. Store method is valid ZIP.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index++) {
    let value = index;
    for (let bit = 0; bit < 8; bit++) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index++) {
    crc = CRC_TABLE[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Growable little-endian byte buffer. */
class ByteWriter {
  buffer = new Uint8Array(1024);
  length = 0;

  ensure(extra) {
    if (this.length + extra <= this.buffer.length) {
      return;
    }
    let size = this.buffer.length * 2;
    while (size < this.length + extra) {
      size *= 2;
    }
    const next = new Uint8Array(size);
    next.set(this.buffer.subarray(0, this.length));
    this.buffer = next;
  }

  u16(value) {
    this.ensure(2);
    this.buffer[this.length++] = value & 0xff;
    this.buffer[this.length++] = (value >>> 8) & 0xff;
  }

  u32(value) {
    this.ensure(4);
    this.buffer[this.length++] = value & 0xff;
    this.buffer[this.length++] = (value >>> 8) & 0xff;
    this.buffer[this.length++] = (value >>> 16) & 0xff;
    this.buffer[this.length++] = (value >>> 24) & 0xff;
  }

  bytes(value) {
    this.ensure(value.length);
    this.buffer.set(value, this.length);
    this.length += value.length;
  }

  toUint8Array() {
    return this.buffer.subarray(0, this.length);
  }
}

/** DOS date/time pair; fixed so exports are reproducible within a second. */
function dosTimestamp(date) {
  const time =
    (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, date: day };
}

/**
 * Builds a valid ZIP archive from UTF-8 text entries.
 *
 * @param {Array<{name: string, content: string}>} entries
 * @param {Date} [now]
 * @returns {Uint8Array}
 */
export function createZip(entries, now = new Date()) {
  const encoder = new TextEncoder();
  const { time, date } = dosTimestamp(now);

  const central = [];
  const body = new ByteWriter();

  for (const entry of entries) {
    const name = encoder.encode(entry.name);
    const data = encoder.encode(entry.content);
    const crc = crc32(data);
    const offset = body.toUint8Array().length;

    // Local file header.
    body.u32(0x04034b50);
    body.u16(20); // version needed
    body.u16(0x0800); // UTF-8 file names
    body.u16(0); // store
    body.u16(time);
    body.u16(date);
    body.u32(crc);
    body.u32(data.length);
    body.u32(data.length);
    body.u16(name.length);
    body.u16(0); // extra length
    body.bytes(name);
    body.bytes(data);

    central.push({ name, crc, size: data.length, offset });
  }

  const centralStart = body.toUint8Array().length;

  for (const entry of central) {
    body.u32(0x02014b50);
    body.u16(20); // version made by
    body.u16(20); // version needed
    body.u16(0x0800);
    body.u16(0);
    body.u16(time);
    body.u16(date);
    body.u32(entry.crc);
    body.u32(entry.size);
    body.u32(entry.size);
    body.u16(entry.name.length);
    body.u16(0); // extra
    body.u16(0); // comment
    body.u16(0); // disk number
    body.u16(0); // internal attributes
    body.u32(0); // external attributes
    body.u32(entry.offset);
    body.bytes(entry.name);
  }

  const centralSize = body.toUint8Array().length - centralStart;

  // End of central directory.
  body.u32(0x06054b50);
  body.u16(0);
  body.u16(0);
  body.u16(central.length);
  body.u16(central.length);
  body.u32(centralSize);
  body.u32(centralStart);
  body.u16(0); // comment length

  return body.toUint8Array();
}
