import type { User, UserStatus } from './user';

export type MemberType = 'mdp' | 'osp' | 'osp_management';

export type Member = User & {
  accountType: MemberType;
};

export type MemberExtra = {
  address: string;
  notes: string;
};

export type MemberDetailsData = MemberExtra & {
  birthDate: string | null;
  guardianPhone: string | null;
};

export type MemberFilters = {
  search: string;
  type: MemberType | 'all';
  status: UserStatus | 'all';
};

export const emptyExtra: MemberExtra = {
  address: '',
  notes: '',
};

export const memberTypes = [
  { value: 'all', label: 'Wszystkie typy' },
  { value: 'mdp', label: 'Druh MDP' },
  { value: 'osp', label: 'Druh OSP' },
  { value: 'osp_management', label: 'Druh OSP Zarządzający' },
];

export function isMember(u: User): u is Member {
  return (
    !u.protected &&
    u.id !== 'Fb8d9qxINzZM5nyDlzIbeySR6jE3' &&
    ['mdp', 'osp', 'osp_management'].includes(u.accountType)
  );
}
