import { createContext, ReactNode, useEffect, useMemo, useState } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppConfig } from '@/constants/app-config'
import { SolanaCluster } from '@wallet-ui/react-native-web3js'

export interface NetworkProviderContextValue {
  getExplorerUrl(path: string): string
  networks: SolanaCluster[]
  selectedNetwork: SolanaCluster
  setSelectedNetwork: (network: SolanaCluster) => void
  isMainnet: boolean
}

export const NetworkProviderContext = createContext<NetworkProviderContextValue>({} as NetworkProviderContextValue)
const KEY = 'snapguard:network'

export function NetworkProvider({ children }: { children: ReactNode }) {
  const [selectedNetwork, setSelected] = useState<SolanaCluster>(AppConfig.networks[0])
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((id) => {
      const n = AppConfig.networks.find((x) => x.id === id)
      if (n) setSelected(n)
    })
  }, [])
  const value: NetworkProviderContextValue = useMemo(
    () => ({
      selectedNetwork,
      isMainnet: selectedNetwork.id === 'solana:mainnet',
      networks: AppConfig.networks,
      setSelectedNetwork: (network: SolanaCluster) => {
        setSelected(network)
        void AsyncStorage.setItem(KEY, network.id)
      },
      getExplorerUrl: (path: string) =>
        'https://explorer.solana.com/' + path + (selectedNetwork.id === 'solana:devnet' ? '?cluster=devnet' : ''),
    }),
    [selectedNetwork],
  )
  return <NetworkProviderContext.Provider value={value}>{children}</NetworkProviderContext.Provider>
}
