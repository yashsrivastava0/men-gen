/**
 * Where a picture the app's server keeps is found. The data holds its ID (`3f9a….jpg`, or `file_…` for one a person
 * added) and screens write `/files/<id>`. A browser finds that on its own; a phone needs the server in front.
 */
const ID = /^(?:[\w-]+\.(?:jpe?g|png|webp|gif)|file_[0-9a-z]+)$/;

export function addressed<S>(source: S, onServer: (path: string) => string): S | string {
  if (typeof source === 'string') {
    if (ID.test(source)) return onServer(`/files/${source}`);
    return source.startsWith('/files/') ? onServer(source) : source;
  }
  const uri = (source as { uri?: unknown } | null | undefined)?.uri;
  return typeof uri === 'string' ? { ...source, uri: addressed(uri, onServer) } : source;
}
