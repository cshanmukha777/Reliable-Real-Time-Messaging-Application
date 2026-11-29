import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { validCredential } from './policy';

type Encryption = {
  available: () => boolean;
  encrypt: (value: string) => Buffer;
  decrypt: (encrypted: Buffer) => string;
};

export function atomicWrite(path: string, value: string | Buffer) {
  const temporary = path + '.tmp';
  rmSync(temporary, { force: true });
  try {
    writeFileSync(temporary, value, { mode: 0o600, flag: 'wx' });
    renameSync(temporary, path);
  } finally {
    rmSync(temporary, { force: true });
  }
}

export class CredentialVault {
  private volatile: string | null = null;
  private readonly path: string;
  private readonly origins: string[];
  private readonly encryption: Encryption;

  constructor(path: string, origins: string[], encryption: Encryption) {
    this.path = path;
    this.origins = origins;
    this.encryption = encryption;
  }

  read() {
    if (!this.encryption.available()) return this.volatile;
    try {
      const encrypted = readFileSync(this.path);
      if (encrypted.length > 8192) return null;
      const value = this.encryption.decrypt(encrypted);
      return validCredential(value, this.origins) ? value : null;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
  }

  write(value: string) {
    if (!validCredential(value, this.origins))
      throw new Error('Session record rejected');
    if (this.encryption.available()) {
      atomicWrite(this.path, this.encryption.encrypt(value));
      this.volatile = null;
    } else {
      this.clear();
      this.volatile = value;
    }
  }

  clear() {
    this.volatile = null;
    rmSync(this.path, { force: true });
    rmSync(this.path + '.tmp', { force: true });
  }
}
