import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';
import { openLocalDatabase } from '../sqlite';
import { desktopBuild } from '../desktop';

import {
  accountDatabaseName,
  accountScopeKey,
  type AccountScope,
} from './account-scope';

export function accountStorageDigest(scope: AccountScope) {
  return digestStringAsync(
    CryptoDigestAlgorithm.SHA256,
    accountScopeKey(scope),
  );
}

export async function openAccountStorage(scope: AccountScope) {
  const digest = await accountStorageDigest(scope);
  return openLocalDatabase(accountDatabaseName(digest, desktopBuild), true);
}
