# SnapGuard — scan before you ape

**A native Android app for Solana memecoin traders: point your camera at a token QR (or paste any pump.fun / Jupiter / DexScreener / Birdeye link) and get a plain-language rug check from CoinGecko onchain data in seconds. Then arm price and rug alerts that fire as real phone notifications, and buy through Jupiter or sign your verdict, all through Mobile Wallet Adapter.**

Built for the Long Tail hackathon, Solana Mobile track (Seeker). Scaffolded with `npx solana-mobile@latest create` using the `expo-web3js-minimal` template, then rebuilt into a full app.

- **APK:** [SnapGuard-v1.0.0.apk](https://github.com/Mikelson2611/snapguard/releases/download/v1.0.0/SnapGuard-v1.0.0.apk) (release build, arm64-v8a + x86_64) · [Release page](https://github.com/Mikelson2611/snapguard/releases/tag/v1.0.0)
- **Fake Wallet for testing:** [fakewallet-v1-release.apk](https://github.com/Mikelson2611/snapguard/releases/download/v1.0.0/fakewallet-v1-release.apk)
- **Demo video (2:56):** [SnapGuard-demo.mp4](https://github.com/Mikelson2611/snapguard/releases/download/v1.0.0/SnapGuard-demo.mp4). Recorded on a software-emulated Android emulator (no GPU/KVM) with the Fake Wallet; idle loading waits are trimmed.
- **CoinGecko proxy:** https://snapguard-proxy.carlosvaldezfamilia.workers.dev

| Risk check | Trending | Signed receipt (MWA) | Wallet |
|---|---|---|---|
| ![](docs/risk-check.png) | ![](docs/trending.png) | ![](docs/signed-receipt.png) | ![](docs/wallet.png) |

## The problem

Memecoin traders buy tokens they found 30 seconds ago in a Telegram group, an X post or a friend's phone. Most rugs show up in the data: mint authority still on, freeze authority on, one wallet holding half the supply, $5k of liquidity, a pool that is three hours old, sells outnumbering buys. That data exists, but nobody opens five dashboards on their phone before they tap "buy". SnapGuard puts it one scan away and keeps watching after you buy.

## What it does

1. **Scan** a token QR with the camera (expo-camera barcode scanner) or paste anything. The parser pulls the mint out of raw addresses, `solana:` / Solana Pay URIs (`spl-token=`), pump.fun, Jupiter (`outputMint=`), DexScreener, Birdeye, GeckoTerminal and Solscan links. If you scan a **pool** address, the proxy resolves it to its base token.
2. **Risk check (0–100)** in plain language with LOW, MEDIUM or HIGH, and haptic feedback that matches the verdict:
   - mint authority and freeze authority, plus CoinGecko's honeypot flag
   - top-10 holder concentration, holder count and developer holding
   - total liquidity across pools
   - pool age (most rugs happen on day one)
   - buy/sell order flow in the last hour on the main pool, and 24h dumps
   - GeckoTerminal trust score
   - plus price, market cap, 24h volume, an hourly price sparkline, top pools and top holders
3. **Alerts that actually arrive.** Price above, price below and a **rug alert (liquidity drops below X)**. These are checked every 60s while the app is open and in the background by Android WorkManager (expo-background-task, about every 15 minutes as Android allows). A crossing fires a local push notification (expo-notifications, high-priority channel). Tapping it opens that token's live risk check so you can sell or buy.
4. **Trending and search.** Trending Solana pools (1h) and ticker search, so you can scan what's moving.
5. **Wallet (Mobile Wallet Adapter):**
   - **Connect** with any MWA wallet (Seeker, Phantom, Solflare, Fake Wallet).
   - **Buy with Jupiter** (mainnet): pick 0.05 to 0.5 SOL, see the Jupiter quote (output, price impact, route), then sign and send through MWA. HIGH-risk tokens need an extra confirmation.
   - **Sign receipt:** sign the verdict (token, score, price, liquidity, timestamp) with `signMessages` so your trading group can verify the call came from your wallet.
   - **Log on-chain:** write the verdict as an SPL Memo transaction (`signAndSendTransactions`) on devnet or mainnet.
   - **Your bags:** reads your SPL and Token-2022 balances from mainnet and prices them with CoinGecko. Tap any holding to risk-check it.
   - Devnet/Mainnet switch (persisted).
6. **Share verdict** to Telegram, WhatsApp or X with the Android share sheet.

Everything shown is live data. There are no mock screens.

## How Coingecko API is used

All CoinGecko calls go through **our Cloudflare Worker proxy** (`proxy/src/index.js`), which holds the Pro API key as a Worker secret. **No API key is in the APK or this repo.** The app only calls the proxy.

| App feature | Proxy route | CoinGecko endpoints |
|---|---|---|
| Risk check | `/v1/scan/:mint` | `/onchain/networks/solana/tokens/{addr}` (price, FDV, market cap, total reserve, volume), `/tokens/{addr}/info` (mint/freeze authority, honeypot, GT score, holder count and distribution, developer holding), `/tokens/{addr}/pools` (pool age, txns buys/sells, price change, liquidity), `/tokens/{addr}/top_holders`, and `/onchain/networks/solana/pools/{addr}` to resolve scanned pool addresses |
| Alerts, wallet bags | `/v1/prices` | `/onchain/simple/networks/solana/token_price/{addresses}` with 24h change and total reserve (liquidity, for the rug alert) |
| Trending | `/v1/trending` | `/onchain/networks/solana/trending_pools?include=base_token` |
| Search | `/v1/search` | `/onchain/search/pools?network=solana` |
| Price sparkline | `/v1/ohlcv/:pool` | `/onchain/networks/solana/pools/{pool}/ohlcv/hour` |

The risk engine (`assessRisk` in the proxy) turns those fields into scored, plain-language signals. "Data provided by CoinGecko" attribution, linking to coingecko.com/en/api, is shown on every screen that shows CoinGecko data, in the shared verdict text and in alert notifications.

## How Solana Mobile is used

- Scaffolded from the official **Solana Mobile template** (`npx solana-mobile@latest create` → `expo-web3js-minimal`).
- **Mobile Wallet Adapter** through `@wallet-ui/react-native-web3js` (`MobileWalletProvider`, `useMobileWallet`):
  - `connect` / `disconnect` (authorize with app identity, on the selected cluster)
  - `signMessages` for the signed scan receipt
  - `signAndSendTransactions` for Jupiter swaps (a v0 `VersionedTransaction` from Jupiter) and SPL Memo verdict logs
- Native phone features: **camera QR scanning**, **local push notifications**, **background task (WorkManager)**, **haptics**, **clipboard** and the **Android share sheet**. It's a native Expo/React Native app, not a web wrapper.
- Tested with the official **Fake Wallet** (`fakewallet-v1-release.apk` from solana-mobile/mobile-wallet-adapter) on an Android emulator.

## Try it (judges)

1. Install the **Fake Wallet** APK and **SnapGuard** APK from the release.
2. Open SnapGuard → **Trending** → tap any token to see its risk check (or **Scan** a token QR).
3. **Wallet** tab → **Connect wallet** → authorize in Fake Wallet (devnet by default).
4. Open a token → **Prove your call → Sign receipt** → authorize. The signature appears in green.
5. **Set alert** → e.g. "Price ↑" with a target below the current price. It fires a notification right away. Tap the notification to reopen the token.
6. Switch to **Mainnet** in Wallet to get Jupiter quotes and buy with a funded wallet.

## Setup (developers)

```bash
git clone https://github.com/Mikelson2611/snapguard && cd snapguard
npm install
cp .env.example .env          # optional: EXPO_PUBLIC_PROXY_URL / EXPO_PUBLIC_MAINNET_RPC

# Proxy (Cloudflare Worker)
cd proxy
npx wrangler deploy
npx wrangler secret put COINGECKO_API_KEY   # your CoinGecko Pro/Analyst key, stays server-side
cd ..

# Android release APK (JDK 17 + Android SDK 35)
cd android && ./gradlew assembleRelease
# → android/app/build/outputs/apk/release/app-release.apk
# or: npx expo run:android
```

The `android/` folder is committed. It includes a ProGuard keep rule for WorkManager/Room (needed by expo-background-task in minified release builds).

## Tech

Expo SDK 58 / React Native 0.88, expo-router, TanStack Query, @solana/web3.js, @wallet-ui/react-native-web3js (MWA), expo-camera, expo-notifications, expo-background-task, a Cloudflare Worker proxy, CoinGecko Pro onchain API and the Jupiter Swap API.

## Built during the hackathon

Everything in this repo was built from scratch in December 2026 for this track.

Not financial advice. Data provided by [CoinGecko](https://www.coingecko.com/en/api).
