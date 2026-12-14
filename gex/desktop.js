import { t as runtimeInternal } from './w64/assets/internal-r2-e93e5e9c9c.js';
import { mergeWineRegistry, wineRegistryEdits } from './registry.js';
function registryText() {
  const lines = ['Windows Registry Editor Version 5.00', '',
    '[HKEY_LOCAL_MACHINE\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Fonts]'];
  for (const family of ['Sans', 'Serif', 'Mono']) {
    for (const style of ['Regular', 'Bold', 'Italic', 'BoldItalic']) {
      const label = style === 'Regular' ? '' : ' ' + style.replace('BoldItalic', 'Bold Italic');
      lines.push(`"Liberation ${family}${label} (TrueType)"="Liberation${family}-${style}.ttf"`);
    }
  }
  for (const [label, file] of Object.entries({
    Selawik: 'selawk.ttf', 'Selawik Bold': 'selawkb.ttf', 'Selawik Light': 'selawkl.ttf',
    'Selawik Semibold': 'selawksb.ttf', 'Selawik Semilight': 'selawksl.ttf',
    'Noto Sans Symbols 2': 'NotoSansSymbols2-Regular.ttf',
  })) lines.push(`"${label} (TrueType)"="${file}"`);
  lines.push('', '[HKEY_LOCAL_MACHINE\\Software\\Microsoft\\Windows NT\\CurrentVersion\\FontSubstitutes]');
  const families = {
    'Liberation Sans': ['Arial', 'Helvetica', 'Tahoma', 'Microsoft Sans Serif'],
    Selawik: ['Segoe UI', 'Segoe UI Symbol', 'MS Shell Dlg', 'MS Shell Dlg 2'],
    'Selawik Light': ['Segoe UI Light'],
    'Selawik Semilight': ['Segoe UI Semilight'],
    'Selawik Semibold': ['Segoe UI Semibold'],
    'Liberation Serif': ['Times New Roman', 'Times'],
    'Liberation Mono': ['Courier New', 'Consolas', 'Lucida Console'],
  };
  for (const [font, names] of Object.entries(families))
    for (const name of names) lines.push(`"${name}"="${font}"`);
  lines.push('', '[HKEY_LOCAL_MACHINE\\Software\\Microsoft\\Windows NT\\CurrentVersion\\FontLink\\SystemLink]');
  const fallback = [...utf16('NotoSansSymbols2-Regular.ttf,Noto Sans Symbols 2\0\0')]
    .map(byte => byte.toString(16).padStart(2, '0')).join(',');
  for (const name of ['Selawik', 'Segoe UI', 'Segoe UI Symbol', 'Liberation Sans'])
    lines.push(`"${name}"=hex(7):${fallback}`);
  lines.push('', '[HKEY_CURRENT_USER\\Software\\Wine\\Explorer]',
    '"Desktop"=-',
    '', '[HKEY_CURRENT_USER\\Software\\Wine\\X11 Driver]',
    '"Decorated"="Y"', '"Managed"="Y"',
    '', '[HKEY_CURRENT_USER\\Software\\Wine\\DllOverrides]',
    '"winemenubuilder.exe"=""',
    '', '[HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\ThemeManager]',
    '"ThemeActive"="1"', '');
  lines.push('[HKEY_CURRENT_USER\\Control Panel\\Colors]',
    '"Background"="58 110 165"', '"ButtonFace"="212 208 200"',
    '"ButtonHilight"="255 255 255"', '"ButtonShadow"="128 128 128"',
    '"Menu"="212 208 200"', '"MenuText"="0 0 0"',
    '"Window"="255 255 255"', '"WindowText"="0 0 0"',
    '"ActiveTitle"="10 36 106"', '"TitleText"="255 255 255"', '');
  return '\ufeff' + lines.join('\r\n');
}
function utf16(text) {
  const bytes = new Uint8Array(text.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < text.length; i++) view.setUint16(i * 2, text.charCodeAt(i), true);
  return bytes;
}
export function desktopSize(width = 1024, height = 768, quality = 'balanced') {
  const [maxWidth, maxHeight] = quality === 'sharp' ? [1920, 1200] : quality === 'smooth' ? [960, 600] : [1280, 800];
  const scale = Math.min(1, maxWidth / Math.max(1, width), maxHeight / Math.max(1, height));
  return { w: Math.max(320, Math.round(width * scale)), h: Math.max(240, Math.round(height * scale)) };
}
export function desktopLaunch(lesson, compatibility, size = { w: 1024, h: 768 }) {
  const executable = 'Z:\\g\\' + (lesson.path || lesson.handle.name).replaceAll('/', '\\');
  if (/["\r\n\0]/.test(executable)) throw new Error('This file name cannot be launched by Wine.');
  return {
    args: [executable, ...compatibility.args],
    extraFiles: [
      ['ubichi-desktop.reg', new Blob([utf16(registryText())])],
    ],
  };
}
export async function prepareDesktop(system, build, cwd, { importOnly = false, filesystem } = {}) {
  const fs = filesystem || system[runtimeInternal]?.part('filesystem');
  if (!importOnly && fs?.readFile && fs?.writeFile && fs?.rename && fs?.rm) {
    let updates;
    try {
      updates = await Promise.all(Object.entries(wineRegistryEdits(registryText())).map(async ([path, edits]) => {
        const original = await fs.readFile(path, { encoding: 'utf-8' });
        return { path, original, updated: mergeWineRegistry(original, edits) };
      }));
    } catch {
    }
    if (updates) {
      const changed = updates.filter(({ original, updated }) => updated !== original)
        .map(update => ({ ...update, staged: update.path + '.ubichi-new' }));
      try {
        for (const { staged, updated } of changed) await fs.writeFile(staged, updated);
        for (const { staged, path } of changed) await fs.rename(staged, path);
      } finally {
        await Promise.allSettled(changed.map(({ staged }) => fs.rm(staged, { force: true })));
      }
      return 'registry';
    }
  }
  const result = await system.run([
    build.exe, 'C:\\windows\\system32\\reg.exe', 'import', 'Z:\\ubichi-desktop.reg',
  ], { env: build.env, cwd });
  if (result.code !== 0) {
    console.error('Desktop font setup:', result.stderr || result.stdout);
    throw new Error('Desktop font settings could not be applied.');
  }
  return 'import';
}
export async function desktopFonts() {
  const response = await fetch(new URL('fonts/fonts.tar', import.meta.url));
  if (!response.ok) throw new Error('Desktop fonts could not load. Try again.');
  return response.blob();
}
