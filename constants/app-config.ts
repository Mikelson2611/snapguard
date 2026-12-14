import { clusterApiUrl } from '@solana/web3.js'
import { SolanaCluster } from '@wallet-ui/react-native-web3js'

export class AppConfig {
  static name = 'SnapGuard'
  static uri = 'https://github.com/Mikelson2611/snapguard'
  // Our Cloudflare Worker. It holds the CoinGecko API key; the app never sees it.
  static proxyUrl = process.env.EXPO_PUBLIC_PROXY_URL || 'https://snapguard-proxy.carlosvaldezfamilia.workers.dev'
  // Holdings are always priced from mainnet (CoinGecko onchain data is mainnet).
  static mainnetRpc = process.env.EXPO_PUBLIC_MAINNET_RPC || clusterApiUrl('mainnet-beta')
  static networks: SolanaCluster[] = [
    { id: 'solana:devnet', label: 'Devnet', url: clusterApiUrl('devnet') },
    { id: 'solana:mainnet', label: 'Mainnet', url: clusterApiUrl('mainnet-beta') },
  ]
}
