import path from 'node:path';

// Windows MongoDB archives are x64. Windows on Arm runs this binary under emulation.
export const mongoBinary = {
  downloadDir: path.resolve('.cache/mongodb'),
  arch: process.env.MONGOMS_ARCH || (process.platform === 'win32' && process.arch === 'arm64' ? 'x64' : process.arch)
};
