import assert from 'node:assert/strict';

interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  authUid: string | null;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const dirtyDozenCases: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Read',
    operation: 'get',
    path: '/users/u1/transactions/t1',
    authUid: null,
    emailVerified: false,
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/users/u1/transactions/t1',
    authUid: 'u1',
    emailVerified: false,
    payload: { ownerId: 'u1', type: 'expense', amount: 25000 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-User Create Spoofing',
    operation: 'create',
    path: '/users/u1/transactions/t1',
    authUid: 'u2',
    emailVerified: true,
    payload: { ownerId: 'u1', type: 'expense', amount: 25000 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'OwnerId Field Hijack',
    operation: 'create',
    path: '/users/u1/transactions/t1',
    authUid: 'u1',
    emailVerified: true,
    payload: { ownerId: 'u2', type: 'expense', amount: 25000 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Cross-User List Scraping',
    operation: 'list',
    path: '/users/u1/transactions',
    authUid: 'u2',
    emailVerified: true,
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'User Directory Enumeration',
    operation: 'list',
    path: '/users',
    authUid: 'u1',
    emailVerified: true,
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Shadow Field Injection',
    operation: 'create',
    path: '/users/u1/transactions/t1',
    authUid: 'u1',
    emailVerified: true,
    payload: { ownerId: 'u1', type: 'expense', amount: 25000, isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Negative Amount Poisoning',
    operation: 'create',
    path: '/users/u1/transactions/t1',
    authUid: 'u1',
    emailVerified: true,
    payload: { ownerId: 'u1', type: 'expense', amount: -50000 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Oversized ID Poisoning',
    operation: 'create',
    path: `/users/u1/transactions/${'a'.repeat(200)}`,
    authUid: 'u1',
    emailVerified: true,
    payload: { ownerId: 'u1', type: 'expense', amount: 10000 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: '/users/u1/transactions/t1',
    authUid: 'u1',
    emailVerified: true,
    payload: { ownerId: 'u1', createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Immutable Field Mutation',
    operation: 'update',
    path: '/users/u1',
    authUid: 'u1',
    emailVerified: true,
    payload: { email: 'attacker@example.com' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Audit Log Tampering',
    operation: 'delete',
    path: '/users/u1/emailLogs/log1',
    authUid: 'u1',
    emailVerified: true,
    expectedResult: 'PERMISSION_DENIED',
  },
];

assert.equal(dirtyDozenCases.length, 12);
for (const testCase of dirtyDozenCases) {
  assert.equal(testCase.expectedResult, 'PERMISSION_DENIED');
}
