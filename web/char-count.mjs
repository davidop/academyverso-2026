// Character count for bounded text fields. Counts UTF-16 code units, like the textarea maxlength and the Worker
// validation, so the number shown is the number the form and the server enforce.
export const WARN_REMAINING = 40;

export function describeCount(length, max, warnAt = WARN_REMAINING) {
  if (!Number.isSafeInteger(max) || max <= 0) throw new Error('Invalid maximum');
  const used = Math.max(0, Math.min(Number.isSafeInteger(length) ? length : 0, max));
  const remaining = max - used;
  if (remaining === 0) {
    return { state: 'limit', remaining, text: `Has llegado al límite de ${max} caracteres.` };
  }
  const text = remaining === 1 ? `Queda 1 carácter de ${max}.` : `Quedan ${remaining} caracteres de ${max}.`;
  return { state: remaining <= warnAt ? 'warn' : 'ok', remaining, text };
}

// How many pasted characters maxlength will silently drop: the browser keeps only what fits after replacing the
// current selection.
export function pastedOverflow(currentLength, selectionLength, pastedLength, max) {
  const room = max - (currentLength - selectionLength);
  return Math.max(0, pastedLength - Math.max(0, room));
}

export function trimmedNotice(dropped) {
  if (!dropped) return '';
  return dropped === 1
    ? ' Se ha recortado 1 carácter del texto pegado.'
    : ` Se han recortado ${dropped} caracteres del texto pegado.`;
}
