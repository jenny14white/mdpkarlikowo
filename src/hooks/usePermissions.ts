import { useContext } from 'react';
import { PermissionsContext } from '../context/PermissionsContext';
import type { PermissionsContextValue } from '../types/permission';

export function usePermissions(): PermissionsContextValue {
  const context = useContext(PermissionsContext);

  if (!context) {
    throw new Error(
      'Hook usePermissions musi być używany wewnątrz PermissionsProvider.'
    );
  }

  return context;
}
