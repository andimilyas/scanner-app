/**
 * Phone / tablet: primary pointer is coarse (touch).
 * PC / Windows hybrid: if a fine pointer (mouse) exists, treat as desktop so
 * hardware scanner can autofocus — even when the device also has a touchscreen.
 */
export function isTouchPrimaryDevice(): boolean {
  if (typeof window === "undefined") return true;
  // Mouse/trackpad available → workstation (jangan anggap HP)
  if (window.matchMedia("(any-pointer: fine)").matches) return false;
  return window.matchMedia("(pointer: coarse)").matches;
}

/** Field tempat user ketik manual (bukan date picker / button). */
export function isEditableInputTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLTextAreaElement) return true;
  if (!(target instanceof HTMLInputElement)) return false;
  if (target.dataset.scannerInput === "true") return false;
  const type = (target.type || "text").toLowerCase();
  // date/checkbox/dll tidak cocok untuk barcode — jangan anggap "sedang mengetik"
  return (
    type === "text" ||
    type === "search" ||
    type === "tel" ||
    type === "password" ||
    type === "email" ||
    type === "number" ||
    type === "url"
  );
}
