/** A file picked in the browser is a `blob:` address of this page. Its bytes go with the call as a `data:` address, which the server keeps. */
export async function localData(uri: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${blob.type.split(';')[0] || 'application/octet-stream'};base64,${btoa(binary)}`;
}
