
import React, { useContext } from 'react';
import { Item, ItemStatus, Role, ClaimStatus } from '../../types';
import { AuthContext } from '../../App';
import { AlertCircle, Package, Eye } from 'lucide-react';

interface ItemCardProps {
  item: Item;
  onViewDetails: (item: Item) => void;
  onClaim: (item: Item) => void;
  claimInfo?: { status: ClaimStatus; claimId: string; claimedById: string; };
  onOpenIssuesModal?: (item: Item, claimId: string) => void;
  matchConfidence?: number;
  matchReason?: string;
}

const InfoLine = ({ icon, text }: { icon: React.ReactNode, text: string }) => (
    <div className="flex items-center space-x-2 text-gray-600">
      <div className="flex-shrink-0 w-4 h-4">{icon}</div>
      <span className="text-xs">{text}</span>
    </div>
);

const ItemCard: React.FC<ItemCardProps> = ({ item, onViewDetails, onClaim, claimInfo, onOpenIssuesModal, matchConfidence, matchReason }) => {
  const statusColor = item.status === ItemStatus.LOST ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800';
  const statusBorderColor = item.status === ItemStatus.LOST ? 'border-l-red-500' : 'border-l-green-500';

  const auth = useContext(AuthContext);

  const getClaimStatusBadge = () => {
    if (!claimInfo) return null;
    const claimStatus = claimInfo.status;
    const badgeStyles: { [key in ClaimStatus]?: string } = {
        [ClaimStatus.PENDING]: 'bg-yellow-100 text-yellow-800',
        [ClaimStatus.APPROVED]: 'bg-green-100 text-green-800',
        [ClaimStatus.COLLECTED]: 'bg-blue-100 text-blue-800',
    };
    const style = badgeStyles[claimStatus];
    if (!style) return null;
    return (
        <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${style}`}>
            {claimStatus}
        </span>
    );
  };
  
  const isClaimedByOther = claimInfo && (claimInfo.status === ClaimStatus.APPROVED || claimInfo.status === ClaimStatus.COLLECTED) && auth?.user?.id !== claimInfo.claimedById;
  const isClaimable = item.status === ItemStatus.FOUND && auth?.user?.id !== item.reportedById && !claimInfo;

  return (
    <div className={`bg-white rounded-lg shadow-sm border-l-4 ${statusBorderColor} h-full flex flex-col transform transition-all duration-300 hover:-translate-y-1 hover:shadow-xl`}>
        <div className="flex-grow">
            {item.imageUrl ? (
                <img src={item.imageUrl} alt={item.name} className="w-full h-48 md:h-40 object-cover rounded-t-sm" />
            ) : (
                <div className="w-full h-48 md:h-40 bg-gray-100 flex items-center justify-center rounded-t-sm">
                    <Package size={48} className="text-gray-400" />
                </div>
            )}
            <div className="p-3">
                <div className="flex justify-between items-start mb-2">
                    <h3 className="text-base font-bold text-gray-900 pr-2 line-clamp-1" title={item.name}>{item.name}</h3>
                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                        <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${statusColor}`}>
                            {item.status}
                        </span>
                        {getClaimStatusBadge()}
                    </div>
                </div>
                
                <div className="space-y-1.5 text-gray-700">
                    <InfoLine icon={<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>} text={`Reported by ${item.reportedBy}`} />
                </div>

                {matchConfidence !== undefined && matchReason && (
                    <div className="p-2 border-t border-dashed border-indigo-200 bg-indigo-50 mt-3 rounded">
                        <h4 className="font-semibold text-xs text-indigo-800 flex items-center gap-1">
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/></svg>
                            <span>AI Match Details</span>
                        </h4>
                        <div className="flex items-center gap-2 mt-1">
                            <div className="w-full bg-indigo-200 rounded-full h-1.5">
                                <div className="bg-indigo-600 h-1.5 rounded-full" style={{ width: `${matchConfidence}%` }}></div>
                            </div>
                            <span className="font-bold text-xs text-indigo-700">{matchConfidence}%</span>
                        </div>
                        <p className="text-[10px] text-indigo-700 mt-1.5 italic">"{matchReason}"</p>
                    </div>
                )}
            </div>
        </div>
        <div className="p-3 border-t border-gray-100 flex justify-end items-center gap-2">
            {isClaimedByOther && onOpenIssuesModal && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        onOpenIssuesModal(item, claimInfo!.claimId);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors text-gray-600 hover:bg-gray-100 mr-auto"
                >
                    <AlertCircle size={14} />
                    <span>Report Issue</span>
                </button>
            )}
            <button
                onClick={() => onViewDetails(item)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors text-gray-700 bg-gray-100 hover:bg-gray-200"
            >
                <Eye size={14} />
                View Details
            </button>
            {isClaimable && (
                <button
                    onClick={() => onClaim(item)}
                    className="px-3 py-1.5 text-xs font-semibold rounded-md transition-colors bg-primary-600 text-white hover:bg-primary-700"
                >
                    Claim
                </button>
            )}
        </div>
    </div>
  );
};

export default ItemCard;
