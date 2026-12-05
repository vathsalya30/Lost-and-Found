
import React from 'react';
import { Item, ItemStatus } from '../../types';
import { User, Tag, Package } from 'lucide-react';

interface ItemDetailsProps {
  item: Item;
}

const DetailInfo: React.FC<{ label: string; value: string | React.ReactNode; icon: React.ReactNode }> = ({ label, value, icon }) => (
    <div className="flex items-start gap-4 p-3 bg-gray-50 rounded-lg">
        <div className="text-primary-600 flex-shrink-0 w-6 h-6 mt-1">{icon}</div>
        <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{label}</p>
            <div className="text-md font-medium text-gray-900">{value}</div>
        </div>
    </div>
);


const ItemDetails: React.FC<ItemDetailsProps> = ({ item }) => {
  const statusColor = item.status === ItemStatus.LOST ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800';

  return (
    <div className="space-y-4">
        {item.imageUrl ? (
          <img src={item.imageUrl} alt={item.name} className="w-full h-64 object-contain rounded-lg bg-gray-100" />
        ) : (
          <div className="w-full h-64 bg-gray-100 flex items-center justify-center rounded-lg">
            <Package size={64} className="text-gray-400" />
          </div>
        )}
      
      <div className="space-y-4 text-center">
        <h2 className="text-3xl font-bold text-gray-800">{item.name}</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t">
          <DetailInfo 
            label="Status" 
            icon={<Tag size={24} />}
            value={<span className={`px-3 py-1 text-sm font-semibold rounded-full ${statusColor}`}>{item.status}</span>} 
          />
          <DetailInfo 
              label="Reported By" 
              icon={<User size={24} />}
              value={item.reportedBy} 
          />
      </div>
    </div>
  );
};

export default ItemDetails;
