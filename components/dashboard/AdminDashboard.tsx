import React, { useState, useEffect, useCallback, useContext, useMemo } from 'react';
import { Item, Claim, ClaimStatus, User, ItemStatus, Role, IssueReport, IssueReportStatus } from '../../types';
import { api } from '../../services/api';
import Header from '../common/Header';
import { AuthContext, ToastContext, ChatContext } from '../../App';
import { Check, X, UserX, ShieldQuestion, Archive, Eye, Edit, UserCheck, Users, PackageCheck, MessageSquare, Menu, Trash2, Package, ChevronLeft, ChevronRight, MessageCircle, Search } from 'lucide-react';
import Modal from '../common/Modal';
import ItemDetails from '../items/ItemDetails';
import ClaimDetails from '../claims/ClaimDetails';
import EditItemForm from '../items/EditItemForm';
import { formatDistanceToNow } from 'date-fns';
import ChatSidebar from './ChatSidebar';
import ConfirmationModal from '../common/ConfirmationModal';
import EmptyState, { Illustrations } from '../common/EmptyState';
import Skeleton from '../common/Skeleton';
import { TextArea } from '../common/FormElements';

type ActiveTab = 'pending-verifications' | 'all-items' | 'collected-items' | 'users' | 'reports';

const ITEMS_PER_PAGE = 50;

const StatCard: React.FC<{
    title: string;
    value: string | number;
    icon: React.ReactNode;
    onClick?: () => void;
    isActive?: boolean;
}> = ({ title, value, icon, onClick, isActive }) => (
    <div
        onClick={onClick}
        className={`bg-white p-4 rounded-lg shadow-sm border border-gray-200 flex items-center space-x-4 transition-all duration-200 transform ${onClick ? 'cursor-pointer hover:-translate-y-1 hover:shadow-md active:scale-95' : ''} ${isActive ? 'ring-2 ring-primary-500 bg-primary-50' : ''}`}
    >
        <div className={`p-3 rounded-full transition-colors ${isActive ? 'bg-primary-200 text-primary-700' : 'bg-primary-100 text-primary-600'}`}>{icon}</div>
        <div>
            <p className="text-2xl sm:text-3xl font-bold text-gray-800">{value}</p>
            <p className="text-sm text-gray-500">{title}</p>
        </div>
    </div>
);

const TableRowsSkeleton = () => (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden animate-fade-in">
        <div className="p-4 space-y-4">
            {[1, 2, 3, 4, 5].map(i => (
                <div key={i} className="flex items-center gap-4">
                    <Skeleton className="h-10 w-10 rounded-md" />
                    <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-1/3" />
                        <Skeleton className="h-3 w-1/4" />
                    </div>
                    <Skeleton className="h-6 w-20 rounded-full" />
                </div>
            ))}
        </div>
    </div>
);


const AdminDashboard: React.FC = () => {
    const [items, setItems] = useState<Item[]>([]);
    const [claims, setClaims] = useState<Claim[]>([]);
    const [users, setUsers] = useState<User[]>([]);
    const [issueReports, setIssueReports] = useState<IssueReport[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<ActiveTab>('pending-verifications');
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const toast = useContext(ToastContext);
    const auth = useContext(AuthContext);
    const chat = useContext(ChatContext);
    const [selectedItemDetails, setSelectedItemDetails] = useState<Item | null>(null);
    const [selectedClaimDetails, setSelectedClaimDetails] = useState<{claim: Claim, item: Item} | null>(null);
    const [selectedCollectedItemDetails, setSelectedCollectedItemDetails] = useState<{claim: Claim, item: Item} | null>(null);
    const [editingItem, setEditingItem] = useState<Item | null>(null);
    const [itemStatusFilter, setItemStatusFilter] = useState<'all' | ItemStatus>('all');
    const [claimStatusFilter, setClaimStatusFilter] = useState<'all' | 'unclaimed' | ClaimStatus>('all');
    const [responseText, setResponseText] = useState<{ [reportId: string]: string }>({});
    const [isClearItemsConfirmOpen, setClearItemsConfirmOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState<Item | null>(null);
    
    // Search State
    const [searchTerm, setSearchTerm] = useState('');
    
    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);


    useEffect(() => {
        setLoading(true);
        let dataLoaded = false;
        
        const handleFirstLoad = () => {
            if (!dataLoaded) {
                setLoading(false);
                dataLoaded = true;
            }
        };

        const unsubscribes = [
            api.streamItems(items => {
                setItems(items);
                handleFirstLoad();
            }),
            api.streamClaims(setClaims),
            api.streamUsers(setUsers),
            api.streamIssueReports(setIssueReports),
        ];

        const timer = setTimeout(handleFirstLoad, 2000); // Fallback to stop loading

        return () => {
            clearTimeout(timer);
            unsubscribes.forEach(unsub => unsub());
        };
    }, []);

    useEffect(() => {
      const handleResize = () => {
        if (window.innerWidth >= 768) {
          setIsMobileMenuOpen(false);
        }
      };
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Reset page and search when tab changes
    useEffect(() => {
        setCurrentPage(1);
        setSearchTerm('');
    }, [activeTab]);
    
    // Reset page when filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [itemStatusFilter, claimStatusFilter, searchTerm]);

    const handleClaimUpdate = async (claimId: string, status: ClaimStatus.APPROVED | ClaimStatus.REJECTED) => {
        try {
            await api.updateClaimStatus(claimId, status);
            toast?.showToast(`Claim ${status.toLowerCase()}`, 'success');
        } catch (error) {
            toast?.showToast('Failed to update claim', 'error');
        }
    };
    
    const handleUserStatusUpdate = async (user: User) => {
        if (user.id === auth?.user?.id) {
            toast?.showToast("You cannot change your own account status.", 'error');
            return;
        }
        try {
            if (user.isActive) {
                await api.deactivateUser(user.id);
                toast?.showToast('User account deactivated.', 'success');
            } else {
                await api.reactivateUser(user.id);
                toast?.showToast('User account reactivated.', 'success');
            }
        } catch (error) {
            toast?.showToast('Failed to update user status.', 'error');
        }
    };

    const handleStartUserChat = async (targetUser: User) => {
        if (!auth?.user) return;
        try {
            // Use a generic 'direct_support' ID for general admin chats not tied to a specific item
            const chatId = await api.createChatSession(auth.user.id, targetUser.id, 'Direct Support', 'direct_support');
            chat?.openChat(chatId);
        } catch (error) {
            toast?.showToast('Failed to start chat.', 'error');
        }
    };

    const handleSendResponse = async (report: IssueReport) => {
        if (!auth?.user) return;
        const response = responseText[report.id];
        if (!response || response.trim() === '') {
            toast?.showToast('Response cannot be empty.', 'error');
            return;
        }
        try {
            await api.resolveIssueReportWithChat(report, auth.user, response);
            toast?.showToast('Response sent and report resolved.', 'success');
            setResponseText(prev => {
                const newState = { ...prev };
                delete newState[report.id];
                return newState;
            });
        } catch (error) {
            toast?.showToast('Failed to send response.', 'error');
        }
    };

    const handleConfirmClearItems = async () => {
        try {
            await api.deleteAllItems();
            toast?.showToast('All items have been successfully deleted.', 'success');
        } catch (error) {
            toast?.showToast('Failed to delete items.', 'error');
            console.error("Error deleting all items:", error instanceof Error ? error.message : String(error));
        } finally {
            setClearItemsConfirmOpen(false);
        }
    };

    const handleDeleteItem = async () => {
        if (!itemToDelete) return;
        try {
            await api.deleteItem(itemToDelete.id);
            toast?.showToast('Item deleted successfully.', 'success');
        } catch (error) {
            toast?.showToast('Failed to delete item.', 'error');
            console.error("Error deleting item:", error instanceof Error ? error.message : String(error));
        } finally {
            setItemToDelete(null);
        }
    };

    const getManageableClaim = (itemId: string) => {
        const itemClaims = claims.filter(c => c.itemId === itemId);
        if (itemClaims.length === 0) return null;
        
        // Sort by status priority: Collected > Approved > Pending > Rejected
        // We want to return the most active/relevant claim to manage.
        itemClaims.sort((a, b) => {
            const order = { [ClaimStatus.COLLECTED]: 0, [ClaimStatus.APPROVED]: 1, [ClaimStatus.PENDING]: 2, [ClaimStatus.REJECTED]: 3 };
            return (order[a.status] ?? 99) - (order[b.status] ?? 99);
        });
        
        return itemClaims[0];
    };

    const pendingClaims = useMemo(() => claims.filter(c => c.status === ClaimStatus.PENDING), [claims]);
    const pendingIssueReports = useMemo(() => issueReports.filter(r => r.status === IssueReportStatus.PENDING), [issueReports]);
    
    const claimsWithItems = useMemo(() =>
        pendingClaims.map(claim => {
            const item = items.find(i => i.id === claim.itemId);
            return { claim, item };
        }).filter(ci => ci.item)
    , [pendingClaims, items]);

    const collectedClaimsWithItems = useMemo(() => {
        return claims
            .filter(c => c.status === ClaimStatus.COLLECTED)
            .map(claim => ({
                claim,
                item: items.find(i => i.id === claim.itemId)
            }))
            .filter(ci => ci.item);
    }, [claims, items]);
    
    const itemClaimInfoMap = useMemo(() => {
        const map = new Map<string, { status: ClaimStatus; claimedBy: string }>();
        const sortedClaims = [...claims].sort((a, b) => {
            const order = { [ClaimStatus.COLLECTED]: 0, [ClaimStatus.APPROVED]: 1, [ClaimStatus.PENDING]: 2, [ClaimStatus.REJECTED]: 3 };
            return (order[a.status] ?? 99) - (order[b.status] ?? 99);
        });

        for (const claim of sortedClaims) {
            if (claim.status !== ClaimStatus.REJECTED && !map.has(claim.itemId)) {
                map.set(claim.itemId, { status: claim.status, claimedBy: claim.claimedBy });
            }
        }
        return map;
    }, [claims]);
    
    const stats = useMemo(() => {
        const totalItems = items.length;
        const pendingClaimsCount = claims.filter(c => c.status === ClaimStatus.PENDING).length;
        const totalUsers = users.length;
        const collectedItemsCount = claims.filter(c => c.status === ClaimStatus.COLLECTED).length;
        return { totalItems, pendingClaimsCount, totalUsers, collectedItemsCount };
    }, [items, claims, users]);

    // Filter Logic for each Tab
    const filteredItems = useMemo(() => {
        const lowerSearch = searchTerm.toLowerCase();
        return items.filter(item => {
            if (itemStatusFilter !== 'all' && item.status !== itemStatusFilter) {
                return false;
            }

            const claimInfo = itemClaimInfoMap.get(item.id);
            if (claimStatusFilter === 'all') {
                // pass
            } else if (claimStatusFilter === 'unclaimed') {
                if (claimInfo) return false;
            } else if (claimInfo?.status !== claimStatusFilter) {
                return false;
            }

            // Search filter with safe access
            if (searchTerm) {
                const name = (item.name || '').toLowerCase();
                const desc = (item.description || '').toLowerCase();
                const reportedBy = (item.reportedBy || '').toLowerCase();
                
                if (!name.includes(lowerSearch) && 
                    !desc.includes(lowerSearch) &&
                    !reportedBy.includes(lowerSearch)
                ) {
                    return false;
                }
            }

            return true;
        });
    }, [items, itemStatusFilter, claimStatusFilter, itemClaimInfoMap, searchTerm]);
    
    const filteredUsers = useMemo(() => {
        if (!searchTerm) return users;
        const lowerSearch = searchTerm.toLowerCase();
        return users.filter(user => 
            (user.name || '').toLowerCase().includes(lowerSearch) || 
            (user.email || '').toLowerCase().includes(lowerSearch)
        );
    }, [users, searchTerm]);

    const filteredPendingClaims = useMemo(() => {
        if (!searchTerm) return claimsWithItems;
        const lowerSearch = searchTerm.toLowerCase();
        return claimsWithItems.filter(({ claim, item }) => 
            (item?.name || '').toLowerCase().includes(lowerSearch) ||
            (claim.claimedBy || '').toLowerCase().includes(lowerSearch)
        );
    }, [claimsWithItems, searchTerm]);

    const filteredCollectedItems = useMemo(() => {
         if (!searchTerm) return collectedClaimsWithItems;
         const lowerSearch = searchTerm.toLowerCase();
         return collectedClaimsWithItems.filter(({ claim, item }) => 
            (item?.name || '').toLowerCase().includes(lowerSearch) ||
            (claim.claimedBy || '').toLowerCase().includes(lowerSearch)
         );
    }, [collectedClaimsWithItems, searchTerm]);

    const filteredIssueReports = useMemo(() => {
         if (!searchTerm) return pendingIssueReports;
         const lowerSearch = searchTerm.toLowerCase();
         return pendingIssueReports.filter(report => 
             (report.itemName || '').toLowerCase().includes(lowerSearch) ||
             (report.userName || '').toLowerCase().includes(lowerSearch) ||
             (report.userQuery || '').toLowerCase().includes(lowerSearch)
         );
    }, [pendingIssueReports, searchTerm]);
    
    // Pagination Logic for Items
    const totalPages = Math.ceil(filteredItems.length / ITEMS_PER_PAGE);
    const paginatedItems = useMemo(() => {
        const start = (currentPage - 1) * ITEMS_PER_PAGE;
        return filteredItems.slice(start, start + ITEMS_PER_PAGE);
    }, [filteredItems, currentPage]);

    const handlePageChange = (newPage: number) => {
        if (newPage >= 1 && newPage <= totalPages) {
            setCurrentPage(newPage);
        }
    };


    const handleOpenEditModal = () => {
        if (selectedItemDetails) {
            setEditingItem(selectedItemDetails);
            setSelectedItemDetails(null);
        }
    };

    const TABS = [
        { id: 'pending-verifications', label: 'Pending Verifications', icon: ShieldQuestion, count: pendingClaims.length },
        { id: 'all-items', label: 'All Items', icon: Archive },
        { id: 'collected-items', label: 'Collected Items', icon: PackageCheck, count: collectedClaimsWithItems.length },
        { id: 'users', label: 'User Management', icon: Users },
        { id: 'reports', label: 'Issue Reports', icon: MessageSquare, count: pendingIssueReports.length },
    ];

    const currentTabInfo = TABS.find(t => t.id === activeTab);

    const renderContent = () => {
        if (loading) return <TableRowsSkeleton />;

        switch(activeTab) {
            case 'pending-verifications':
                return (
                    <div className="bg-gray-50 p-2 sm:p-4 rounded-lg animate-fade-in">
                        <div className="space-y-4">
                            {filteredPendingClaims.map(({ claim, item }) => (
                            <div key={claim.id} className="bg-white p-4 rounded-lg shadow-sm border flex flex-col justify-between items-start gap-4">
                                    <div className="flex items-center gap-3 w-full">
                                        <img src={item!.imageUrl} alt={item!.name} className="w-16 h-16 object-cover rounded-md flex-shrink-0" />
                                        <div>
                                            <h3 className="font-bold text-lg text-gray-800">{item!.name}</h3>
                                            <p className="text-sm text-gray-500">Claim by: <span className="font-medium">{claim.claimedBy}</span></p>
                                            <p className="text-xs text-gray-400">on {new Date(claim.date).toLocaleDateString()}</p>
                                        </div>
                                    </div>
                                    <div className="flex flex-col sm:flex-row items-stretch gap-2 w-full pt-3 border-t sm:border-t-0 sm:pt-0 sm:w-auto self-end">
                                        <button onClick={() => setSelectedClaimDetails({ claim, item: item! })} className="w-full sm:w-auto bg-gray-200 text-gray-800 px-3 py-2 rounded-lg font-semibold hover:bg-gray-300 flex items-center justify-center gap-2 text-sm transition-colors">
                                            <Eye size={16} />
                                            <span>View Details</span>
                                        </button>
                                        <button onClick={() => handleClaimUpdate(claim.id, ClaimStatus.APPROVED)} className="w-full sm:w-auto bg-green-500 text-white px-3 py-2 rounded-lg font-semibold hover:bg-green-600 flex items-center justify-center gap-2 text-sm transition-colors">
                                            <Check size={16} />
                                            <span>Approve</span>
                                        </button>
                                        <button onClick={() => handleClaimUpdate(claim.id, ClaimStatus.REJECTED)} className="w-full sm:w-auto bg-red-500 text-white px-3 py-2 rounded-lg font-semibold hover:bg-red-600 flex items-center justify-center gap-2 text-sm transition-colors">
                                            <X size={16} />
                                            <span>Reject</span>
                                        </button>
                                    </div>
                                </div>
                            ))}
                            {filteredPendingClaims.length === 0 && (
                                <EmptyState
                                    Illustration={Illustrations.NoClaims}
                                    title={searchTerm ? "No Matches Found" : "All Clear!"}
                                    description={searchTerm ? "No pending verifications match your search." : "No claims are pending verification."}
                                />
                            )}
                        </div>
                    </div>
                );
            case 'all-items':
                 return (
                    <div className="bg-gray-50 p-2 sm:p-4 rounded-lg animate-fade-in">
                        <div className="flex flex-col sm:flex-row gap-4 mb-4 pb-4 border-b">
                            <div className="flex-1">
                                <label htmlFor="item-status-filter" className="block text-sm font-medium text-gray-700">Item Status</label>
                                <select id="item-status-filter" value={itemStatusFilter} onChange={e => setItemStatusFilter(e.target.value as any)} className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm rounded-md">
                                    <option value="all">All</option>
                                    <option value={ItemStatus.LOST}>Lost</option>
                                    <option value={ItemStatus.FOUND}>Found</option>
                                </select>
                            </div>
                            <div className="flex-1">
                                <label htmlFor="claim-status-filter" className="block text-sm font-medium text-gray-700">Claim Status</label>
                                <select id="claim-status-filter" value={claimStatusFilter} onChange={e => setClaimStatusFilter(e.target.value as any)} className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm rounded-md">
                                    <option value="all">All</option>
                                    <option value="unclaimed">Unclaimed</option>
                                    <option value={ClaimStatus.PENDING}>Pending</option>
                                    <option value={ClaimStatus.APPROVED}>Approved</option>
                                    <option value={ClaimStatus.COLLECTED}>Collected</option>
                                </select>
                            </div>
                        </div>
                        {/* Desktop Table */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                               <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Item</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Item Status</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Claim Status</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Reported By</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {paginatedItems.map(item => {
                                        const claimInfo = itemClaimInfoMap.get(item.id);
                                        return (
                                            <tr key={item.id} onClick={() => setSelectedItemDetails(item)} className="cursor-pointer hover:bg-gray-50 transition-colors">
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <div className="flex items-center">
                                                        <div className="flex-shrink-0 h-10 w-10">
                                                            {item.imageUrl ? (
                                                                <img className="h-10 w-10 rounded-md object-cover" src={item.imageUrl} alt={item.name} />
                                                            ) : (
                                                                <div className="h-10 w-10 rounded-md bg-gray-100 flex items-center justify-center">
                                                                    <Package size={20} className="text-gray-400" />
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="ml-4">
                                                            <div className="text-sm font-medium text-gray-900 line-clamp-1">{item.name}</div>
                                                            <div className="text-sm text-gray-500">{item.location}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${item.status === ItemStatus.LOST ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>{item.status}</span>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    {claimInfo ? (
                                                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                                                            claimInfo.status === ClaimStatus.APPROVED ? 'bg-green-100 text-green-800' :
                                                            claimInfo.status === ClaimStatus.PENDING ? 'bg-yellow-100 text-yellow-800' :
                                                            claimInfo.status === ClaimStatus.COLLECTED ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'
                                                        }`}>
                                                            {claimInfo.status}
                                                        </span>
                                                    ) : (
                                                        <span className="text-sm text-gray-500">Unclaimed</span>
                                                    )}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{item.reportedBy}</td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{new Date(item.date).toLocaleDateString()}</td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                                    <button 
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setItemToDelete(item);
                                                        }}
                                                        className="text-red-600 hover:text-red-900 flex items-center gap-1 transition-colors px-2 py-1 rounded hover:bg-red-50"
                                                    >
                                                        <Trash2 size={16} /> Delete
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        {/* Mobile Card View */}
                        <div className="md:hidden space-y-4">
                            {paginatedItems.map(item => {
                                const claimInfo = itemClaimInfoMap.get(item.id);
                                return (
                                    <div key={item.id} onClick={() => setSelectedItemDetails(item)} className="bg-white p-4 rounded-lg shadow-sm border cursor-pointer relative">
                                        <button 
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setItemToDelete(item);
                                            }}
                                            className="absolute top-4 right-4 p-2 text-red-500 hover:bg-red-50 rounded-full"
                                            aria-label="Delete Item"
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                        <div className="flex items-center gap-4 mb-3 pr-10">
                                            <div className="flex-shrink-0 h-16 w-16">
                                                {item.imageUrl ? (
                                                    <img className="h-16 w-16 rounded-lg object-cover" src={item.imageUrl} alt={item.name} />
                                                ) : (
                                                    <div className="h-16 w-16 rounded-lg bg-gray-100 flex items-center justify-center">
                                                        <Package size={32} className="text-gray-400" />
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex-1">
                                                <div className="font-bold text-gray-900">{item.name}</div>
                                                <div className="text-sm text-gray-500">{item.location}</div>
                                                <div className="text-xs text-gray-400 mt-1">{new Date(item.date).toLocaleDateString()}</div>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-x-4 gap-y-3 pt-3 border-t">
                                            <div>
                                                <p className="text-xs font-medium text-gray-500">Item Status</p>
                                                <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${item.status === ItemStatus.LOST ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>{item.status}</span>
                                            </div>
                                            <div>
                                                <p className="text-xs font-medium text-gray-500">Claim Status</p>
                                                {claimInfo ? (
                                                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                                                        claimInfo.status === ClaimStatus.APPROVED ? 'bg-green-100 text-green-800' :
                                                        claimInfo.status === ClaimStatus.PENDING ? 'bg-yellow-100 text-yellow-800' :
                                                        claimInfo.status === ClaimStatus.COLLECTED ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'
                                                    }`}>
                                                        {claimInfo.status}
                                                    </span>
                                                ) : (
                                                    <span className="text-sm text-gray-500">Unclaimed</span>
                                                )}
                                            </div>
                                            <div className="col-span-2">
                                                <p className="text-xs font-medium text-gray-500">Claimed By</p>
                                                <p className="text-sm text-gray-800 truncate">{claimInfo ? claimInfo.claimedBy : 'N/A'}</p>
                                            </div>
                                            <div className="col-span-2">
                                                <p className="text-xs font-medium text-gray-500">Reported By</p>
                                                <p className="text-sm text-gray-800 truncate">{item.reportedBy}</p>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                            {filteredItems.length === 0 && (
                                <EmptyState
                                    Illustration={Illustrations.NoItems}
                                    title="No Items Found"
                                    description={searchTerm ? "No items match your search criteria." : "There are no items that match your current filters."}
                                />
                            )}
                        </div>

                        {/* Pagination Controls */}
                        {filteredItems.length > 0 && (
                            <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6 mt-4 rounded-b-lg">
                                <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                                    <div>
                                        <p className="text-sm text-gray-700">
                                            Showing <span className="font-medium">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</span> to <span className="font-medium">{Math.min(currentPage * ITEMS_PER_PAGE, filteredItems.length)}</span> of <span className="font-medium">{filteredItems.length}</span> results
                                        </p>
                                    </div>
                                    {totalPages > 1 && (
                                        <div>
                                            <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                                                <button
                                                    onClick={() => handlePageChange(currentPage - 1)}
                                                    disabled={currentPage === 1}
                                                    className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                                                >
                                                    <span className="sr-only">Previous</span>
                                                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                                                </button>
                                                {/* Simple pagination: show current page and total pages */}
                                                <div className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">
                                                    Page {currentPage} of {totalPages}
                                                </div>
                                                <button
                                                    onClick={() => handlePageChange(currentPage + 1)}
                                                    disabled={currentPage === totalPages}
                                                    className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                                                >
                                                    <span className="sr-only">Next</span>
                                                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                                                </button>
                                            </nav>
                                        </div>
                                    )}
                                </div>
                                {/* Mobile Pagination */}
                                <div className="flex items-center justify-between w-full sm:hidden">
                                     <button
                                        onClick={() => handlePageChange(currentPage - 1)}
                                        disabled={currentPage === 1}
                                        className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                                    >
                                        Previous
                                    </button>
                                    <span className="text-sm text-gray-700">
                                        Page {currentPage} of {totalPages}
                                    </span>
                                    <button
                                        onClick={() => handlePageChange(currentPage + 1)}
                                        disabled={currentPage === totalPages}
                                        className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                                    >
                                        Next
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                );
            case 'collected-items':
                return (
                    <div className="bg-gray-50 p-2 sm:p-4 rounded-lg animate-fade-in">
                        {/* Desktop Table */}
                        <div className="hidden md:block overflow-x-auto">
                            {filteredCollectedItems.length > 0 ? (
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Item</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Claimed By</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date Claimed</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200">
                                        {filteredCollectedItems.map(({ claim, item }) => (
                                            <tr key={claim.id} onClick={() => setSelectedCollectedItemDetails({ claim, item: item! })} className="cursor-pointer hover:bg-gray-50 transition-colors">
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <div className="flex items-center">
                                                        <div className="flex-shrink-0 h-10 w-10">
                                                            {item!.imageUrl ? (
                                                                <img className="h-10 w-10 rounded-md object-cover" src={item!.imageUrl} alt={item!.name} />
                                                            ) : (
                                                                <div className="h-10 w-10 rounded-md bg-gray-100 flex items-center justify-center">
                                                                    <Package size={20} className="text-gray-400" />
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="ml-4">
                                                            <div className="text-sm font-medium text-gray-900">{item!.name}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{claim.claimedBy}</td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{new Date(claim.date).toLocaleDateString()}</td>
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
                                                        {claim.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            ) : (
                                <EmptyState
                                    Illustration={Illustrations.NoItems}
                                    title={searchTerm ? "No Matches Found" : "Nothing Here Yet"}
                                    description={searchTerm ? "No collected items match your search." : "No items have been marked as collected by users."}
                                />
                            )}
                        </div>
                        {/* Mobile Card View */}
                        <div className="md:hidden space-y-4">
                            {filteredCollectedItems.length > 0 ? (
                                filteredCollectedItems.map(({ claim, item }) => (
                                    <div key={claim.id} onClick={() => setSelectedCollectedItemDetails({ claim, item: item! })} className="bg-white p-4 rounded-lg shadow-sm border cursor-pointer">
                                        <div className="flex items-center gap-4 mb-3">
                                            <div className="flex-shrink-0 h-16 w-16">
                                                {item!.imageUrl ? (
                                                    <img className="h-16 w-16 rounded-lg object-cover" src={item!.imageUrl} alt={item!.name} />
                                                ) : (
                                                    <div className="h-16 w-16 rounded-lg bg-gray-100 flex items-center justify-center">
                                                        <Package size={32} className="text-gray-400" />
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex-1">
                                                <div className="font-bold text-gray-900">{item!.name}</div>
                                                <span className="mt-1 px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
                                                    {claim.status}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-x-4 gap-y-3 pt-3 border-t">
                                            <div className="col-span-2">
                                                <p className="text-xs font-medium text-gray-500">Claimed By</p>
                                                <p className="text-sm text-gray-800 truncate">{claim.claimedBy}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs font-medium text-gray-500">Date Claimed</p>
                                                <p className="text-sm text-gray-800">{new Date(claim.date).toLocaleDateString()}</p>
                                            </div>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <EmptyState
                                    Illustration={Illustrations.NoItems}
                                    title={searchTerm ? "No Matches Found" : "Nothing Here Yet"}
                                    description={searchTerm ? "No collected items match your search." : "No items have been marked as collected by users."}
                                />
                            )}
                        </div>
                    </div>
                );
            case 'users':
                return (
                    <div className="bg-gray-50 p-2 sm:p-4 rounded-lg animate-fade-in">
                        {/* Desktop Table */}
                        <div className="hidden md:block overflow-x-auto">
                            {filteredUsers.length > 0 ? (
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Role</th>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Communication</th>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200">
                                        {filteredUsers.map(user => (
                                            <tr key={user.id}>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{user.name}</td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{user.email}</td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{user.role}</td>
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${user.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                                        {user.isActive ? 'Active' : 'Inactive'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                                    {user.id !== auth?.user?.id && (
                                                        <button 
                                                            onClick={() => handleStartUserChat(user)}
                                                            className="flex items-center gap-1 font-semibold text-primary-600 hover:text-primary-800 bg-primary-50 hover:bg-primary-100 px-3 py-1.5 rounded-lg transition-colors"
                                                        >
                                                            <MessageCircle size={16} /> Chat
                                                        </button>
                                                    )}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                                    <button 
                                                        onClick={() => handleUserStatusUpdate(user)}
                                                        disabled={user.id === auth?.user?.id}
                                                        className={`flex items-center gap-1 font-semibold rounded px-2 py-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${user.isActive ? 'text-red-600 hover:bg-red-50' : 'text-green-600 hover:bg-green-50'}`}
                                                        title={user.id === auth?.user?.id ? "Cannot change your own status" : ""}
                                                    >
                                                        {user.isActive ? <><UserX size={16} /> Deactivate</> : <><UserCheck size={16} /> Reactivate</>}
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            ) : (
                                <EmptyState
                                    Illustration={Illustrations.NoItems}
                                    title="No Users Found"
                                    description={searchTerm ? "No users match your search." : "No users found."}
                                />
                            )}
                        </div>
                        {/* Mobile Card View */}
                        <div className="md:hidden space-y-4">
                            {filteredUsers.length > 0 ? filteredUsers.map(user => (
                                <div key={user.id} className="bg-white p-4 rounded-lg shadow-sm border">
                                    <div className="flex justify-between items-start mb-2">
                                        <div>
                                            <p className="font-medium text-gray-900">{user.name}</p>
                                            <p className="text-sm text-gray-500 break-all">{user.email}</p>
                                            <p className="text-sm text-gray-500">{user.role}</p>
                                        </div>
                                        <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${user.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                            {user.isActive ? 'Active' : 'Inactive'}
                                        </span>
                                    </div>
                                    <div className="mt-3 pt-3 border-t flex gap-2">
                                        {user.id !== auth?.user?.id && (
                                            <button 
                                                onClick={() => handleStartUserChat(user)}
                                                className="flex-1 flex items-center justify-center gap-1 font-semibold rounded px-2 py-2 transition-colors text-primary-600 bg-primary-50 hover:bg-primary-100"
                                            >
                                                <MessageCircle size={16} /> Chat
                                            </button>
                                        )}
                                        <button 
                                            onClick={() => handleUserStatusUpdate(user)}
                                            disabled={user.id === auth?.user?.id}
                                            className={`flex-1 flex items-center justify-center gap-1 font-semibold rounded px-2 py-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${user.isActive ? 'text-red-600 bg-red-50 hover:bg-red-100' : 'text-green-600 bg-green-50 hover:bg-green-100'}`}
                                            title={user.id === auth?.user?.id ? "Cannot change your own status" : ""}
                                        >
                                            {user.isActive ? <><UserX size={16} /> Deactivate</> : <><UserCheck size={16} /> Reactivate</>}
                                        </button>
                                    </div>
                                </div>
                            )) : (
                                <EmptyState
                                    Illustration={Illustrations.NoItems}
                                    title="No Users Found"
                                    description={searchTerm ? "No users match your search." : "No users found."}
                                />
                            )}
                        </div>
                    </div>
                );
            case 'reports':
                return (
                    <div className="bg-gray-50 p-2 sm:p-4 rounded-lg animate-fade-in">
                        <div className="space-y-4">
                            {filteredIssueReports.length > 0 ? filteredIssueReports.map(report => {
                                const relatedClaim = claims.find(c => c.id === report.claimId) || claims.find(c => c.itemId === report.itemId && c.claimedById === report.userId);
                                return (
                                <div key={report.id} className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 transition-all hover:shadow-md">
                                    <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-4">
                                        <div>
                                            <div className="flex items-center gap-3 mb-1">
                                                <h3 className="font-bold text-lg text-gray-800">{report.itemName}</h3>
                                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                                    report.issueType === 'Wrong Claim' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'
                                                }`}>
                                                    {report.issueType}
                                                </span>
                                            </div>
                                            <p className="text-sm text-gray-500">
                                                Reported by <span className="font-semibold text-gray-900">{report.userName}</span>
                                                <span className="text-gray-400"> • {formatDistanceToNow(new Date(report.createdAt), { addSuffix: true })}</span>
                                            </p>
                                        </div>
                                        <button
                                            onClick={() => setSelectedItemDetails(items.find(i => i.id === report.itemId) || null)}
                                            className="text-sm font-medium text-primary-600 hover:text-primary-800 bg-primary-50 px-3 py-1.5 rounded-lg transition-colors"
                                        >
                                            View Item
                                        </button>
                                    </div>

                                    <div className="bg-gray-50 p-4 rounded-lg border border-gray-100 mb-6">
                                        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">User's Query</p>
                                        <p className="text-gray-800 text-sm leading-relaxed whitespace-pre-wrap">"{report.userQuery}"</p>
                                    </div>

                                    <div className="flex flex-col lg:flex-row gap-6">
                                        <div className="flex-1">
                                             <TextArea
                                                id={`response-${report.id}`}
                                                label="Your Response"
                                                rows={3}
                                                value={responseText[report.id] || ''}
                                                onChange={e => setResponseText(prev => ({ ...prev, [report.id]: e.target.value }))}
                                                placeholder="Type your response to the user here..."
                                            />
                                            <div className="mt-3 flex justify-end">
                                                <button
                                                    onClick={() => handleSendResponse(report)}
                                                    className="bg-primary-600 text-white px-5 py-2.5 rounded-xl font-bold hover:bg-primary-700 flex items-center gap-2 shadow-sm transition-transform active:scale-95"
                                                >
                                                    <MessageSquare size={18} /> Start Chat & Resolve
                                                </button>
                                            </div>
                                        </div>

                                        {relatedClaim && (
                                            <div className="w-full lg:w-72 bg-white rounded-lg border border-gray-200 p-4 flex flex-col justify-center">
                                                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Manage Related Claim</p>
                                                
                                                <div className="flex items-center justify-between mb-4 bg-gray-50 p-2 rounded-md">
                                                    <span className="text-xs text-gray-600">Current Status:</span>
                                                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                                                        relatedClaim.status === ClaimStatus.APPROVED ? 'bg-green-100 text-green-700' :
                                                        relatedClaim.status === ClaimStatus.REJECTED ? 'bg-red-100 text-red-700' :
                                                        'bg-yellow-100 text-yellow-700'
                                                    }`}>
                                                        {relatedClaim.status}
                                                    </span>
                                                </div>

                                                <div className="grid grid-cols-2 gap-2">
                                                     <button 
                                                        onClick={() => handleClaimUpdate(relatedClaim.id, ClaimStatus.APPROVED)} 
                                                        className="flex items-center justify-center gap-1.5 px-3 py-2 bg-green-50 text-green-700 border border-green-200 rounded-lg hover:bg-green-100 transition-colors text-xs font-bold"
                                                    >
                                                        <Check size={14} /> Approve
                                                    </button>
                                                    <button 
                                                        onClick={() => handleClaimUpdate(relatedClaim.id, ClaimStatus.REJECTED)} 
                                                        className="flex items-center justify-center gap-1.5 px-3 py-2 bg-red-50 text-red-700 border border-red-200 rounded-lg hover:bg-red-100 transition-colors text-xs font-bold"
                                                    >
                                                        <X size={14} /> Reject
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}) : (
                                <EmptyState
                                    Illustration={Illustrations.NoClaims}
                                    title={searchTerm ? "No Matches Found" : "No Issues Here"}
                                    description={searchTerm ? "No issue reports match your search." : "There are no pending issue reports from users."}
                                />
                            )}
                        </div>
                    </div>
                );
        }
    };

    return (
        <div className="flex h-screen overflow-hidden bg-cream">
          <ChatSidebar />

          {/* Mobile Nav Drawer */}
          <div className={`fixed inset-0 z-40 md:hidden transition-opacity duration-300 ${isMobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}>
            {/* Overlay */}
            <div className="absolute inset-0 bg-black opacity-50" onClick={() => setIsMobileMenuOpen(false)}></div>
            {/* Menu */}
            <div className={`relative h-full w-64 bg-white shadow-xl transform transition-transform duration-300 ease-in-out ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
              <div className="p-4 border-b">
                <h3 className="text-lg font-bold">Admin Menu</h3>
              </div>
              <nav className="p-2">
                {TABS.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => {
                            setActiveTab(tab.id as ActiveTab);
                            setIsMobileMenuOpen(false);
                        }}
                        className={`w-full text-left flex items-center gap-3 p-3 rounded-md font-medium text-sm transition-colors ${activeTab === tab.id ? 'bg-primary-100 text-primary-700' : 'text-gray-600 hover:bg-gray-100'}`}
                    >
                        <tab.icon size={18} />
                        <span>{tab.label}</span>
                        {tab.count !== undefined && (
                            <span className={`ml-auto text-xs px-2 py-0.5 rounded-full ${activeTab === tab.id ? 'bg-primary-600 text-white' : 'bg-gray-200 text-gray-700'}`}>
                                {tab.count}
                            </span>
                        )}
                    </button>
                ))}
              </nav>
            </div>
          </div>


          <div className={`flex-1 flex flex-col transition-all duration-300 ${chat?.isChatSidebarOpen ? 'md:mr-80' : ''}`}>
            <Header />
            <main className="flex-1 overflow-y-auto custom-scrollbar">
              <div className="container mx-auto p-4 sm:p-6 lg:p-8 animate-fade-in">
                <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
                    <h2 className="text-2xl font-bold text-gray-800">Admin Dashboard</h2>
                     <button
                        onClick={() => setClearItemsConfirmOpen(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white text-sm font-semibold rounded-md hover:bg-red-700 transition-colors shadow-sm"
                    >
                        <Trash2 size={16} /> Clear All Items
                    </button>
                </div>

                <div className="hidden md:grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-8">
                    {TABS.map(tab => (
                        <StatCard 
                            key={tab.id}
                            title={tab.label} 
                            value={
                                tab.id === 'all-items' ? stats.totalItems :
                                tab.id === 'users' ? stats.totalUsers :
                                tab.count || 0
                            }
                            icon={<tab.icon size={24} />}
                            onClick={() => setActiveTab(tab.id as ActiveTab)}
                            isActive={activeTab === tab.id}
                        />
                    ))}
                </div>

                <div className="md:hidden mb-6">
                    <button 
                        onClick={() => setIsMobileMenuOpen(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-md text-gray-700 font-medium shadow-sm w-full justify-center active:bg-gray-50 transition-colors"
                    >
                        <Menu size={18} />
                        <span>Menu & Statistics</span>
                    </button>
                </div>

                {/* Search Bar */}
                <div className="mb-6 relative group z-10">
                     <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-primary-500 transition-colors">
                        <Search size={20} />
                    </div>
                    <input
                        type="text"
                        placeholder="Search items, users, claims, or reports..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-11 pr-10 py-3 bg-white border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-4 focus:ring-primary-100 focus:border-primary-500 transition-all shadow-sm"
                    />
                     {searchTerm && (
                         <button 
                            onClick={() => setSearchTerm('')}
                            className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                        >
                            <X size={18} />
                        </button>
                    )}
                </div>

                <div className="bg-white p-6 rounded-lg shadow-md min-h-[500px]">
                    <h3 className="text-xl font-bold text-gray-800 mb-4 border-b pb-2">{currentTabInfo?.label}</h3>
                    {renderContent()}
                </div>

              </div>
            </main>
          </div>
          
          {selectedItemDetails && (
            <Modal isOpen={!!selectedItemDetails} onClose={() => setSelectedItemDetails(null)} title="Item Details">
                <ItemDetails item={selectedItemDetails} />
                <div className="flex justify-end gap-2 mt-4 pt-4 border-t flex-wrap">
                     <button
                        onClick={() => setSelectedItemDetails(null)}
                        className="px-4 py-2 text-sm font-semibold rounded-md bg-gray-200 text-gray-800 hover:bg-gray-300 transition-colors"
                    >
                        Close
                    </button>
                    {(() => {
                        const claim = getManageableClaim(selectedItemDetails.id);
                        if (claim) {
                            return (
                                <button
                                    onClick={() => {
                                        setSelectedClaimDetails({ claim, item: selectedItemDetails });
                                        setSelectedItemDetails(null);
                                    }}
                                    className="px-4 py-2 text-sm font-semibold rounded-md bg-indigo-600 text-white hover:bg-indigo-700 flex items-center gap-2 transition-colors"
                                >
                                    <ShieldQuestion size={16} /> Manage Claim
                                </button>
                            );
                        }
                        return null;
                    })()}
                    <button
                        onClick={handleOpenEditModal}
                        className="px-4 py-2 text-sm font-semibold rounded-md bg-primary-600 text-white hover:bg-primary-700 flex items-center gap-2 transition-colors"
                    >
                        <Edit size={16} /> Edit Item
                    </button>
                </div>
            </Modal>
          )}

          {selectedClaimDetails && (
             <Modal isOpen={!!selectedClaimDetails} onClose={() => setSelectedClaimDetails(null)} title="Claim Verification Details">
                <ClaimDetails claim={selectedClaimDetails.claim} item={selectedClaimDetails.item} />
                 <div className="flex justify-end gap-2 mt-4 pt-4 border-t">
                    <button onClick={() => setSelectedClaimDetails(null)} className="px-4 py-2 text-sm font-semibold rounded-md bg-gray-200 text-gray-800 hover:bg-gray-300 transition-colors">
                        Close
                    </button>
                    <button 
                        onClick={() => { handleClaimUpdate(selectedClaimDetails.claim.id, ClaimStatus.APPROVED); setSelectedClaimDetails(null); }} 
                        className={`px-4 py-2 text-sm font-semibold rounded-md flex items-center gap-1 transition-colors ${
                            selectedClaimDetails.claim.status === ClaimStatus.APPROVED 
                            ? 'bg-green-100 text-green-800 cursor-default opacity-80' 
                            : 'bg-green-600 text-white hover:bg-green-700'
                        }`}
                        disabled={selectedClaimDetails.claim.status === ClaimStatus.APPROVED}
                    >
                        {selectedClaimDetails.claim.status === ClaimStatus.APPROVED && <Check size={16} />}
                        Approve
                    </button>
                     <button 
                        onClick={() => { handleClaimUpdate(selectedClaimDetails.claim.id, ClaimStatus.REJECTED); setSelectedClaimDetails(null); }} 
                        className={`px-4 py-2 text-sm font-semibold rounded-md flex items-center gap-1 transition-colors ${
                            selectedClaimDetails.claim.status === ClaimStatus.REJECTED 
                            ? 'bg-red-100 text-red-800 cursor-default opacity-80' 
                            : 'bg-red-600 text-white hover:bg-red-700'
                        }`}
                        disabled={selectedClaimDetails.claim.status === ClaimStatus.REJECTED}
                    >
                         {selectedClaimDetails.claim.status === ClaimStatus.REJECTED && <X size={16} />}
                        Reject
                    </button>
                 </div>
             </Modal>
          )}

           {selectedCollectedItemDetails && (
             <Modal isOpen={!!selectedCollectedItemDetails} onClose={() => setSelectedCollectedItemDetails(null)} title="Collected Item Details">
                <ClaimDetails claim={selectedCollectedItemDetails.claim} item={selectedCollectedItemDetails.item} />
             </Modal>
          )}

          {editingItem && (
             <Modal isOpen={!!editingItem} onClose={() => setEditingItem(null)} title="Edit Item">
                <EditItemForm 
                    item={editingItem} 
                    onSuccess={() => setEditingItem(null)} 
                    onCancel={() => setEditingItem(null)} 
                />
             </Modal>
          )}

          <ConfirmationModal
                isOpen={isClearItemsConfirmOpen}
                onClose={() => setClearItemsConfirmOpen(false)}
                onConfirm={handleConfirmClearItems}
                title="Clear All Items"
                variant="danger"
                confirmText="Delete All"
            >
                <p>Are you sure you want to delete ALL items from the database? This action cannot be undone.</p>
          </ConfirmationModal>

          <ConfirmationModal
                isOpen={!!itemToDelete}
                onClose={() => setItemToDelete(null)}
                onConfirm={handleDeleteItem}
                title="Delete Item"
                variant="danger"
                confirmText="Delete"
            >
                <p>Are you sure you want to delete the item "{itemToDelete?.name}"? This action cannot be undone.</p>
          </ConfirmationModal>

        </div>
    );
};

export default AdminDashboard;