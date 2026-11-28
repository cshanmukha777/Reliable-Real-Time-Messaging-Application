export type AccountScope = Readonly<{ backendOrigin: string; userId: string }>;

export function accountScopeKey(scope: AccountScope): string {
  return JSON.stringify([scope.backendOrigin, scope.userId]);
}

export function accountDatabaseName(digest: string, desktop: boolean) {
  if (!desktop) return `chatapp-account-${digest}.db`;
  // The WebAssembly VFS has a short filename limit. Encode the same 256 bits.
  let bytes = '';
  for (let offset = 0; offset < digest.length; offset += 2)
    bytes += String.fromCharCode(
      Number.parseInt(digest.slice(offset, offset + 2), 16),
    );
  const key = btoa(bytes)
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
  return `account-${key}.db`;
}
