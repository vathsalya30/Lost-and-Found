import { auth, firestore } from './db';
import {
    collection,
    doc,
    getDoc,
    setDoc,
    addDoc,
    getDocs,
    updateDoc,
    query,
    where,
    orderBy,
    Timestamp,
    limit,
    onSnapshot,
    documentId,
    writeBatch,
    deleteDoc,
} from 'firebase/firestore';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, sendEmailVerification, sendPasswordResetEmail } from 'firebase/auth';
import { type User, type Item, type Claim, Role, ClaimStatus, ItemStatus, Notification, IssueReport, IssueReportStatus, IssueType, ChatSession, ChatMessage, AIMatchSubscription } from '../types';
import { MOCK_USERS } from '../constants';
import { findPotentialMatches } from './geminiService';

const uploadFileToCloudinary = async (file: File): Promise<string> => {
    // Using Cloudinary for image uploads as requested.
    // IMPORTANT: An "unsigned" upload preset named 'smart-lost-found' must be created
    // in your Cloudinary account settings for this to work.
    const CLOUDINARY_CLOUD_NAME = 'di5c9txgq'; // As provided by the user.
    const CLOUDINARY_UPLOAD_PRESET = 'smart-lost-found'; // A placeholder for the required unsigned upload preset.

    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

    try {
        const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
            method: 'POST',
            body: formData,
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(`Cloudinary upload failed: ${errorData.error.message}`);
        }

        const data = await response.json();
        return data.secure_url;
    } catch (error) {
        console.error('Error uploading to Cloudinary:', error instanceof Error ? error.message : String(error));
        // Rethrow the original error if it's already an Error instance for better debugging
        if (error instanceof Error) {
          throw error;
        }
        throw new Error('Image upload failed. Please try again.');
    }
};


const formatItemDoc = (doc: any): Item => {
    const data = doc.data();
    return {
        id: doc.id,
        ...data,
        date: (data.date as Timestamp).toDate().toISOString().split('T')[0],
    } as Item;
};

const formatClaimDoc = (doc: any): Claim => {
    const data = doc.data();
    return {
        id: doc.id,
        ...data,
        date: (data.date as Timestamp).toDate().toISOString().split('T')[0],
    } as Claim;
};

const formatUserDoc = (doc: any): User => {
    const data = doc.data();
    return {
        id: doc.id,
        ...data,
    } as User;
}

const formatIssueReportDoc = (doc: any): IssueReport => {
    const data = doc.data();
    return {
        id: doc.id,
        ...data,
        createdAt: (data.createdAt as Timestamp).toDate().toISOString(),
    } as IssueReport;
};

const formatAIMatchSubscriptionDoc = (doc: any): AIMatchSubscription => {
    const data = doc.data();
    return {
        id: doc.id,
        ...data,
        createdAt: (data.createdAt as Timestamp).toDate().toISOString(),
    } as AIMatchSubscription;
};


const formatNotificationDoc = (doc: any): Notification => {
    const data = doc.data();
    return {
        id: doc.id,
        ...data,
        createdAt: (data.createdAt as Timestamp).toDate().toISOString(),
    } as Notification;
};

const formatChatSessionDoc = (doc: any): ChatSession => {
    return { id: doc.id, ...doc.data() } as ChatSession;
};

const formatChatMessageDoc = (doc: any): ChatMessage => {
    return { id: doc.id, ...doc.data() } as ChatMessage;
};


export const api = {
  
  checkAndSeedDatabase: async () => {
    try {
        const adminEmail = 'admin@vnrvjiet.in';
        const usersRef = collection(firestore, 'users');
        const q = query(usersRef, where("email", "==", adminEmail), limit(1));
        const adminUserSnapshot = await getDocs(q);

        if (adminUserSnapshot.empty) {
          console.log("Admin demo user not found in Firestore, seeding database with initial user data.");

          for (const mockUser of MOCK_USERS) {
            try {
              // FIX: Use v9 modular syntax for createUserWithEmailAndPassword
              const userCredential = await createUserWithEmailAndPassword(auth, mockUser.email, mockUser.password!);
              const uid = userCredential.user!.uid;

              const userDocRef = doc(firestore, 'users', uid);
              await setDoc(userDocRef, {
                name: mockUser.name,
                email: mockUser.email,
                role: mockUser.role,
                isActive: mockUser.isActive,
              });
            } catch (error: any) {
              if (error.code === 'auth/email-already-in-use') {
                 console.warn(`Auth user ${mockUser.email} already exists. Seeding will skip this user.`);
              } else if (error.code === 'auth/network-request-failed') {
                 console.warn(`Network error while creating user ${mockUser.email}. Seeding aborted.`);
                 break; // Stop trying to seed if network is down
              } else {
                const errorMessage = error.message || "An unknown error occurred during user creation.";
                console.error("Error creating mock user:", errorMessage);
              }
            }
          }

          // FIX: Use v9 modular syntax for signOut
          // Only sign out if we actually created users, otherwise we might sign out an existing user session
          if (auth.currentUser) {
             await signOut(auth);
          }
          console.log("Database seeding process completed.");
        }
    } catch (error: any) {
         if (error?.code === 'auth/network-request-failed' || error?.message?.includes('offline')) {
             console.warn("Network error: Skipping database seeding.");
         } else {
             console.warn("Database seeding skipped. This is expected if the app is already configured or if permissions prevent unauthenticated access.", error);
         }
    }
  },

  getRecentlyLostItems: async (): Promise<Item[]> => {
    const itemsQuery = query(
        collection(firestore, 'items'),
        where('status', '==', ItemStatus.LOST),
        orderBy('date', 'desc'),
        limit(5)
    );
    const itemsSnapshot = await getDocs(itemsQuery);
    return itemsSnapshot.docs.map(formatItemDoc);
  },

  getAllItems: async (): Promise<Item[]> => {
    const itemsQuery = query(collection(firestore, 'items'), orderBy('date', 'desc'));
    const itemsSnapshot = await getDocs(itemsQuery);
    return itemsSnapshot.docs.map(formatItemDoc);
  },
  
  getItemById: async (itemId: string): Promise<Item | null> => {
    const itemDocRef = doc(firestore, 'items', itemId);
    const itemDocSnap = await getDoc(itemDocRef);
    if (itemDocSnap.exists()) {
        return formatItemDoc(itemDocSnap);
    }
    return null;
  },

  getUserProfile: async (uid: string): Promise<User | null> => {
    const userDocRef = doc(firestore, 'users', uid);
    const userDocSnap = await getDoc(userDocRef);
    if (userDocSnap.exists()) {
      return { id: userDocSnap.id, ...userDocSnap.data() } as User;
    }
    return null;
  },

  login: async (email: string, password: string, role: Role): Promise<User> => {
    // FIX: Use v9 modular syntax for signInWithEmailAndPassword
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user!;
    let userProfile = await api.getUserProfile(user.uid);

    if (!userProfile) {
        console.warn(`User profile for UID ${user.uid} not found. Creating a new one.`);
        const nameFromEmail = user.email!.split('@')[0];
        const newUser: Omit<User, 'id'> = { name: nameFromEmail, email: user.email!, role: Role.USER, isActive: true, };
        await setDoc(doc(firestore, 'users', user.uid), newUser);
        userProfile = { id: user.uid, ...newUser };
    }
    
    if (!user.emailVerified && user.email !== 'admin@vnrvjiet.in') {
        // FIX: Use v9 modular syntax for sendEmailVerification
        await sendEmailVerification(user);
        throw new Error('EMAIL_NOT_VERIFIED');
    }
    if (userProfile.role !== role) {
        // FIX: Use v9 modular syntax for signOut
        await signOut(auth);
        throw new Error(`Incorrect role selected. Please log in as a ${userProfile.role}.`);
    }
    if (!userProfile.isActive) {
        // FIX: Use v9 modular syntax for signOut
        await signOut(auth);
        throw new Error('This account has been deactivated.');
    }
    return userProfile;
  },

  logout: async (): Promise<void> => {
    // FIX: Use v9 modular syntax for signOut
    await signOut(auth);
  },
  
  signup: async (name: string, email: string, password: string, role: Role): Promise<User> => {
    // FIX: Use v9 modular syntax for createUserWithEmailAndPassword
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const firebaseUser = userCredential.user!;
    // FIX: Use v9 modular syntax for sendEmailVerification
    await sendEmailVerification(firebaseUser);
    const newUser: Omit<User, 'id'> = { name, email, role, isActive: true, };
    await setDoc(doc(firestore, 'users', firebaseUser.uid), newUser);
    return { id: firebaseUser.uid, ...newUser };
  },

  resendVerificationEmail: async (): Promise<void> => {
    const user = auth.currentUser;
    if (user) {
        // FIX: Use v9 modular syntax for sendEmailVerification
        await sendEmailVerification(user);
    } else {
        throw new Error("No user is currently signed in.");
    }
  },

  sendPasswordResetEmail: async (email: string): Promise<void> => {
    // FIX: Use v9 modular syntax for sendPasswordResetEmail
    await sendPasswordResetEmail(auth, email);
  },

  deactivateUser: async (userId: string): Promise<void> => {
    await updateDoc(doc(firestore, 'users', userId), { isActive: false });
  },

  reactivateUser: async (userId: string): Promise<void> => {
    await updateDoc(doc(firestore, 'users', userId), { isActive: true });
  },

  updateUserName: async (userId: string, newName: string): Promise<void> => {
    await updateDoc(doc(firestore, 'users', userId), { name: newName });
  },
  
  updateItem: async (itemId: string, itemData: Partial<Omit<Item, 'id' | 'reportedBy' | 'reportedById' | 'imageUrl'>>): Promise<void> => {
    const itemDocRef = doc(firestore, 'items', itemId);
    const updateData: { [key: string]: any } = { ...itemData };
    if (itemData.date) {
        updateData.date = Timestamp.fromDate(new Date(itemData.date));
    }
    await updateDoc(itemDocRef, updateData);
  },

  reportItem: async (itemData: Omit<Item, 'id' | 'reportedBy' | 'reportedById' | 'imageUrl'>, imageFile: File | null, user: User): Promise<Item> => {
    let imageUrl: string | undefined;
    if (imageFile) {
        imageUrl = await uploadFileToCloudinary(imageFile);
    }
    const newItemData = {
        ...itemData,
        reportedBy: user.name,
        reportedById: user.id,
        date: Timestamp.fromDate(new Date(itemData.date)),
        ...(imageUrl && { imageUrl }),
    };
    const docRef = await addDoc(collection(firestore, 'items'), newItemData);
    const newDoc = await getDoc(docRef);
    return formatItemDoc(newDoc);
  },
  
  deleteItem: async (itemId: string): Promise<void> => {
      await deleteDoc(doc(firestore, 'items', itemId));
  },

  claimItem: async (itemId: string, claimDetails: { location: string; color: string; brand: string; description: string; idCardBarcode: string; }, user: User, imageFile: File | null): Promise<Claim> => {
    const itemDoc = await getDoc(doc(firestore, 'items', itemId));
    if (!itemDoc.exists()) throw new Error("Item not found");
    const item = itemDoc.data();
    let imageUrl: string | undefined = undefined;
    if (imageFile) {
        imageUrl = await uploadFileToCloudinary(imageFile);
    }
    const newClaimData = { itemId: itemId, itemName: item.name, claimedBy: user.name, claimedById: user.id, date: Timestamp.fromDate(new Date()), status: ClaimStatus.PENDING, claimedLocation: claimDetails.location, claimedColor: claimDetails.color, claimedBrand: claimDetails.brand, claimedDescription: claimDetails.description, idCardBarcode: claimDetails.idCardBarcode, ...(imageUrl && { imageUrl }), };
    const docRef = await addDoc(collection(firestore, 'claims'), newClaimData);
    const newDoc = await getDoc(docRef);
    return formatClaimDoc(newDoc);
  },

  createChatSession: async (reporterId: string, claimerId: string, itemName: string, itemId: string): Promise<string> => {
    const participants = [reporterId, claimerId].sort();
    const chatId = `${participants[0]}_${participants[1]}_${itemId}`;
    const chatDocRef = doc(firestore, 'chats', chatId);
    const chatDocSnap = await getDoc(chatDocRef);
    if (!chatDocSnap.exists()) {
        const reporterProfile = await api.getUserProfile(reporterId);
        const claimerProfile = await api.getUserProfile(claimerId);
        
        await setDoc(chatDocRef, {
            id: chatId,
            participantIds: participants,
            participantNames: {
                [reporterId]: reporterProfile?.name || 'User',
                [claimerId]: claimerProfile?.name || 'User'
            },
            itemId: itemId,
            itemName: itemName,
            createdAt: Timestamp.now(),
        });
    }
    return chatId;
  },

  streamItems: (callback: (items: Item[]) => void) => {
    const q = query(collection(firestore, 'items'), orderBy('date', 'desc'));
    return onSnapshot(q, (snapshot) => {
        const items = snapshot.docs.map(formatItemDoc);
        callback(items);
    });
  },

  streamClaims: (callback: (claims: Claim[]) => void) => {
    const q = query(collection(firestore, 'claims'), orderBy('date', 'desc'));
    return onSnapshot(q, (snapshot) => {
        const claims = snapshot.docs.map(formatClaimDoc);
        callback(claims);
    });
  },
  
  streamMyItems: (userId: string, callback: (items: Item[]) => void) => {
      const q = query(collection(firestore, 'items'), where('reportedById', '==', userId), orderBy('date', 'desc'));
      return onSnapshot(q, (snapshot) => {
          callback(snapshot.docs.map(formatItemDoc));
      });
  },

  streamMyClaims: (userId: string, callback: (claims: Claim[]) => void) => {
      const q = query(collection(firestore, 'claims'), where('claimedById', '==', userId), orderBy('date', 'desc'));
      return onSnapshot(q, (snapshot) => {
          callback(snapshot.docs.map(formatClaimDoc));
      });
  },

  streamUsers: (callback: (users: User[]) => void) => {
      const q = query(collection(firestore, 'users'));
      return onSnapshot(q, (snapshot) => {
          callback(snapshot.docs.map(formatUserDoc));
      });
  },

  streamIssueReports: (callback: (reports: IssueReport[]) => void) => {
      const q = query(collection(firestore, 'issue_reports'), orderBy('createdAt', 'desc'));
      return onSnapshot(q, (snapshot) => {
          callback(snapshot.docs.map(formatIssueReportDoc));
      });
  },

  streamNotifications: (userId: string, callback: (notifications: Notification[]) => void) => {
      const q = query(collection(firestore, 'notifications'), where('userId', '==', userId), orderBy('createdAt', 'desc'));
      return onSnapshot(q, (snapshot) => {
          callback(snapshot.docs.map(formatNotificationDoc));
      });
  },

  streamChatMessages: (chatId: string, callback: (messages: ChatMessage[]) => void) => {
      const q = query(collection(firestore, 'chats', chatId, 'messages'), orderBy('createdAt', 'asc'));
      return onSnapshot(q, (snapshot) => {
          callback(snapshot.docs.map(formatChatMessageDoc));
      });
  },

  streamUserChatSessions: (userId: string, callback: (sessions: ChatSession[]) => void) => {
      // NOTE: We removed orderBy('createdAt', 'desc') from the query to avoid needing a composite index.
      // We will sort the results client-side instead.
      const q = query(collection(firestore, 'chats'), where('participantIds', 'array-contains', userId));
      return onSnapshot(q, (snapshot) => {
          const sessions = snapshot.docs.map(formatChatSessionDoc);
          // Sort client-side by createdAt descending
          sessions.sort((a, b) => {
             const timeA = a.createdAt?.toMillis() || 0;
             const timeB = b.createdAt?.toMillis() || 0;
             return timeB - timeA;
          });
          callback(sessions);
      });
  },

  confirmItemCollection: async (claimId: string) => {
      await updateDoc(doc(firestore, 'claims', claimId), { status: ClaimStatus.COLLECTED });
  },

  updateClaimStatus: async (claimId: string, status: ClaimStatus) => {
      await updateDoc(doc(firestore, 'claims', claimId), { status: status });
  },

  submitIssueReport: async (item: Item, user: User, issueType: IssueType, userQuery: string, claimId?: string) => {
      const reportData = {
          userId: user.id,
          userName: user.name,
          itemId: item.id,
          itemName: item.name,
          claimId: claimId || null,
          issueType: issueType,
          userQuery: userQuery,
          status: IssueReportStatus.PENDING,
          createdAt: Timestamp.now(),
      };
      await addDoc(collection(firestore, 'issue_reports'), reportData);
  },

  resolveIssueReportWithChat: async (report: IssueReport, adminUser: User, responseText: string) => {
      const chatId = await api.createChatSession(adminUser.id, report.userId, `Support: ${report.itemName}`, report.itemId);
      
      await api.sendChatMessage(chatId, {
          senderId: adminUser.id,
          senderName: adminUser.name,
          text: `[Regarding Issue: ${report.issueType}] ${responseText}`
      });

      await updateDoc(doc(firestore, 'issue_reports', report.id), {
          status: IssueReportStatus.RESOLVED,
          adminResponse: responseText
      });
  },

  sendChatMessage: async (chatId: string, message: { senderId: string, senderName: string, text: string }) => {
      const msgData = {
          ...message,
          chatId,
          createdAt: Timestamp.now()
      };
      await addDoc(collection(firestore, 'chats', chatId, 'messages'), msgData);
      await updateDoc(doc(firestore, 'chats', chatId), {
          lastMessage: {
              text: message.text,
              senderId: message.senderId,
              createdAt: Timestamp.now()
          }
      });
  },
  
  getClaimForChat: async (itemId: string, userId: string): Promise<Claim | null> => {
      const q = query(collection(firestore, 'claims'), where('itemId', '==', itemId), where('claimedById', '==', userId));
      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
          return formatClaimDoc(snapshot.docs[0]);
      }
      return null;
  },

  deleteAllItems: async () => {
      const itemsSnapshot = await getDocs(collection(firestore, 'items'));
      const batch = writeBatch(firestore);
      itemsSnapshot.docs.forEach(doc => {
          batch.delete(doc.ref);
      });
      const claimsSnapshot = await getDocs(collection(firestore, 'claims'));
      claimsSnapshot.docs.forEach(doc => {
          batch.delete(doc.ref);
      });
      await batch.commit();
  },

  checkForMatchesAndNotify: async (newItem: Item) => {
      let itemsToCompare: Item[] = [];

      if (newItem.status === ItemStatus.FOUND) {
          const lostItemsSnapshot = await getDocs(query(collection(firestore, 'items'), where('status', '==', ItemStatus.LOST)));
          itemsToCompare = lostItemsSnapshot.docs.map(formatItemDoc);
      } else {
          const foundItemsSnapshot = await getDocs(query(collection(firestore, 'items'), where('status', '==', ItemStatus.FOUND)));
          itemsToCompare = foundItemsSnapshot.docs.map(formatItemDoc);
      }

      if (itemsToCompare.length === 0) return;

      if (newItem.status === ItemStatus.FOUND) {
           for (const lostItem of itemsToCompare) {
               try {
                   const matches = await findPotentialMatches(lostItem, [newItem]);
                   if (matches.length > 0) {
                       await api.createNotification({
                           userId: lostItem.reportedById,
                           title: "We found a match!",
                           message: `A newly reported found item "${newItem.name}" matches your lost "${lostItem.name}".`,
                           lostItemId: lostItem.id,
                           foundItemId: newItem.id
                       });
                   }
               } catch (e) {
                   console.error("Error matching for", lostItem.id, e instanceof Error ? e.message : String(e));
               }
           }
      } else {
          try {
              const matches = await findPotentialMatches(newItem, itemsToCompare);
               if (matches.length > 0) {
                   await api.createNotification({
                       userId: newItem.reportedById,
                       title: "Potential matches found!",
                       message: `We found ${matches.length} existing items that might match your lost "${newItem.name}".`,
                       lostItemId: newItem.id,
                       foundItemId: matches[0].id
                   });
               }
          } catch (e) {
              console.error("Error matching for new lost item", newItem.id, e instanceof Error ? e.message : String(e));
          }
      }
  },

  createNotification: async (data: Omit<Notification, 'id' | 'createdAt' | 'isRead'>) => {
      await addDoc(collection(firestore, 'notifications'), {
          ...data,
          isRead: false,
          createdAt: Timestamp.now()
      });
  },

  subscribeToAIMatches: async (lostItemId: string, userId: string) => {
      await addDoc(collection(firestore, 'ai_match_subscriptions'), {
          lostItemId,
          userId,
          createdAt: Timestamp.now()
      });
  },
};