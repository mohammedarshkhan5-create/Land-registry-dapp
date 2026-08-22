import { useState, useEffect, useCallback, useRef } from 'react';
import { ethers, Contract } from 'ethers';
import { useSDK } from '@metamask/sdk-react';
import contractInfo from '../contractInfo.json';

export interface WalletState {
  account: string | null;
  network: string | null;
  contract: Contract | null;
  error: string | null;
  isConnecting: boolean;
}

export function useWallet() {
  const { sdk, provider: metamaskProvider } = useSDK();

  const [state, setState] = useState<WalletState>({
    account: null,
    network: null,
    contract: null,
    error: null,
    isConnecting: false,
  });

  const connectMetaMask = useCallback(async () => {
    if (state.isConnecting) return;

    if (!sdk) {
      setState((prev) => ({ ...prev, error: 'MetaMask SDK not initialized' }));
      return;
    }

    setState((prev) => ({ ...prev, isConnecting: true, error: null }));

    try {
      // sdk.connect() ensures the SDK is ready
      const initialAccounts = await sdk.connect() as string[];
      let account = initialAccounts?.[0];
      
      const activeProvider = sdk.getProvider() || metamaskProvider;

      if (!activeProvider) {
        throw new Error('Connection failed. Provider not found.');
      }

      try {
        // Force MetaMask to prompt for account selection instead of silently reconnecting
        await (activeProvider as any).request({
          method: 'wallet_requestPermissions',
          params: [{ eth_accounts: {} }],
        });
        
        // Then request the accounts again in case they selected a different one
        const newAccounts = await (activeProvider as any).request({ method: 'eth_requestAccounts' }) as string[];
        if (newAccounts && newAccounts.length > 0) {
          account = newAccounts[0];
        }
      } catch (permissionError: any) {
        // If user rejects the permission request (4001), abort
        if (permissionError.code === 4001) {
          throw new Error('User rejected the request.');
        }
        // If method is not supported (e.g. some mobile wallets), we just continue with the initial account
      }

      if (!account) {
        throw new Error('No accounts found.');
      }

      // Initialize ethers provider
      const ethersProvider = new ethers.BrowserProvider(activeProvider as any);
      const signer = await ethersProvider.getSigner();

      // Get network info
      const networkObj = await ethersProvider.getNetwork();
      const network = networkObj.name === 'unknown' ? `Chain ID: ${networkObj.chainId}` : networkObj.name;

      // Initialize contract
      const contract = new Contract(contractInfo.address, contractInfo.abi, signer);

      setState({
        account,
        network,
        contract,
        error: null,
        isConnecting: false,
      });
    } catch (err: any) {
      console.error("MetaMask SDK Error", err);
      setState((prev) => ({
        ...prev,
        error: err.message || 'Failed to connect to MetaMask.',
        isConnecting: false,
      }));
    }
  }, [state.isConnecting, sdk, metamaskProvider]);


  const disconnect = useCallback(async () => {

    setState({
      account: null,
      network: null,
      contract: null,
      error: null,
      isConnecting: false,
    });
  }, []);

  useEffect(() => {
    if (!metamaskProvider) return;

    const handleAccountsChanged = (accounts: any) => {
      if (!accounts || accounts.length === 0) {
        disconnect(); // User disconnected from MetaMask UI
      } else if (state.account && state.account !== accounts[0]) {
        // Reconnect with new account ONLY if already connected
        connectMetaMask();
      }
    };

    const handleChainChanged = () => {
      window.location.reload();
    };

    metamaskProvider.on('accountsChanged', handleAccountsChanged);
    metamaskProvider.on('chainChanged', handleChainChanged);

    return () => {
      if (metamaskProvider.removeListener) {
        metamaskProvider.removeListener('accountsChanged', handleAccountsChanged);
        metamaskProvider.removeListener('chainChanged', handleChainChanged);
      }
    };
  }, [connectMetaMask, disconnect, state.account, metamaskProvider]);

  return { ...state, connectMetaMask, disconnect };
}
