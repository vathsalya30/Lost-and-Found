
import React, { useState, useEffect, useCallback, useContext, useMemo } from 'react';
import { Item, Claim, ItemStatus, ClaimStatus, Role } from '../../types';
import { api } from '../../services/api';
import Header from '../common/Header';
import ItemCard from '../items/ItemCard';
import Modal from '../common/Modal';
import ReportItemForm from '../items/ReportItemForm';
import ClaimItemForm from '../claims/ClaimItemForm';
import { AuthContext, ToastContext, NotificationModalContext, ChatContext, DataContext, AppModalContext } from '../../App';
import ConfirmationModal from '../common/ConfirmationModal';
import AIMatchModal from '../admin/AIMatchModal';
import NotificationModal from './NotificationModal';
import IssuesModal from '../common/IssuesModal';
import ChatSidebar from './ChatSidebar';
import ClaimCard from '../claims/ClaimCard';
import EmptyState, { Illustrations } from '../common/EmptyState';
import ItemDetails from '../items/ItemDetails';
import Skeleton from '../common/Skeleton';
import { Search, Home, Package, ClipboardList, Clock, Plus, Filter, PackageCheck, X } from 'lucide-react';

const StatCard = ({ title, value, icon, onClick, isActive }: { title: string, value: number, icon: React.ReactNode, onClick?: () => void, isActive?: boolean }) => (
  <div 
    onClick={onClick}
    className={`bg-white p-4 rounded-lg shadow-sm border border-gray-200 flex items-center space-x-4 transition-all duration-200 transform ${onClick ? 'cursor-pointer hover:-translate-y-1 hover:shadow-md active:scale-95' : ''} ${isActive ? 'ring-2 ring-primary-500 bg-primary-50' : ''}`}
  >
    <div className={`p-3 rounded-full transition-colors ${isActive ? 'bg-primary-200 text-primary-700' : 'bg-primary-100 text-primary-600'}`}>{icon}</div>
    <div>
      <p className="text-3xl font-bold text-gray-800">{value}</p>
      <p className="text-gray-500 text-sm font-medium">{title}</p>
    </div>
  </div>
);

// Loading Skeleton for Item Cards
const ItemCardSkeleton = () => (
    <div className="bg-white rounded-lg shadow-sm border border-gray-100 h-full flex flex-col p-4 space-y-4">
        <Skeleton className="h-48 md:h-32 w-full rounded-md" />
        <div className="space-y-2">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
        </div>
        <div className="flex justify-between mt-auto pt-4">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-8 w-24 rounded-md" />
        </div>
    </div>
);

// Loading Skeleton for Claim Cards
const ClaimCardSkeleton = () => (
    <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-4 flex gap-4">
        <Skeleton className="h-24 w-24 rounded-md flex-shrink-0" />
        <div className="flex-1 space-y-3">
             <div className="flex justify-between">
                 <Skeleton className="h-8 w-1/3" />
                 <Skeleton className="h-6 w-20 rounded-full" />
             </div>
             <Skeleton className="h-4 w-full" />
             <Skeleton className="h-4 w-2/3" />
        </div>
    </div>
);

const NavButton = ({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) => (
    <button 
        onClick={onClick}
        className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${active ? 'text-primary-600' : 'text-gray-400 hover:text-gray-600'}`}
    >
        <div className={`p-1 rounded-xl transition-all ${active ? 'bg-primary-50' : ''}`}>
            {React.cloneElement(icon as React.ReactElement<any>, { size: 24, strokeWidth: active ? 2.5 : 2 })}
        </div>
        <span className="text-[10px] font-medium">{label}</span>
    </button>
);


type ActiveTab = 'browse' | 'my-items' | 'my-claims' | 'pending' | 'collected';

const UserDashboard: React.FC = () => {
  const [browseableItems, setBrowseableItems] = useState<Item[]>([]);
  const [myItems, setMyItems] = useState<Item[]>([]);
  const [myClaims, setMyClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('browse');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ItemStatus.LOST | ItemStatus.FOUND>('all');

  const [isClaimModalOpen, setClaimModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [isConfirmCollectionModalOpen, setConfirmCollectionModalOpen] = useState(false);
  const [selectedClaim, setSelectedClaim] = useState<Claim | null>(null);
  
  const [isIssuesModalOpen, setIssuesModalOpen] = useState(false);
  const [issueReportData, setIssueReportData] = useState<{item: Item, claim: Claim} | null>(null);
  const [selectedItemForDetails, setSelectedItemForDetails] = useState<Item | null>(null);


  const auth = useContext(AuthContext);
  const toast = useContext(ToastContext);
  const notificationModal = useContext(NotificationModalContext);
  const chat = useContext(ChatContext);
  const data = useContext(DataContext);
  const appModal = useContext(AppModalContext);
  const allClaims = data?.allClaims || [];

  useEffect(() => {
    if (!auth?.user) {
      setBrowseableItems([]);
      setMyItems([]);
      setMyClaims([]);
      setLoading(false);
      return;
    }
    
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
            setBrowseableItems(items);
            handleFirstLoad();
        }),
        api.streamMyItems(auth.user.id, setMyItems),
        api.streamMyClaims(auth.user.id, setMyClaims),
    ];

    const timer = setTimeout(handleFirstLoad, 2000); // Shorter timeout for smoother feel

    return () => {
        clearTimeout(timer);
        unsubscribes.forEach(unsub => unsub());
    };
  }, [auth?.user]);
  
  const itemsById = useMemo(() => {
    const map = new Map<string, Item>();
    browseableItems.forEach(item => {
        map.set(item.id, item);
    });
    return map;
  }, [browseableItems]);

  const handleReportSuccess = () => {
    appModal?.setReportModalOpen(false);
    toast?.showToast('Item reported successfully!');
    setActiveTab('my-items');
  };

  const handleClaimSuccess = () => {
    setClaimModalOpen(false);
    setSelectedItem(null); // Clear selected item after successful claim
    toast?.showToast('Claim submitted for verification!');
    setActiveTab('my-claims');
  };
  
  const handleOpenClaimModal = (item: Item) => {
    setSelectedItem(item);
    setClaimModalOpen(true);
  };
  
  const handleOpenConfirmCollectionModal = (claim: Claim) => {
    setSelectedClaim(claim);
    setConfirmCollectionModalOpen(true);
  };

  const handleConfirmCollection = async () => {
    if (!selectedClaim) return;
    try {
        await api.confirmItemCollection(selectedClaim.id);
        toast?.showToast('Collection confirmed. Thank you!', 'success');
    } catch (error) {
        toast?.showToast('Failed to confirm collection.', 'error');
    } finally {
        setConfirmCollectionModalOpen(false);
        setSelectedClaim(null);
    }
  };

  const itemClaimInfoMap = useMemo(() => {
    const map = new Map<string, { status: ClaimStatus; claimId: string; claimedById: string; }>();
    const sortedClaims = [...allClaims].sort((a, b) => {
        const order = { [ClaimStatus.COLLECTED]: 0, [ClaimStatus.APPROVED]: 1, [ClaimStatus.PENDING]: 2, [ClaimStatus.REJECTED]: 3 };
        return (order[a.status] ?? 99) - (order[b.status] ?? 99);
    });

    for (const claim of sortedClaims) {
        if (claim.status !== ClaimStatus.REJECTED && !map.has(claim.itemId)) {
            map.set(claim.itemId, { 
                status: claim.status, 
                claimId: claim.id,
                claimedById: claim.claimedById
            });
        }
    }
    return map;
  }, [allClaims]);

  const resolvedItemIds = useMemo(() => {
    return new Set(
        allClaims
            .filter(c => c.status === ClaimStatus.APPROVED || c.status === ClaimStatus.COLLECTED)
            .map(c => c.itemId)
    );
  }, [allClaims]);

  const availableItemsCount = useMemo(() => {
    return browseableItems.filter(item => !resolvedItemIds.has(item.id)).length;
  }, [browseableItems, resolvedItemIds]);

  const collectedItemsCount = useMemo(() => {
    return allClaims.filter(c => c.status === ClaimStatus.COLLECTED).length;
  }, [allClaims]);

  const handleOpenIssuesModal = (item: Item, claim: Claim) => {
    setIssueReportData({ item, claim });
    setIssuesModalOpen(true);
  };

  const handleIssueReportSuccess = () => {
    setIssuesModalOpen(false);
    setIssueReportData(null);
    toast?.showToast('Your report has been submitted.', 'success');
  }

  const handleViewDetails = (item: Item) => {
    setSelectedItemForDetails(item);
  };

  const isClaimable = useMemo(() => {
    if (!selectedItemForDetails) return false;
    if (selectedItemForDetails.status === ItemStatus.LOST) return false;
    if (auth?.user && selectedItemForDetails.reportedById === auth.user.id) return false;
    
    const claimInfo = itemClaimInfoMap.get(selectedItemForDetails.id);
    if (!claimInfo) return true;
    
    return ![ClaimStatus.APPROVED, ClaimStatus.COLLECTED, ClaimStatus.PENDING].includes(claimInfo.status);
  }, [selectedItemForDetails, auth?.user?.id, itemClaimInfoMap]);

  const filteredItems = useMemo(() => {
    let itemsToFilter: Item[];

    if (activeTab === 'browse') {
        // Exclude resolved items from the public browse feed
        itemsToFilter = browseableItems.filter(item => !resolvedItemIds.has(item.id));
        
        if (statusFilter !== 'all') {
            itemsToFilter = itemsToFilter.filter(item => item.status === statusFilter);
        }
    } else if (activeTab === 'collected') {
        const collectedItemIds = new Set(
            allClaims
                .filter(c => c.status === ClaimStatus.COLLECTED)
                .map(c => c.itemId)
        );
        itemsToFilter = browseableItems.filter(item => collectedItemIds.has(item.id));
    } else if (activeTab === 'my-items') {
        itemsToFilter = myItems;
    } else {
        itemsToFilter = []; // No items for "my-claims" or "pending" tab view in this list
    }
    
    // Then apply search term safely
    const lowercasedSearch = searchTerm.toLowerCase();
    return itemsToFilter.filter(item =>
        (item.name || '').toLowerCase().includes(lowercasedSearch) ||
        (item.reportedBy || '').toLowerCase().includes(lowercasedSearch)
    );
  }, [browseableItems, myItems, activeTab, searchTerm, statusFilter, resolvedItemIds, allClaims]);

  const displayableClaims = useMemo(() => myClaims.filter(claim => claim.status !== ClaimStatus.COLLECTED), [myClaims]);
  
  const pendingClaimsCount = useMemo(() => myClaims.filter(c => c.status === ClaimStatus.PENDING).length, [myClaims]);

  const claimsToDisplay = useMemo(() => {
    let currentClaims = [];
    if (activeTab === 'pending') {
        currentClaims = myClaims.filter(c => c.status === ClaimStatus.PENDING);
    } else {
        currentClaims = displayableClaims;
    }

    if (!searchTerm) return currentClaims;

    const lowerSearch = searchTerm.toLowerCase();
    return currentClaims.filter(claim => {
        // Search by claim item name (saved on claim) or by resolving item name
        const storedName = (claim.itemName || '').toLowerCase();
        const item = itemsById.get(claim.itemId);
        const currentItemName = (item?.name || '').toLowerCase();
        
        return storedName.includes(lowerSearch) || currentItemName.includes(lowerSearch);
    });
  }, [activeTab, myClaims, displayableClaims, searchTerm, itemsById]);


  const handleProceedToClaim = (foundItem: Item) => {
    notificationModal?.closeNotification();
    handleOpenClaimModal(foundItem);
  };

  const FilterButton = ({ label, value }: { label: string, value: 'all' | ItemStatus.LOST | ItemStatus.FOUND }) => (
    <button
        onClick={() => setStatusFilter(value)}
        className={`px-4 py-1.5 rounded-full font-semibold transition-all duration-200 text-sm whitespace-nowrap ${statusFilter === value ? 'bg-primary-600 text-white shadow-md' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
    >
        {label}
    </button>
  );


  return (
    <div className="flex h-screen overflow-hidden bg-cream">
      <ChatSidebar />
      <div className={`flex-1 flex flex-col transition-all duration-300 ${chat?.isChatSidebarOpen ? 'md:mr-80' : ''}`}>
        <Header />
        
        {/* Mobile Sticky Search & Filter Header */}
        <div className="md:hidden sticky top-0 z-20 bg-cream/95 backdrop-blur-sm px-4 py-3 border-b border-primary-100/50 shadow-sm transition-all duration-300">
           <div className="relative group">
              <input 
                  type="text" 
                  value={searchTerm} 
                  onChange={e => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 bg-white border-0 ring-1 ring-gray-200 rounded-full shadow-sm text-sm focus:ring-2 focus:ring-primary-500 placeholder-gray-400 outline-none transition-all" 
                  placeholder={activeTab === 'browse' || activeTab === 'collected' ? "Search items..." : "Search my items..."} 
              />
              <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 group-focus-within:text-primary-500 transition-colors">
                  <Search className="h-4 w-4" />
              </div>
              {searchTerm && (
                <button 
                    onClick={() => setSearchTerm('')}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5 rounded-full hover:bg-gray-100 transition-colors"
                >
                    <X className="h-4 w-4" />
                </button>
              )}
           </div>
           {activeTab === 'browse' && (
              <div className="flex gap-2 mt-3 overflow-x-auto pb-1 no-scrollbar -mx-4 px-4 items-center">
                 <Filter size={14} className="text-gray-400 mr-1 flex-shrink-0" />
                 <FilterButton label="All" value="all" />
                 <FilterButton label="Lost" value={ItemStatus.LOST} />
                 <FilterButton label="Found" value={ItemStatus.FOUND} />
              </div>
           )}
        </div>

        <main className="flex-1 overflow-y-auto custom-scrollbar pb-24 md:pb-0">
          <div className="container mx-auto p-4 sm:p-6 lg:p-8 animate-fade-in">
            {/* Desktop Stat Cards */}
            <div className="hidden md:grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
                <StatCard 
                    title="Available Items" 
                    value={availableItemsCount} 
                    icon={<Home />}
                    onClick={() => {
                        setActiveTab('browse');
                        setStatusFilter('all');
                        setSearchTerm('');
                    }}
                    isActive={activeTab === 'browse'}
                />
                <StatCard 
                    title="My Reports" 
                    value={myItems.length} 
                    icon={<Package />}
                    onClick={() => {
                        setActiveTab('my-items');
                        setSearchTerm('');
                    }}
                    isActive={activeTab === 'my-items'}
                />
                <StatCard 
                    title="My Claims" 
                    value={myClaims.length} 
                    icon={<ClipboardList />}
                    onClick={() => {
                        setActiveTab('my-claims');
                        setSearchTerm('');
                    }}
                    isActive={activeTab === 'my-claims'}
                />
                <StatCard 
                    title="Pending" 
                    value={pendingClaimsCount} 
                    icon={<Clock />}
                    onClick={() => {
                        setActiveTab('pending');
                        setSearchTerm('');
                    }}
                    isActive={activeTab === 'pending'} 
                />
                <StatCard 
                    title="Collected" 
                    value={collectedItemsCount} 
                    icon={<PackageCheck />}
                    onClick={() => {
                        setActiveTab('collected');
                        setSearchTerm('');
                    }}
                    isActive={activeTab === 'collected'} 
                />
            </div>

            <div className="bg-transparent md:bg-white md:p-6 md:rounded-lg md:shadow-md min-h-[500px]">
              {/* Desktop Tabs */}
              <div className="hidden md:block border-b pb-4 mb-4">
                  <div className="border-b border-gray-200">
                    <nav className="-mb-px flex space-x-6 overflow-x-auto" aria-label="Tabs">
                        <button onClick={() => setActiveTab('browse')} className={`${activeTab === 'browse' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors duration-200`}>Browse Items</button>
                        <button onClick={() => setActiveTab('collected')} className={`${activeTab === 'collected' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors duration-200`}>Collected Items</button>
                        <button onClick={() => setActiveTab('my-items')} className={`${activeTab === 'my-items' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors duration-200`}>My Reports</button>
                        <button onClick={() => setActiveTab('my-claims')} className={`${activeTab === 'my-claims' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors duration-200`}>My Claims</button>
                        <button onClick={() => setActiveTab('pending')} className={`${activeTab === 'pending' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors duration-200`}>Pending</button>
                    </nav>
                  </div>
              </div>
              
              {/* Desktop Search & Filters */}
              <div className="hidden md:block relative mb-6">
                 <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-primary-500 transition-colors">
                        <Search className="h-5 w-5" />
                    </div>
                    <input 
                        type="text" 
                        placeholder="Search by item name or reporter..." 
                        value={searchTerm} 
                        onChange={e => setSearchTerm(e.target.value)} 
                        className="w-full pl-11 pr-10 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-4 focus:ring-primary-100 focus:border-primary-500 transition-all shadow-sm" 
                    />
                    {searchTerm && (
                        <button 
                            onClick={() => setSearchTerm('')}
                            className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                        >
                            <X size={20} />
                        </button>
                    )}
                 </div>
              </div>
              
              {activeTab === 'browse' && (
                <div className="hidden md:flex mb-4 items-center space-x-2 border-b border-gray-200 pb-4 overflow-x-auto">
                    <span className="text-sm font-medium text-gray-600 flex-shrink-0">Filter by:</span>
                    <FilterButton label="All" value="all" />
                    <FilterButton label="Lost" value={ItemStatus.LOST} />
                    <FilterButton label="Found" value={ItemStatus.FOUND} />
                </div>
               )}

              {loading ? (
                 <div className="space-y-6 animate-fade-in mt-4 md:mt-0">
                    {activeTab === 'my-claims' || activeTab === 'pending' ? (
                         <div className="space-y-4">
                             {[1, 2, 3].map(i => <ClaimCardSkeleton key={i} />)}
                         </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {[1, 2, 3, 4, 5, 6].map(i => <ItemCardSkeleton key={i} />)}
                        </div>
                    )}
                 </div>
              ) : (activeTab === 'my-claims' || activeTab === 'pending') ? (
                 <div className="space-y-4 md:space-y-6 animate-slide-up mt-4 md:mt-0">
                    {claimsToDisplay.length > 0 ? claimsToDisplay.map(claim => {
                        const item = itemsById.get(claim.itemId);
                        if (!item) return (
                            <div key={claim.id} className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 opacity-60 flex items-center justify-between">
                                <div>
                                    <p className="font-bold text-gray-500 italic">Item Unavailable</p>
                                    <p className="text-sm text-gray-400">This item has been removed from the system.</p>
                                </div>
                                <span className="px-2 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-500">Archived</span>
                            </div>
                        );

                        return (
                            <ClaimCard
                                key={claim.id}
                                claim={claim}
                                item={item}
                                onConfirmCollection={() => handleOpenConfirmCollectionModal(claim)}
                                onArrangePickup={chat?.openChat}
                                onReportIssue={() => handleOpenIssuesModal(item, claim)}
                            />
                        )
                    }) : (
                      <EmptyState
                        Illustration={Illustrations.NoClaims}
                        title={searchTerm ? "No Claims Found" : (activeTab === 'pending' ? "No Pending Claims" : "No Active Claims")}
                        description={searchTerm ? "No claims match your search." : (activeTab === 'pending' ? "You don't have any claims waiting for approval." : "You haven't made any claims yet. Browse found items to get started.")}
                      />
                    )}
                 </div>
              ) : (
                <div className="animate-fade-in mt-4 md:mt-0">
                  {filteredItems.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                      {filteredItems.map(item => (
                        <ItemCard
                          key={item.id}
                          item={item}
                          onViewDetails={handleViewDetails}
                          onClaim={handleOpenClaimModal}
                          claimInfo={itemClaimInfoMap.get(item.id)}
                          onOpenIssuesModal={(item, claimId) => {
                              const claim = allClaims.find(c => c.id === claimId);
                              if (claim) {
                                  handleOpenIssuesModal(item, claim);
                              } else {
                                  toast?.showToast("Could not find claim details.", 'error');
                              }
                          }}
                        />
                      ))}
                    </div>
                  ) : (
                     <EmptyState
                        Illustration={Illustrations.Searching}
                        title={activeTab === 'browse' ? 'No Items Found' : activeTab === 'collected' ? 'No Collected Items' : 'Nothing Here Yet'}
                        description={activeTab === 'browse' ? 'No items match your current filters. Try another search!' : activeTab === 'collected' ? 'No items have been marked as collected yet.' : "You haven't reported any items yet."}
                    />
                  )}
                </div>
              )}

            </div>
          </div>
        </main>
        
        {/* Mobile Floating Action Button (FAB) */}
        <button
            onClick={() => appModal?.setReportModalOpen(true)}
            className="md:hidden fixed bottom-20 right-4 p-4 bg-primary-600 text-white rounded-full shadow-lg shadow-primary-600/40 z-30 hover:bg-primary-700 transition-transform active:scale-95 flex items-center justify-center"
            aria-label="Report Item"
        >
            <Plus size={28} />
        </button>

        {/* Mobile Bottom Navigation Bar */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-30 pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_10px_rgba(0,0,0,0.05)]">
            <nav className="flex justify-around items-center h-16">
                <NavButton 
                    icon={<Home />} 
                    label="Browse" 
                    active={activeTab === 'browse'} 
                    onClick={() => {
                        setActiveTab('browse');
                        setStatusFilter('all');
                        setSearchTerm('');
                    }} 
                />
                <NavButton 
                    icon={<PackageCheck />} 
                    label="Collected" 
                    active={activeTab === 'collected'} 
                    onClick={() => {
                        setActiveTab('collected');
                        setSearchTerm('');
                    }} 
                />
                <NavButton 
                    icon={<Package />} 
                    label="Reports" 
                    active={activeTab === 'my-items'} 
                    onClick={() => {
                        setActiveTab('my-items');
                        setSearchTerm('');
                    }} 
                />
                <NavButton 
                    icon={<ClipboardList />} 
                    label="Claims" 
                    active={activeTab === 'my-claims'} 
                    onClick={() => {
                        setActiveTab('my-claims');
                        setSearchTerm('');
                    }} 
                />
                <NavButton 
                    icon={<Clock />} 
                    label="Pending" 
                    active={activeTab === 'pending'} 
                    onClick={() => {
                        setActiveTab('pending');
                        setSearchTerm('');
                    }} 
                />
            </nav>
        </div>
      </div>
      
      <Modal isOpen={appModal?.isReportModalOpen || false} onClose={() => appModal?.setReportModalOpen(false)} title="Report an Item" size="2xl">
        <ReportItemForm onSuccess={handleReportSuccess} />
      </Modal>

      <ConfirmationModal
        isOpen={isConfirmCollectionModalOpen}
        onClose={() => setConfirmCollectionModalOpen(false)}
        onConfirm={handleConfirmCollection}
        title="Confirm Item Collection"
        variant="primary"
        confirmText="Yes, I have it"
        cancelText="Not yet"
      >
        <p>Have you successfully collected the item "{selectedClaim?.itemName}"?</p>
      </ConfirmationModal>
      
      {isIssuesModalOpen && issueReportData && (
        <IssuesModal
          isOpen={isIssuesModalOpen}
          onClose={() => setIssuesModalOpen(false)}
          item={issueReportData.item}
          claim={issueReportData.claim}
          onSuccess={handleIssueReportSuccess}
        />
      )}


      <AIMatchModal 
        isOpen={appModal?.isMatchModalOpen || false} 
        onClose={() => appModal?.setMatchModalOpen(false)} 
        onViewDetails={handleViewDetails}
        onClaim={handleProceedToClaim}
      />

      {notificationModal?.viewedNotification && (
          <NotificationModal
            isOpen={!!notificationModal.viewedNotification}
            onClose={notificationModal.closeNotification}
            lostItemId={notificationModal.viewedNotification.lostItemId}
            foundItemId={notificationModal.viewedNotification.foundItemId}
            onProceedToClaim={handleProceedToClaim}
          />
      )}

      {selectedItemForDetails && (
        <Modal isOpen={!!selectedItemForDetails} onClose={() => setSelectedItemForDetails(null)} title="Item Details">
            <ItemDetails item={selectedItemForDetails} />
            <div className="pt-4 mt-4 border-t flex justify-between items-center">
                <button
                    onClick={() => setSelectedItemForDetails(null)}
                    className="px-4 py-2 text-sm font-semibold rounded-md bg-gray-200 text-gray-800 hover:bg-gray-300 transition-colors"
                >
                    Close
                </button>
                {isClaimable && (
                     <button
                        onClick={() => {
                            handleOpenClaimModal(selectedItemForDetails);
                            setSelectedItemForDetails(null);
                        }}
                        className="px-4 py-2 text-sm font-semibold rounded-md transition-colors bg-primary-600 text-white hover:bg-primary-700 shadow-sm"
                    >
                        Claim This Item
                    </button>
                )}
            </div>
        </Modal>
      )}

      {selectedItem && (
        <Modal isOpen={isClaimModalOpen} onClose={() => { setClaimModalOpen(false); setSelectedItem(null); }} title={`Claim "${selectedItem.name}"`}>
          <ClaimItemForm item={selectedItem} onSuccess={handleClaimSuccess} />
        </Modal>
      )}
    </div>
  );
};

export default UserDashboard;
