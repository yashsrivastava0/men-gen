/** Pictures cannot be taken in this version: a kind word instead of an upload. Documents stay possible. */
export const isPicture = (file: { name: string; type?: string }): boolean =>
  Boolean(file.type?.startsWith("image/")) ||
  /\.(png|jpe?g|gif|webp|heic|heif|bmp|svg|tiff?)$/i.test(file.name);

export const PICTURES_LATER = "Pictures come later. For now, please tell me about it in one line.";
