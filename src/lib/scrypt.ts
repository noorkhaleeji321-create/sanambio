// Browser-compatible RFC 7914 scrypt verifier & generator matching Node.js crypto.scryptSync defaults (N=16384, r=8, p=1, dkLen=64)

function rotl32(v: number, c: number): number {
  return (v << c) | (v >>> (32 - c));
}

function salsa20_8(B: Uint32Array): void {
  const x = new Uint32Array(16);
  for (let i = 0; i < 16; i++) x[i] = B[i];

  for (let i = 8; i > 0; i -= 2) {
    x[4] ^= rotl32((x[0] + x[12]) | 0, 7);
    x[8] ^= rotl32((x[4] + x[0]) | 0, 9);
    x[12] ^= rotl32((x[8] + x[4]) | 0, 13);
    x[0] ^= rotl32((x[12] + x[8]) | 0, 18);

    x[9] ^= rotl32((x[5] + x[1]) | 0, 7);
    x[13] ^= rotl32((x[9] + x[5]) | 0, 9);
    x[1] ^= rotl32((x[13] + x[9]) | 0, 13);
    x[5] ^= rotl32((x[1] + x[13]) | 0, 18);

    x[14] ^= rotl32((x[10] + x[6]) | 0, 7);
    x[2] ^= rotl32((x[14] + x[10]) | 0, 9);
    x[6] ^= rotl32((x[2] + x[14]) | 0, 13);
    x[10] ^= rotl32((x[6] + x[2]) | 0, 18);

    x[3] ^= rotl32((x[15] + x[11]) | 0, 7);
    x[7] ^= rotl32((x[3] + x[15]) | 0, 9);
    x[11] ^= rotl32((x[7] + x[3]) | 0, 13);
    x[15] ^= rotl32((x[11] + x[7]) | 0, 18);

    x[1] ^= rotl32((x[0] + x[3]) | 0, 7);
    x[2] ^= rotl32((x[1] + x[0]) | 0, 9);
    x[3] ^= rotl32((x[2] + x[1]) | 0, 13);
    x[0] ^= rotl32((x[3] + x[2]) | 0, 18);

    x[6] ^= rotl32((x[5] + x[4]) | 0, 7);
    x[7] ^= rotl32((x[6] + x[5]) | 0, 9);
    x[4] ^= rotl32((x[7] + x[6]) | 0, 13);
    x[5] ^= rotl32((x[4] + x[7]) | 0, 18);

    x[11] ^= rotl32((x[10] + x[9]) | 0, 7);
    x[8] ^= rotl32((x[11] + x[10]) | 0, 9);
    x[9] ^= rotl32((x[8] + x[11]) | 0, 13);
    x[10] ^= rotl32((x[9] + x[8]) | 0, 18);

    x[12] ^= rotl32((x[15] + x[14]) | 0, 7);
    x[13] ^= rotl32((x[12] + x[15]) | 0, 9);
    x[14] ^= rotl32((x[13] + x[12]) | 0, 13);
    x[15] ^= rotl32((x[14] + x[13]) | 0, 18);
  }

  for (let i = 0; i < 16; i++) B[i] = (B[i] + x[i]) | 0;
}

function blockMix(B: Uint32Array, Y: Uint32Array, r: number): void {
  const X = new Uint32Array(16);
  const lastBlockOffset = (2 * r - 1) * 16;
  for (let i = 0; i < 16; i++) X[i] = B[lastBlockOffset + i];

  for (let i = 0; i < 2 * r; i++) {
    const bOffset = i * 16;
    for (let j = 0; j < 16; j++) X[j] ^= B[bOffset + j];
    salsa20_8(X);
    const yOffset = (i % 2 === 0 ? i / 2 : r + (i - 1) / 2) * 16;
    for (let j = 0; j < 16; j++) Y[yOffset + j] = X[j];
  }
  B.set(Y);
}

function romix(BBytes: Uint8Array, N: number, r: number): void {
  const wordsPerBlock = 32 * r;
  const B = new Uint32Array(wordsPerBlock);
  const view = new DataView(BBytes.buffer, BBytes.byteOffset, BBytes.byteLength);
  for (let i = 0; i < wordsPerBlock; i++) {
    B[i] = view.getUint32(i * 4, true);
  }

  const V = new Uint32Array(N * wordsPerBlock);
  const Y = new Uint32Array(wordsPerBlock);

  for (let i = 0; i < N; i++) {
    V.set(B, i * wordsPerBlock);
    blockMix(B, Y, r);
  }

  const mask = N - 1;
  const lastWordOffset = (2 * r - 1) * 16;
  for (let i = 0; i < N; i++) {
    const j = B[lastWordOffset] & mask;
    const vOffset = j * wordsPerBlock;
    for (let k = 0; k < wordsPerBlock; k++) {
      B[k] ^= V[vOffset + k];
    }
    blockMix(B, Y, r);
  }

  for (let i = 0; i < wordsPerBlock; i++) {
    view.setUint32(i * 4, B[i], true);
  }
}

async function pbkdf2Sha256(password: Uint8Array, salt: Uint8Array, length: number): Promise<Uint8Array> {
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    password as BufferSource,
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const bits = await globalThis.crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 1, hash: 'SHA-256' },
    key,
    length * 8
  );
  return new Uint8Array(bits);
}

export async function scryptNodeCompatHex(pin: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const pwdBytes = enc.encode(pin);
  const saltBytes = enc.encode(salt);
  const N = 16384;
  const r = 8;
  const dkLen = 64;

  const B = await pbkdf2Sha256(pwdBytes, saltBytes, 128 * r);
  romix(B, N, r);
  const derived = await pbkdf2Sha256(pwdBytes, B, dkLen);

  let hex = '';
  for (let i = 0; i < derived.length; i++) {
    hex += derived[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export async function hashPinClient(pin: string): Promise<string> {
  const rand = new Uint8Array(16);
  globalThis.crypto.getRandomValues(rand);
  let salt = '';
  for (let i = 0; i < rand.length; i++) {
    salt += rand[i].toString(16).padStart(2, '0');
  }
  const hex = await scryptNodeCompatHex(pin.trim(), salt);
  return `scrypt$${salt}$${hex}`;
}

export async function verifyPinClient(inputPin: string, storedValue: string): Promise<boolean> {
  const cleanInput = inputPin.trim();
  const cleanStored = storedValue.trim();
  if (!cleanInput || !cleanStored) return false;

  if (cleanStored.startsWith('scrypt$')) {
    const parts = cleanStored.split('$');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    const actualHex = await scryptNodeCompatHex(cleanInput, salt);
    if (actualHex.length !== expectedHex.length) return false;
    let diff = 0;
    for (let i = 0; i < actualHex.length; i++) {
      diff |= actualHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
    }
    return diff === 0;
  }

  return cleanInput === cleanStored;
}
