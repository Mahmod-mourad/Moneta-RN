/** For tests: a real folder of this computer, gone when the tests end. */
interface FileSystem {
  mkdtempSync: (prefix: string) => string;
  mkdirSync: (path: string, options: { recursive: boolean }) => void;
  readdirSync: (path: string) => string[];
  rmSync: (path: string, options?: { recursive: boolean }) => void;
  writeFileSync: (path: string, text: string) => void;
}
const fs = jest.requireActual<FileSystem>('node:fs');
const { tmpdir } = jest.requireActual<{ tmpdir: () => string }>('node:os');

export function makeFolder(): string {
  const folder = fs.mkdtempSync(`${tmpdir()}/moneta-test-`);
  afterAll(() => {
    fs.rmSync(folder, { recursive: true });
  });
  return folder;
}

/** Makes the folder of a file, as the phone does, and gives the path back. */
export function inFolder(path: string): string {
  fs.mkdirSync(path.slice(0, path.lastIndexOf('/')), { recursive: true });
  return path;
}

export const filesIn = (folder: string) => fs.readdirSync(folder);
/** Throws when there is none. */
export const remove = (path: string) => {
  fs.rmSync(path);
};
export const damage = (path: string) => {
  fs.writeFileSync(
    path,
    'This is not a database, and it is long enough to be looked at.'.repeat(20),
  );
};
