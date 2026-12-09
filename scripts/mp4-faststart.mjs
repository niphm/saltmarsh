/*
 * Turns the fragmented MP4 that Chrome's MediaRecorder writes into an ordinary one, with its index (moov)
 * at the front. Players can't seek in the recorder's file (it has no index of where each frame is), so the
 * tour's "Jump to a part" list and the scrub bar wouldn't work. Nothing is re-encoded: the same frames are
 * moved into one block and listed in the sample tables.
 *
 * Handles what MediaRecorder writes: tracks described in moov (with mvex/trex defaults), then moof + mdat
 * pairs. Used by record-tour.mjs; also runnable: node scripts/mp4-faststart.mjs in.mp4 out.mp4
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'moof', 'traf', 'mvex', 'dinf', 'edts']);

/** Boxes in buf[start, end): { type, start, size, data (payload), kids (containers only) }. */
function parse(buf, start = 0, end = buf.length) {
  const out = [];
  let p = start;
  while (p + 8 <= end) {
    let size = buf.readUInt32BE(p);
    const type = buf.toString('latin1', p + 4, p + 8);
    let head = 8;
    if (size === 1) {
      size = Number(buf.readBigUInt64BE(p + 8));
      head = 16;
    } else if (size === 0) size = end - p;
    if (size < head || p + size > end) throw new Error(`Bad ${type} box at ${p}`);
    const box = { type, start: p, size, data: buf.subarray(p + head, p + size) };
    if (CONTAINERS.has(type)) box.kids = parse(buf, p + head, p + size);
    out.push(box);
    p += size;
  }
  return out;
}

const find = (boxes, type) => boxes?.find((b) => b.type === type);
const path = (boxes, ...types) => types.reduce((b, t) => find(b?.kids ?? b, t), { kids: boxes });

/** A box from its type and payload (or child boxes). */
function box(type, ...parts) {
  const body = Buffer.concat(parts.flat());
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length + 8);
  head.write(type, 4, 'latin1');
  return Buffer.concat([head, body]);
}
const u32 = (...ns) => {
  const b = Buffer.alloc(4 * ns.length);
  ns.forEach((n, i) => b.writeUInt32BE(n >>> 0, i * 4));
  return b;
};
const full = (version, flags) => u32(((version & 0xff) << 24) | (flags & 0xffffff));
/** A box written back from the tree, with any changed children. */
const write = (b) => (b.kids ? box(b.type, b.kids.map(write)) : box(b.type, b.data));

/** Set a duration in mvhd/tkhd/mdhd (version 0: 32-bit, version 1: 64-bit). */
function setDuration(b, offsets, value) {
  const v = b.data[0];
  const d = Buffer.from(b.data);
  if (v === 1) d.writeBigUInt64BE(BigInt(value), offsets[1]);
  else d.writeUInt32BE(value >>> 0, offsets[0]);
  b.data = d;
}

export function faststart(src) {
  const top = parse(src);
  const moov = find(top, 'moov');
  if (!moov) throw new Error('No moov box');
  if (!top.some((b) => b.type === 'moof')) return src; // already ordinary

  // Defaults per track from mvex/trex.
  const trex = {};
  for (const t of find(moov.kids, 'mvex')?.kids?.filter((b) => b.type === 'trex') ?? []) {
    const d = t.data;
    trex[d.readUInt32BE(4)] = { duration: d.readUInt32BE(12), size: d.readUInt32BE(16), flags: d.readUInt32BE(20) };
  }

  // Every sample of every track, in file order.
  const samples = {};
  for (const moof of top.filter((b) => b.type === 'moof')) {
    for (const traf of moof.kids.filter((b) => b.type === 'traf')) {
      const h = find(traf.kids, 'tfhd').data;
      const hf = h.readUIntBE(1, 3);
      const id = h.readUInt32BE(4);
      let q = 8;
      const def = { ...(trex[id] ?? { duration: 0, size: 0, flags: 0 }) };
      let base = moof.start;
      if (hf & 0x1) {
        base = Number(h.readBigUInt64BE(q));
        q += 8;
      }
      if (hf & 0x2) q += 4;
      if (hf & 0x8) (def.duration = h.readUInt32BE(q)), (q += 4);
      if (hf & 0x10) (def.size = h.readUInt32BE(q)), (q += 4);
      if (hf & 0x20) (def.flags = h.readUInt32BE(q)), (q += 4);
      const list = (samples[id] ??= []);
      for (const trun of traf.kids.filter((b) => b.type === 'trun')) {
        const d = trun.data;
        const v = d[0];
        const f = d.readUIntBE(1, 3);
        const n = d.readUInt32BE(4);
        let r = 8;
        let pos = base;
        if (f & 0x1) (pos = base + d.readInt32BE(r)), (r += 4);
        let first = null;
        if (f & 0x4) (first = d.readUInt32BE(r)), (r += 4);
        for (let i = 0; i < n; i++) {
          const s = { duration: def.duration, size: def.size, flags: i === 0 && first !== null ? first : def.flags, cto: 0 };
          if (f & 0x100) (s.duration = d.readUInt32BE(r)), (r += 4);
          if (f & 0x200) (s.size = d.readUInt32BE(r)), (r += 4);
          if (f & 0x400) (s.flags = d.readUInt32BE(r)), (r += 4);
          if (f & 0x800) (s.cto = v ? d.readInt32BE(r) : d.readUInt32BE(r)), (r += 4);
          s.offset = pos;
          pos += s.size;
          list.push(s);
        }
      }
    }
  }

  // New sample tables per track; the media goes in one mdat after moov, one chunk per track.
  const traks = moov.kids.filter((b) => b.type === 'trak');
  const mvhd = find(moov.kids, 'mvhd');
  const movieScale = mvhd.data.readUInt32BE(mvhd.data[0] === 1 ? 20 : 12);
  let longest = 0;
  const media = [];
  const chunkFix = []; // stco boxes whose offset is filled in once moov's size is known
  for (const trak of traks) {
    const tkhd = find(trak.kids, 'tkhd');
    const id = tkhd.data.readUInt32BE(tkhd.data[0] === 1 ? 20 : 12);
    const list = samples[id] ?? [];
    const mdhd = path(trak.kids, 'mdia', 'mdhd');
    const scale = mdhd.data.readUInt32BE(mdhd.data[0] === 1 ? 20 : 12);
    const total = list.reduce((a, s) => a + s.duration, 0);
    setDuration(mdhd, [16, 24], total);
    const movieDur = Math.round((total / scale) * movieScale);
    setDuration(tkhd, [20, 28], movieDur);
    longest = Math.max(longest, movieDur);

    const stts = [];
    for (const s of list) {
      const last = stts.at(-1);
      if (last && last[1] === s.duration) last[0]++;
      else stts.push([1, s.duration]);
    }
    const ctts = [];
    for (const s of list) {
      const last = ctts.at(-1);
      if (last && last[1] === s.cto) last[0]++;
      else ctts.push([1, s.cto]);
    }
    const sync = list.map((s, i) => (s.flags & 0x10000 ? 0 : i + 1)).filter(Boolean);
    const stbl = path(trak.kids, 'mdia', 'minf', 'stbl');
    const stco = { type: 'stco', data: Buffer.concat([full(0, 0), u32(list.length ? 1 : 0, 0)]) };
    chunkFix.push({ stco, index: media.length });
    stbl.kids = [
      find(stbl.kids, 'stsd'),
      { type: 'stts', data: Buffer.concat([full(0, 0), u32(stts.length), ...stts.map(([c, d]) => u32(c, d))]) },
      ...(ctts.some(([, o]) => o !== 0)
        ? [{ type: 'ctts', data: Buffer.concat([full(ctts.some(([, o]) => o < 0) ? 1 : 0, 0), u32(ctts.length), ...ctts.map(([c, o]) => u32(c, o))]) }]
        : []),
      ...(sync.length && sync.length < list.length ? [{ type: 'stss', data: Buffer.concat([full(0, 0), u32(sync.length, ...sync)]) }] : []),
      { type: 'stsc', data: Buffer.concat([full(0, 0), u32(list.length ? 1 : 0), ...(list.length ? [u32(1, list.length, 1)] : [])]) },
      { type: 'stsz', data: Buffer.concat([full(0, 0), u32(0, list.length, ...list.map((s) => s.size))]) },
      stco,
    ];
    media.push(Buffer.concat(list.map((s) => src.subarray(s.offset, s.offset + s.size))));
  }
  setDuration(mvhd, [16, 24], longest);
  moov.kids = moov.kids.filter((b) => b.type !== 'mvex');

  // Lay out: ftyp, moov, mdat. Offsets don't change moov's size, so write it once to measure, then fill them in.
  const ftyp = find(top, 'ftyp');
  const head = ftyp ? write(ftyp) : Buffer.alloc(0);
  const moovSize = write(moov).length;
  let at = head.length + moovSize + 8;
  for (const { stco, index } of chunkFix) {
    const d = Buffer.from(stco.data);
    if (media[index].length) d.writeUInt32BE(at, 8);
    stco.data = d;
    at += media[index].length;
  }
  const body = Buffer.concat(media);
  if (head.length + moovSize + 8 + body.length > 0xffffffff) throw new Error('Too big for 32-bit offsets');
  return Buffer.concat([head, write(moov), box('mdat', body)]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [inFile, outFile = inFile] = process.argv.slice(2);
  const out = faststart(readFileSync(inFile));
  writeFileSync(outFile, out);
  console.log(`${outFile}: ${(out.length / 1e6).toFixed(2)} MB`);
}
