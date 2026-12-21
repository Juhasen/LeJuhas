import type { PixiAssetEntry } from '../../pixi/PixiStage.tsx';
import type { CoinJackpotId, RegularSymbolId } from './math.ts';

import coinCashUrl from './assets/sprites/coin-cash.webp?no-inline';
import coinMajorUrl from './assets/sprites/coin-major.webp?no-inline';
import coinMiniUrl from './assets/sprites/coin-mini.webp?no-inline';
import coinMinorUrl from './assets/sprites/coin-minor.webp?no-inline';
import goldSparkUrl from './assets/sprites/gold-spark.webp?no-inline';
import symAUrl from './assets/sprites/sym-a.webp?no-inline';
import symBagUrl from './assets/sprites/sym-bag.webp?no-inline';
import symCashUrl from './assets/sprites/sym-cash.webp?no-inline';
import symDiamondUrl from './assets/sprites/sym-diamond.webp?no-inline';
import symJUrl from './assets/sprites/sym-j.webp?no-inline';
import symKUrl from './assets/sprites/sym-k.webp?no-inline';
import symKeyUrl from './assets/sprites/sym-key.webp?no-inline';
import symQUrl from './assets/sprites/sym-q.webp?no-inline';
import vaultBgUrl from './assets/sprites/vault-bg.webp?no-inline';
import vaultBonusBgUrl from './assets/sprites/vault-bonus-bg.webp?no-inline';
import vaultLockFrameUrl from './assets/sprites/vault-lock-frame.webp?no-inline';

export const VAULT_SPRITE_ALIASES = {
  bg: 'gold-vault/vault-bg',
  bonusBg: 'gold-vault/vault-bonus-bg',
  lockFrame: 'gold-vault/vault-lock-frame',
  spark: 'gold-vault/gold-spark',
} as const;

export const SYMBOL_SPRITE_ALIASES: Record<RegularSymbolId, string> = {
  j: 'gold-vault/sym-j',
  q: 'gold-vault/sym-q',
  k: 'gold-vault/sym-k',
  a: 'gold-vault/sym-a',
  cash: 'gold-vault/sym-cash',
  key: 'gold-vault/sym-key',
  bag: 'gold-vault/sym-bag',
  diamond: 'gold-vault/sym-diamond',
};

export const COIN_SPRITE_ALIASES: Record<'cash' | CoinJackpotId, string> = {
  cash: 'gold-vault/coin-cash',
  mini: 'gold-vault/coin-mini',
  minor: 'gold-vault/coin-minor',
  major: 'gold-vault/coin-major',
};

export const SYMBOL_SPRITE_URLS: Record<RegularSymbolId, string> = {
  j: symJUrl,
  q: symQUrl,
  k: symKUrl,
  a: symAUrl,
  cash: symCashUrl,
  key: symKeyUrl,
  bag: symBagUrl,
  diamond: symDiamondUrl,
};

export const GOLD_VAULT_ASSETS: readonly PixiAssetEntry[] = [
  { alias: VAULT_SPRITE_ALIASES.bg, src: vaultBgUrl },
  { alias: VAULT_SPRITE_ALIASES.bonusBg, src: vaultBonusBgUrl },
  { alias: VAULT_SPRITE_ALIASES.lockFrame, src: vaultLockFrameUrl },
  { alias: VAULT_SPRITE_ALIASES.spark, src: goldSparkUrl },
  { alias: SYMBOL_SPRITE_ALIASES.j, src: symJUrl },
  { alias: SYMBOL_SPRITE_ALIASES.q, src: symQUrl },
  { alias: SYMBOL_SPRITE_ALIASES.k, src: symKUrl },
  { alias: SYMBOL_SPRITE_ALIASES.a, src: symAUrl },
  { alias: SYMBOL_SPRITE_ALIASES.cash, src: symCashUrl },
  { alias: SYMBOL_SPRITE_ALIASES.key, src: symKeyUrl },
  { alias: SYMBOL_SPRITE_ALIASES.bag, src: symBagUrl },
  { alias: SYMBOL_SPRITE_ALIASES.diamond, src: symDiamondUrl },
  { alias: COIN_SPRITE_ALIASES.cash, src: coinCashUrl },
  { alias: COIN_SPRITE_ALIASES.mini, src: coinMiniUrl },
  { alias: COIN_SPRITE_ALIASES.minor, src: coinMinorUrl },
  { alias: COIN_SPRITE_ALIASES.major, src: coinMajorUrl },
];
