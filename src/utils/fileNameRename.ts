/** Parte editable y extensión (con punto), p. ej. `doc.backup` → base `doc`, extension `.backup` */
export function splitNameAndExtension(nombreCompleto: string): { base: string; extension: string } {
  const nombre = nombreCompleto.normalize('NFC');
  const dot = nombre.lastIndexOf('.');
  if (dot <= 0 || dot === nombre.length - 1) {
    return { base: nombre, extension: '' };
  }
  return { base: nombre.slice(0, dot), extension: nombre.slice(dot) };
}
