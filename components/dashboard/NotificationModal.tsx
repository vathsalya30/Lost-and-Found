


import React, { useState, useEffect } from 'react';
import { Item } from '../../types';
import { api } from '../../services/api';
import Modal from '../common/Modal';
import ItemDetails from '../items/ItemDetails';

interface NotificationModalProps {
    isOpen: boolean;
    onClose: () => void;
    lostItemId: string;
    foundItemId: string;
    onProceedToClaim: (foundItem: Item) => void;
}

const NotificationModal: React.FC<NotificationModalProps> = ({ isOpen, onClose, lostItemId, foundItemId, onProceedToClaim }) => {
    const [lostItem, setLostItem] = useState<Item | null>(null);
    const [foundItem, setFoundItem] = useState<Item | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (isOpen) {
            setLoading(true);
            Promise.all([
                api.getItemById(lostItemId),
                api.getItemById(foundItemId)
            ]).then(([lost, found]) => {
                setLostItem(lost);
                setFoundItem(found);
                setLoading(false);
            }).catch(err => {
                console.error("Failed to fetch notification items:", err instanceof Error ? err.message : String(err));
                setLoading(false);
            });
        }
    }, [isOpen, lostItemId, foundItemId]);

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Potential Match Found!">
            {loading ? (
                <div className="text-center py-10">Loading item details...</div>
            ) : !lostItem || !foundItem ? (
                <div className="text-center py-10 text-red-500">Could not load item details.</div>
            ) : (
                <div className="space-y-6">
                    <p className="text-gray-600">Our AI system has found a potential match for your lost item. Please review the details below.</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="p-4 border rounded-lg bg-gray-50">
                            <h3 className="text-lg font-semibold text-gray-800 mb-2 border-b pb-2">Your Lost Item</h3>
                            <ItemDetails item={lostItem} />
                        </div>
                        <div className="p-4 border-2 border-primary-500 rounded-lg bg-primary-50">
                            <h3 className="text-lg font-semibold text-primary-700 mb-2 border-b border-primary-200 pb-2">Newly Found Item</h3>
                            <ItemDetails item={foundItem} />
                        </div>
                    </div>
                    <div className="flex justify-end gap-4 pt-4 border-t">
                        <button onClick={onClose} className="px-4 py-2 text-sm font-semibold rounded-md transition-colors bg-gray-200 text-gray-800 hover:bg-gray-300">
                            Not a Match
                        </button>
                        <button
                            onClick={() => onProceedToClaim(foundItem)}
                            className="px-4 py-2 text-sm font-semibold rounded-md transition-colors bg-primary-600 text-white hover:bg-primary-700"
                        >
                            This is Mine! Proceed to Claim
                        </button>
                    </div>
                </div>
            )}
        </Modal>
    );
};

export default NotificationModal;