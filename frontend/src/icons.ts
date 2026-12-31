// Set ikon aplikasi. Satu file SVG per ikon di assets/icons (viewBox 24, garis
// memakai currentColor), ditanam saat build sehingga tidak butuh internet.
const files = import.meta.glob<string>('./assets/icons/*.svg', { query: '?raw', import: 'default', eager: true });

const icons = new Map(Object.entries(files).map(([path, svg]) =>
  [path.slice(path.lastIndexOf('/') + 1, -'.svg'.length), svg.trim()]));

// icon mengembalikan markup SVG. Ikon hanya hiasan bagi pembaca layar, jadi
// tombol yang isinya ikon saja wajib punya title atau aria-label.
export function icon(name: string, size = 18, className = ''): string {
  const svg = icons.get(name);
  if (!svg) {
    console.error(`[icon] "${name}" tidak ada di assets/icons`);
    return '';
  }
  return svg.replace('<svg ', `<svg class="icon ${className}" width="${size}" height="${size}" aria-hidden="true" `);
}
