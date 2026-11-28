const picked = new Map<string, Blob>();

export function rememberPickedFile(
  bytes: Uint8Array<ArrayBuffer>,
  mimeType: string,
) {
  const id = crypto.randomUUID();
  while (picked.size > 1) {
    const oldest = picked.keys().next().value;
    if (oldest === undefined) break;
    picked.delete(oldest);
  }
  picked.set(id, new Blob([bytes], { type: mimeType }));
  setTimeout(() => picked.delete(id), 15_000);
  return id;
}

export function takePickedFile(id: string) {
  const bytes = picked.get(id);
  picked.delete(id);
  if (!bytes) throw new Error('The selected file has expired.');
  return bytes;
}
