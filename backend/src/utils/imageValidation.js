// Images are accepted only when their first bytes match the claimed type. SVG is refused on purpose:
// an SVG can carry scripts, and these files are served from our own domain.
const MAX_IMAGE_SIZE = 2 * 1024 * 1024; // 2 MB

const SIGNATURES = [
  { mime: 'image/png', test: (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: 'image/jpeg', test: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/gif', test: (b) => b.length > 6 && ['GIF87a', 'GIF89a'].includes(b.subarray(0, 6).toString('latin1')) },
  { mime: 'image/webp', test: (b) => b.length > 12 && b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' },
];

function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer)) return null;
  const hit = SIGNATURES.find((s) => s.test(buffer));
  return hit ? hit.mime : null;
}

module.exports = { MAX_IMAGE_SIZE, detectImageType };
