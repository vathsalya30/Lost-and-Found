

import React from 'react';
import { Claim, Item } from '../../types';
import { CreditCard, User, Calendar, MapPin, Tag, Palette, Info, Package } from 'lucide-react';

interface ClaimDetailsProps {
    claim: Claim;
    item: Item;
}

const DetailRow: React.FC<{ label: string; value: string | undefined | React.ReactNode; icon?: React.ReactNode }> = ({ label, value, icon }) => (
    <div className="flex items-start gap-3 py-2 border-b border-gray-100 last:border-b-0">
        {icon && <div className="text-gray-500 mt-1 flex-shrink-0 w-5">{icon}</div>}
        <div className="flex-1">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{label}</p>
            <div className="text-sm text-gray-800 break-words">{value || <span className="italic text-gray-400">Not provided</span>}</div>
        </div>
    </div>
);

const ClaimDetails: React.FC<ClaimDetailsProps> = ({ claim, item }) => {
    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                {/* Original Item Column */}
                <div className="space-y-3">
                    <h4 className="text-base font-bold text-gray-700 border-b pb-2 mb-2">Original Item Details</h4>
                    {item.imageUrl ? (
                        <a href={item.imageUrl} target="_blank" rel="noopener noreferrer">
                            <img src={item.imageUrl} alt={item.name} className="w-full h-40 object-cover rounded-lg mb-2" />
                        </a>
                    ) : (
                        <div className="w-full h-40 bg-gray-100 rounded-lg mb-2 flex items-center justify-center">
                            <Package size={48} className="text-gray-400" />
                        </div>
                    )}
                    <DetailRow label="Description" value={item.description} icon={<Info size={16} />} />
                    <DetailRow label="Location Reported" value={item.location} icon={<MapPin size={16} />} />
                    <DetailRow label="Date Reported" value={new Date(item.date).toLocaleDateString()} icon={<Calendar size={16} />} />
                </div>

                {/* Claimant's Details Column */}
                <div className="space-y-3">
                    <h4 className="text-base font-bold text-primary-700 border-b border-primary-200 pb-2 mb-2">Claimant's Details</h4>
                    {claim.imageUrl && (
                        <>
                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider pl-8">Uploaded Photo Proof</p>
                            <a href={claim.imageUrl} target="_blank" rel="noopener noreferrer">
                                <img src={claim.imageUrl} alt="Claimant's photo proof" className="mt-1 w-full h-40 object-cover rounded-lg cursor-pointer hover:opacity-80 transition-opacity" />
                            </a>
                        </>
                    )}
                    <DetailRow label="Claimant Name" value={claim.claimedBy} icon={<User size={16} />} />
                    <DetailRow label="Student ID Barcode" value={claim.idCardBarcode} icon={<CreditCard size={16}/>} />
                    <DetailRow label="Identifying Description" value={claim.claimedDescription} icon={<Info size={16} />} />
                    <DetailRow label="Claimed Location" value={claim.claimedLocation} icon={<MapPin size={16} />} />
                    <DetailRow label="Brand" value={claim.claimedBrand} icon={<Tag size={16} />} />
                    <DetailRow label="Color" value={claim.claimedColor} icon={<Palette size={16} />} />
                </div>
            </div>
        </div>
    );
};

export default ClaimDetails;