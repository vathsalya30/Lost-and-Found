import { Timestamp } from 'firebase/firestore';

export enum Role {
  USER = 'USER',
  ADMIN = 'ADMIN',
}

export enum ItemStatus {
  LOST = 'Lost',
  FOUND = 'Found',
}

export enum ClaimStatus {
  PENDING = 'Pending',
  APPROVED = 'Approved',
  REJECTED = 'Rejected',
  COLLECTED = 'Collected',
}

export enum VerificationStatus {
  PENDING = 'Pending',
  VERIFIED = 'Verified',
  REJECTED = 'Rejected',
}

export enum IssueType {
  WRONG_CLAIM = 'Wrong Claim',
  ITEM_DAMAGED = 'Item Damaged',
  REJECTION_APPEAL = 'Rejection Appeal',
  OTHER = 'Other',
}

export enum IssueReportStatus {
  PENDING = 'Pending',
  RESOLVED = 'Resolved',
}

export interface User {
  id: string; // Firebase UID
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
}

export interface Item {
  id: string;
  name: string;
  description: string;
  location: string;
  date: string;
  status: ItemStatus;
  imageUrl?: string;
  reportedBy: string;
  reportedById: string;
}

export interface Claim {
  id: string;
  itemId: string;
  itemName: string;
  claimedBy: string;
  claimedById: string;
  date: string;
  status: ClaimStatus;
  claimedLocation: string;
  claimedColor: string;
  claimedBrand: string;
  claimedDescription: string;
  idCardBarcode: string;
  imageUrl?: string;
}

export interface IssueReport {
  id: string;
  userId: string;
  userName: string;
  itemId: string;
  itemName: string;
  claimId?: string; // Present for 'Item Damaged' reports
  issueType: IssueType;
  userQuery: string;
  status: IssueReportStatus;
  adminResponse?: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  lostItemId: string;
  foundItemId: string;
  chatId?: string; // Optional: Link notification directly to a chat session
  createdAt: string;
  isRead: boolean;
}

export interface AIMatchSubscription {
    id: string;
    userId: string;
    lostItemId: string;
    createdAt: string;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: Timestamp;
}

export interface ChatSession {
  id: string;
  participantIds: string[];
  participantNames: { [key: string]: string };
  itemId: string;
  itemName: string;
  createdAt: Timestamp;
  lastMessage?: {
    text: string;
    senderId: string;
    createdAt: Timestamp;
  };
}