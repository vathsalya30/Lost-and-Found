import { User, Item, Claim, Role, ItemStatus, ClaimStatus, VerificationStatus } from './types';

// Use an extended interface for mock data to include passwords for seeding auth users
interface MockUser extends User {
  password?: string;
}

const MOCK_USER: MockUser = {
  id: 'user-1',
  name: 'John Doe',
  email: 'john@vnrvjiet.in',
  password: 'Password123!',
  role: Role.USER,
  isActive: true,
};

const MOCK_ADMIN: MockUser = {
  id: 'admin-1',
  name: 'Admin User',
  email: 'admin@vnrvjiet.in',
  password: 'Adminpass1!',
  role: Role.ADMIN,
  isActive: true,
};

const MOCK_USER_2: MockUser = { id: 'user-2', name: 'Jane Smith', email: 'jane@vnrvjiet.in', password: 'Password123!', role: Role.USER, isActive: true, };
const MOCK_USER_3: MockUser = { id: 'user-3', name: 'Pranay', email: 'pranay@vnrvjiet.in', password: 'Password123!', role: Role.USER, isActive: true, };
const MOCK_USER_4: MockUser = { id: 'user-4', name: 'Some Student', email: 'some@vnrvjiet.in', password: 'Password123!', role: Role.USER, isActive: true, };
const MOCK_USER_5: MockUser = { id: 'user-5', name: 'Another Student', email: 'another@vnrvjiet.in', password: 'Password123!', role: Role.USER, isActive: true, };


export const MOCK_USERS: MockUser[] = [MOCK_USER, MOCK_ADMIN, MOCK_USER_2, MOCK_USER_3, MOCK_USER_4, MOCK_USER_5];