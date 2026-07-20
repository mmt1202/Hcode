import type { UserInput } from '@generated/app-server/v2/UserInput';

const IMAGE_FILE = /\.(avif|bmp|gif|jpe?g|png|webp)$/i;

function fileName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).at(-1) ?? path;
}

export function buildTurnInput(
  text: string,
  paths: string[],
  skills: Array<{ name: string; path: string }> = [],
): UserInput[] {
  return [
    { type: 'text', text, text_elements: [] },
    ...paths.map((path): UserInput => IMAGE_FILE.test(path)
      ? { type: 'localImage', path, detail: 'auto' }
      : { type: 'mention', name: fileName(path), path }),
    ...skills.map((skill): UserInput => ({ type: 'skill', name: skill.name, path: skill.path })),
  ];
}
