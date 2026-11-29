import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { Asset } from '../types';

export type AssetSortKey = 'name' | 'owner' | 'department' | 'type' | 'algorithm' | 'status' | 'validFrom' | 'expiresAt' | 'policy';
export type SortDir = 'asc' | 'desc';
export type AssetSortState = { key: AssetSortKey; dir: SortDir };

export function nextSortState(current: AssetSortState, key: AssetSortKey): AssetSortState {
  if (current.key === key) {
    return { key, dir: current.dir === 'asc' ? 'desc' : 'asc' };
  }
  const defaultDesc = key === 'validFrom' || key === 'expiresAt';
  return { key, dir: defaultDesc ? 'desc' : 'asc' };
}

export function sortAssets(list: Asset[], sort: AssetSortState): Asset[] {
  const factor = sort.dir === 'asc' ? 1 : -1;
  const cmpText = (a?: string, b?: string) => (a ?? '').localeCompare(b ?? '', 'vi', { sensitivity: 'base' });

  return [...list].sort((a, b) => {
    switch (sort.key) {
      case 'name':
        return (cmpText(a.name, b.name) || cmpText(a.code, b.code)) * factor;
      case 'owner':
        return (cmpText(a.ownerName, b.ownerName) || cmpText(a.code, b.code)) * factor;
      case 'department':
        return (cmpText(a.departmentName, b.departmentName) || cmpText(a.ownerName, b.ownerName)) * factor;
      case 'type':
        return (cmpText(a.type, b.type) || cmpText(a.name, b.name)) * factor;
      case 'algorithm':
        return (cmpText(a.algorithm, b.algorithm) || cmpText(a.name, b.name)) * factor;
      case 'status':
        return (cmpText(a.status, b.status) || ((a.expiresAtTs ?? 0) - (b.expiresAtTs ?? 0))) * factor;
      case 'validFrom':
        return (((a.validFromTs ?? 0) - (b.validFromTs ?? 0)) || cmpText(a.code, b.code)) * factor;
      case 'expiresAt':
        return (((a.expiresAtTs ?? 0) - (b.expiresAtTs ?? 0)) || cmpText(a.code, b.code)) * factor;
      case 'policy':
        return (cmpText(a.policyCode, b.policyCode) || cmpText(a.code, b.code)) * factor;
      default:
        return 0;
    }
  });
}

export function SortHeader({
  label,
  sortKey,
  activeSort,
  onSort,
}: {
  label: string;
  sortKey: AssetSortKey;
  activeSort: AssetSortState;
  onSort: (key: AssetSortKey) => void;
}) {
  const isActive = activeSort.key === sortKey;
  const Icon = !isActive ? ArrowUpDown : activeSort.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th aria-sort={isActive ? (activeSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        className={`sort-header-btn ${isActive ? 'sort-active' : ''}`}
        onClick={() => onSort(sortKey)}
      >
        <span>{label}</span>
        <Icon size={13} aria-hidden="true" />
      </button>
    </th>
  );
}
