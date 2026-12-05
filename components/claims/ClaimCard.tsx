

import React from 'react';
import { Claim, Item, ClaimStatus } from '../../types';
import { CheckCircle, Clock, XCircle, MessageSquare, ShieldCheck, Package } from 'lucide-react';

interface ClaimCardProps {
    claim: Claim;
    item: Item;
    onConfirmCollection: () => void;
    onArrangePickup?: (chatId: string) => void;
    onReportIssue: () => void;
}

const StatusStep: React.FC<{ icon: React.ReactNode; label: string; isActive: boolean; isCompleted: boolean; isError?: boolean }> = 
({ icon, label, isActive, isCompleted, isError = false }) => {
    let color = 'text-gray-400';
    let ringColor = 'ring-transparent';
    let bgColor = 'bg-gray-100';

    if (isCompleted) {
        color = 'text-green-600';
        bgColor = 'bg-green-100';
    }
    if (isActive) {
        color = isError ? 'text-red-600' : 'text-primary-600';
        ringColor = isError ? 'ring-red-200' : 'ring-primary-200';
        bgColor = isError ? 'bg-red-100' : 'bg-primary-100';
    }

    return (
        <div className="flex flex-col items-center text-center w-20">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg transition-all duration-300 ring-4 ${ringColor} ${bgColor} ${color}`}>
                {icon}
            </div>
            <p className={`mt-2 text-xs font-semibold ${color}`}>{label}</p>
        </div>
    );
};


const ClaimCard: React.FC<ClaimCardProps> = ({ claim, item, onConfirmCollection, onArrangePickup, onReportIssue }) => {
    
    const getClaimStatusBadge = () => {
        const status = claim.status;
        let style = '';
        let text = '';

        switch (status) {
            case ClaimStatus.PENDING:
                style = 'bg-yellow-100 text-yellow-800';
                text = 'Pending Review';
                break;
            case ClaimStatus.APPROVED:
                style = 'bg-green-100 text-green-800';
                text = 'Approved';
                break;
            case ClaimStatus.REJECTED:
                style = 'bg-red-100 text-red-800';
                text = 'Rejected';
                break;
            default:
                return null;
        }

        return <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${style}`}>{text}</span>;
    };

    const isPending = claim.status === ClaimStatus.PENDING;
    const isApproved = claim.status === ClaimStatus.APPROVED;
    const isRejected = claim.status === ClaimStatus.REJECTED;

    const handleArrangePickup = () => {
        // Construct the chat ID to open it. Logic from api.ts: chatId = `${participants[0]}_${participants[1]}_${itemId}`;
        if (!onArrangePickup || !item.reportedById || !claim.claimedById) return;
        const participants = [item.reportedById, claim.claimedById].sort();
        const chatId = `${participants[0]}_${participants[1]}_${item.id}`;
        onArrangePickup(chatId);
    };

    return (
        <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 flex flex-col md:flex-row items-start gap-4">
            <div className="w-full md:w-32 h-32 flex-shrink-0">
                {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover rounded-md" />
                ) : (
                    <div className="w-full h-full bg-gray-100 rounded-md flex items-center justify-center">
                        <Package size={48} className="text-gray-400" />
                    </div>
                )}
            </div>

            <div className="flex-1 w-full">
                <div className="flex flex-col sm:flex-row justify-between items-start mb-3">
                    <div>
                        <h3 className="font-bold text-lg text-gray-800">{item.name}</h3>
                        <p className="text-sm text-gray-500">Claimed on: {new Date(claim.date).toLocaleDateString()}</p>
                    </div>
                    {getClaimStatusBadge()}
                </div>

                {/* Status Stepper */}
                <div className="flex items-center justify-between my-4 py-4 border-t border-b">
                    <StatusStep 
                        icon={<Clock size={20} />} 
                        label="Pending Review" 
                        isActive={isPending} 
                        isCompleted={isApproved || isRejected} 
                    />
                    <div className={`flex-1 h-0.5 mx-2 transition-colors duration-500 ${isApproved ? 'bg-green-500' : isRejected ? 'bg-red-500' : 'bg-gray-200'}`} />
                    <StatusStep 
                        icon={isRejected ? <XCircle size={20} /> : <CheckCircle size={20} />} 
                        label={isRejected ? "Rejected" : "Approved"} 
                        isActive={isApproved || isRejected} 
                        isCompleted={false}
                        isError={isRejected}
                    />
                    <div className="flex-1 h-0.5 mx-2 bg-gray-200" />
                    <StatusStep 
                        icon={<ShieldCheck size={20} />} 
                        label="Collected" 
                        isActive={false} 
                        isCompleted={false} 
                    />
                </div>

                {/* Actions */}
                <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2">
                    {isPending && <p className="text-sm text-gray-600 font-medium">Your claim is under review by an administrator.</p>}
                    
                    {isRejected && (
                        <>
                            <p className="text-sm text-red-600 font-medium text-center sm:text-left flex-1">Your claim has been rejected.</p>
                             <button
                                onClick={onReportIssue}
                                className="w-full sm:w-auto text-sm font-semibold text-gray-700 bg-gray-200 px-4 py-2 rounded-lg hover:bg-gray-300 transition-colors"
                            >
                                Report an Issue
                            </button>
                        </>
                    )}

                    {isApproved && (
                        <>
                             <button
                                onClick={onConfirmCollection}
                                className="w-full sm:w-auto text-sm font-semibold text-primary-700 bg-primary-100 px-4 py-2 rounded-lg hover:bg-primary-200 transition-colors"
                            >
                                I've Collected It
                            </button>
                            <button
                                onClick={handleArrangePickup}
                                className="w-full sm:w-auto flex items-center justify-center gap-2 bg-primary-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-primary-700 transition-colors"
                            >
                                <MessageSquare size={16} />
                                Arrange Pickup
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ClaimCard;