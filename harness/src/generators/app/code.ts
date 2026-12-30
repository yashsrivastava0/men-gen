/** Import and export lines of generated files. Built here, so the layer check does not take them for our own imports. */
import { quote } from '../shared/text.ts';

export function imports(what: string, source: string): string {
  return `import ${what} from ${source.includes('"') ? quote(source) : `'${source}'`};`;
}

export function exportsFrom(what: string, source: string): string {
  return `export ${what} from '${source}';`;
}
