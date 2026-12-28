// Decodes one binary ISS sensor frame (one MQTT payload). Follows iss_sim/protocol.py:
// little-endian, 186 B header, chunks (4 B + data), 135 B trailer.

const HEADER = 186;
const TRAILER = 135;
const AXES = ['X', 'Y', 'Z'];

const text = (bytes) => {
  const end = bytes.indexOf(0);
  return new TextDecoder().decode(end < 0 ? bytes : bytes.subarray(0, end));
};

export function decodeFrame(bytes) {
  if (bytes.length < HEADER + TRAILER) throw new Error(`Too short for a frame: ${bytes.length} B`);
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (o) => v.getUint16(o, true);
  const u32 = (o) => v.getUint32(o, true);
  const u64 = (o) => u32(o) + u32(o + 4) * 2 ** 32;

  const samples = u16(70);
  // Despite its name, sampling_frequency holds the time the samples span, in microseconds.
  const periodUs = u32(94);
  const frame = {
    mac: Array.from(bytes.subarray(0, 6), (b) => b.toString(16).padStart(2, '0')).join(':').toUpperCase(),
    label: text(bytes.subarray(6, 70)),
    samples,
    timestamp: u64(78), // ms since 1970
    uptime: u64(86), // ms
    duration: periodUs / 1e6, // s
    sampleRate: periodUs ? (samples * 1e6) / periodUs : 0, // Hz
    counter: u32(98),
    lost: u32(106),
    temperature: v.getFloat32(110, true), // °C
    magneticField: v.getFloat32(114, true), // µT
    axes: [],
  };

  // Acceleration is type 0 in real firmware and type 1 in the simulator, where type 0 does
  // not exist. In real firmware type 1 means features, so the first chunk decides.
  const rawType = bytes[HEADER] === 0 ? 0 : 1;
  const end = bytes.length - TRAILER;
  let o = HEADER;
  while (o < end) {
    const type = bytes[o];
    const id = bytes[o + 1];
    const length = u16(o + 2);
    o += 4;
    if (o + length > end) throw new Error('Truncated frame');
    if (type === rawType && id < AXES.length) {
      const scale = u16(118 + id * 2) * 1e-6; // g per count
      const g = new Float32Array(length >> 1);
      for (let i = 0; i < g.length; i++) g[i] = v.getInt16(o + i * 2, true) * scale;
      frame.axes.push({ name: AXES[id], g });
    }
    o += length;
  }
  return frame;
}
