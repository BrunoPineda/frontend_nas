/** NAS embebido en ConectaJuntos u otro shell: oculta identidad y cerrar sesión propios. */
export function isMicrofrontendEmbed(): boolean {
  const v = import.meta.env.VITE_MICROFRONTEND;
  return v === 'true' || v === '1';
}
