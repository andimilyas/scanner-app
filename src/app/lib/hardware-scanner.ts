/**
 * Pola input alat barcode (keyboard wedge / HID):
 * - Karakter cepat berurutan
 * - Biasanya diakhiri Enter atau Tab
 * - Beberapa scanner TIDAK kirim Enter — perlu auto-submit setelah jeda singkat
 */

/** Jeda tanpa karakter baru → anggap satu barcode selesai (ms). */
export const SCAN_IDLE_SUBMIT_MS = 200;

/** Jeda lebih lama → sesi barcode baru (ms). */
export const SCAN_SESSION_GAP_MS = 800;

/** Rentang keyCode karakter yang umum dari keyboard wedge. */
export function charFromKeyEvent(e: KeyboardEvent): string | null {
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
    return e.key;
  }
  // Beberapa scanner HID mengirim key "Unidentified" / kosong — fallback keyCode
  const code = e.keyCode || e.which;
  if (!code || e.ctrlKey || e.metaKey || e.altKey) return null;
  if (code >= 32 && code <= 126) return String.fromCharCode(code);
  return null;
}

export const SCAN_DEDUP_MS = 2000;

export function isScanTerminator(key: string): boolean {
  return key === "Enter" || key === "Tab";
}

export function isScannerPrintableKey(e: KeyboardEvent): boolean {
  return charFromKeyEvent(e) !== null;
}

export function appendScannerChar(
  buffer: string,
  char: string,
  lastKeyAt: number,
  now: number
): { buffer: string; lastKeyAt: number } {
  // Sesi baru hanya jika jeda panjang (scan berikutnya), bukan reset di tengah barcode
  if (now - lastKeyAt > SCAN_SESSION_GAP_MS && buffer.length > 0) {
    buffer = "";
  }
  return { buffer: buffer + char, lastKeyAt: now };
}

export function flushScannerBuffer(buffer: string): string {
  return buffer.trim();
}
