import { useSyncExternalStore } from 'react';
import { domainStore, getServerSnapshot, getState, subscribe } from '../domain';

export function useDomainState() {
  return useSyncExternalStore(subscribe, getState, getServerSnapshot);
}

export { domainStore };
