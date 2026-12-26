import { useLiveQuery } from 'dexie-react-hooks'
import { listChantiers } from './chantiers'

/** Every chantier known from hours, photos or saved folders. */
export function useChantiers(): string[] {
  return useLiveQuery(listChantiers) ?? []
}
