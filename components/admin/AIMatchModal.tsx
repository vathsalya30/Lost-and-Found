
import React, { useState, useEffect, useContext } from 'react';
import { Item, ItemStatus } from '../../types';
import { api } from '../../services/api';
import { findPotentialMatches } from '../../services/geminiService';
import Modal from '../common/Modal';
import { ToastContext, AuthContext } from '../../App';
import { Package, MapPin, Calendar, ChevronRight, Sparkles, AlertCircle } from 'lucide-react';
import ItemCard from '../items/ItemCard';

interface AIMatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onViewDetails?: (item: Item) => void;
  onClaim?: (item: Item) => void;
}

interface LostItemRowProps {
    item: Item;
    onSelect: (item: Item) => void | Promise<void>;
    isSelected: boolean;
}

const LostItemRow: React.FC<LostItemRowProps> = ({ item, onSelect, isSelected }) => (
    <button
        onClick={() => onSelect(item)}
        className={`w-full text-left p-3 rounded-xl flex items-start gap-3 transition-all duration-200 border group ${
            isSelected 
                ? 'bg-primary-50 border-primary-200 shadow-sm ring-1 ring-primary-200' 
                : 'bg-white border-transparent hover:bg-gray-50 hover:border-gray-200'
        }`}
    >
        <div className="flex-shrink-0 relative">
             {item.imageUrl ? (
                <img src={item.imageUrl} alt={item.name} className="w-12 h-12 object-cover rounded-lg bg-gray-100 shadow-sm" />
            ) : (
                <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400 shadow-inner">
                    <Package size={20} />
                </div>
            )}
            {isSelected && <div className="absolute -top-1 -right-1 w-3 h-3 bg-primary-500 rounded-full border-2 border-white"></div>}
        </div>
        
        <div className="min-w-0 flex-1">
            <p className={`text-sm font-semibold truncate ${isSelected ? 'text-primary-900' : 'text-gray-900'}`}>{item.name}</p>
            <div className="flex items-center gap-3 mt-1">
                <div className="flex items-center gap-1 text-xs text-gray-500">
                    <MapPin size={10} />
                    <span className="truncate max-w-[80px]">{item.location}</span>
                </div>
                <div className="flex items-center gap-1 text-xs text-gray-400">
                    <Calendar size={10} />
                    <span>{item.date}</span>
                </div>
            </div>
        </div>
        
        <ChevronRight size={16} className={`mt-2 transition-transform duration-200 ${isSelected ? 'text-primary-500 translate-x-1' : 'text-gray-300 group-hover:text-gray-400'}`} />
    </button>
);

type Match = Item & { matchConfidence: number; reason: string; };

const AIMatchModal: React.FC<AIMatchModalProps> = ({ isOpen, onClose, onViewDetails, onClaim }) => {
    const [lostItems, setLostItems] = useState<Item[]>([]);
    const [foundItems, setFoundItems] = useState<Item[]>([]);
    const [selectedLostItem, setSelectedLostItem] = useState<Item | null>(null);
    const [matches, setMatches] = useState<Match[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isMatching, setIsMatching] = useState(false);
    const toast = useContext(ToastContext);
    const auth = useContext(AuthContext);

    useEffect(() => {
        if (isOpen) {
            setIsLoading(true);
            setSelectedLostItem(null);
            setMatches([]);
            api.getAllItems().then(items => {
                setLostItems(items.filter(i => i.status === ItemStatus.LOST));
                setFoundItems(items.filter(i => i.status === ItemStatus.FOUND));
                setIsLoading(false);
            }).catch(() => {
                toast?.showToast('Failed to load items.', 'error');
                setIsLoading(false);
            });
        }
    }, [isOpen, toast]);

    const handleSelectLostItem = async (item: Item) => {
        if (isMatching) return;
        setSelectedLostItem(item);
        setMatches([]);

        if (auth?.user) {
            api.subscribeToAIMatches(item.id, auth.user.id)
                .catch(err => console.error("Failed to create AI match subscription:", err instanceof Error ? err.message : String(err)));
        }

        setIsMatching(true);
        // toast?.showToast('AI is searching for matches... You will be notified of future matches.', 'success'); // Visual feedback in UI is sufficient
        try {
            const matchResults = await findPotentialMatches(item, foundItems);
            
            const matchedItemsWithDetails = matchResults.map(matchResult => {
                const foundItem = foundItems.find(fItem => fItem.id === matchResult.id);
                if (!foundItem) return null;
                return {
                    ...foundItem,
                    matchConfidence: matchResult.matchConfidence,
                    reason: matchResult.reason,
                };
            }).filter((item): item is Match => item !== null);

            matchedItemsWithDetails.sort((a, b) => b.matchConfidence - a.matchConfidence);
            
            setMatches(matchedItemsWithDetails);
        } catch (error) {
            toast?.showToast(error instanceof Error ? error.message : 'AI matching failed.', 'error');
        } finally {
            setIsMatching(false);
        }
    };
    

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="AI-Powered Item Matching" size="4xl">
           <div className="flex flex-col md:flex-row gap-0 md:gap-6 min-h-[60vh] h-[70vh] -m-6">
             {/* Left Column: Lost Items List */}
             <div className="w-full md:w-1/3 border-b md:border-b-0 md:border-r border-gray-200 bg-gray-50 flex flex-col h-full">
                <div className="p-4 border-b border-gray-200 bg-white md:bg-gray-50">
                    <h3 className="font-bold text-gray-800 flex items-center gap-2">
                        <Package size={18} className="text-gray-500" />
                        Select Lost Item
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">Select an item to auto-scan for matches.</p>
                </div>
                
                <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center h-40 space-y-2 text-gray-400">
                             <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500"></div>
                             <span className="text-sm">Loading items...</span>
                        </div>
                    ) : lostItems.length > 0 ? (
                         lostItems.map(item => (
                             <LostItemRow 
                                key={item.id} 
                                item={item} 
                                onSelect={handleSelectLostItem} 
                                isSelected={selectedLostItem?.id === item.id} 
                             />
                         ))
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full p-4 text-center text-gray-500">
                             <Package size={40} className="text-gray-300 mb-2" />
                             <p className="text-sm font-medium">No lost items reported.</p>
                        </div>
                    )}
                </div>
             </div>

             {/* Right Column: Matches */}
             <div className="w-full md:w-2/3 flex flex-col h-full bg-white relative">
                <div className="p-4 border-b border-gray-200 flex justify-between items-center bg-white sticky top-0 z-10">
                     <div>
                        <h3 className="font-bold text-gray-800 flex items-center gap-2">
                            <Sparkles size={18} className="text-primary-500" />
                            Potential Matches
                        </h3>
                        {selectedLostItem && !isMatching && (
                            <p className="text-xs text-gray-500 mt-1">
                                {matches.length} matches found for <span className="font-semibold text-gray-700">"{selectedLostItem.name}"</span>
                            </p>
                        )}
                     </div>
                     {isMatching && (
                         <div className="flex items-center gap-2 text-xs font-semibold text-primary-600 bg-primary-50 px-3 py-1.5 rounded-full">
                             <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-primary-600"></div>
                             AI Processing...
                         </div>
                     )}
                </div>

                <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-gray-50/50 custom-scrollbar">
                    {isMatching ? (
                        <div className="flex flex-col items-center justify-center h-full text-center space-y-4">
                             {/* Decorative Pulse Animation */}
                             <div className="relative">
                                <div className="w-16 h-16 bg-primary-100 rounded-full animate-ping absolute opacity-75"></div>
                                <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center relative shadow-sm border border-primary-100">
                                    <Sparkles size={32} className="text-primary-500 animate-pulse" />
                                </div>
                             </div>
                             <div>
                                <h4 className="text-lg font-semibold text-gray-800">Searching Database</h4>
                                <p className="text-sm text-gray-500 mt-1 max-w-xs mx-auto">Gemini AI is comparing descriptions and images to find the best matches...</p>
                             </div>
                        </div>
                    ) : selectedLostItem ? (
                         <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {matches.length > 0 ? (
                               matches.map(match => (
                                   <div key={match.id} className="relative group h-full">
                                       <ItemCard 
                                            item={match} 
                                            onViewDetails={onViewDetails || (() => {})} 
                                            onClaim={onClaim || (() => {})}
                                            matchConfidence={match.matchConfidence} 
                                            matchReason={match.reason} 
                                       />
                                   </div>
                               ))
                            ) : (
                                <div className="col-span-1 lg:col-span-2 flex flex-col items-center justify-center h-full py-12 text-center">
                                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                                        <AlertCircle size={32} className="text-gray-400" />
                                    </div>
                                    <h4 className="text-gray-900 font-semibold">No matches found</h4>
                                    <p className="text-sm text-gray-500 mt-2 max-w-sm">
                                        We couldn't find any items that strongly match <span className="font-medium">"{selectedLostItem.name}"</span> right now.
                                    </p>
                                    <p className="text-xs text-gray-400 mt-4">Don't worry, we'll notify you automatically if a match appears later!</p>
                                </div>
                            )}
                         </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-center text-gray-400">
                            <Sparkles size={48} className="text-gray-200 mb-4" />
                            <p className="text-sm font-medium text-gray-500">Select a lost item on the left to start matching.</p>
                        </div>
                    )}
                </div>
             </div>
           </div>
        </Modal>
    );
};

export default AIMatchModal;
