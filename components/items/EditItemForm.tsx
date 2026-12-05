import React, { useState, useContext } from 'react';
import { Item, ItemStatus } from '../../types';
import { api } from '../../services/api';
import { ToastContext } from '../../App';
import { Input, TextArea, Select } from '../common/FormElements';
import { Type, FileText, MapPin, Calendar, Tag } from 'lucide-react';

interface EditItemFormProps {
    item: Item;
    onSuccess: () => void;
    onCancel: () => void;
}

const EditItemForm: React.FC<EditItemFormProps> = ({ item, onSuccess, onCancel }) => {
    const [name, setName] = useState(item.name);
    const [description, setDescription] = useState(item.description);
    const [location, setLocation] = useState(item.location);
    const [date, setDate] = useState(item.date);
    const [status, setStatus] = useState<ItemStatus>(item.status);
    const [isLoading, setIsLoading] = useState(false);
    const toast = useContext(ToastContext);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        try {
            const updatedData = { name, description, location, date, status };
            await api.updateItem(item.id, updatedData);
            toast?.showToast('Item updated successfully!', 'success');
            onSuccess();
        } catch (error) {
            toast?.showToast('Failed to update item.', 'error');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <Input 
                id="name" 
                label="Item Name" 
                value={name} 
                onChange={e => setName(e.target.value)} 
                icon={<Type size={18} />}
                required 
            />
            
            <TextArea
                id="description"
                label="Description"
                value={description}
                onChange={e => setDescription(e.target.value)}
                icon={<FileText size={18} />}
                rows={4}
                required
            />

             <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input 
                    id="location" 
                    label="Location" 
                    value={location} 
                    onChange={e => setLocation(e.target.value)} 
                    icon={<MapPin size={18} />}
                    required 
                />
                <Input 
                    id="date" 
                    type="date"
                    label="Date" 
                    value={date} 
                    onChange={e => setDate(e.target.value)} 
                    icon={<Calendar size={18} />}
                    required 
                />
            </div>

            <Select
                label="Status"
                value={status}
                onChange={e => setStatus(e.target.value as ItemStatus)}
                icon={<Tag size={18} />}
                options={[
                    { value: ItemStatus.LOST, label: 'Lost' },
                    { value: ItemStatus.FOUND, label: 'Found' }
                ]}
            />

            <div className="pt-5 border-t flex justify-end gap-3">
                <button type="button" onClick={onCancel} className="bg-white py-2.5 px-5 border border-gray-300 rounded-lg shadow-sm text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-4 focus:ring-gray-100 transition-colors">
                    Cancel
                </button>
                <button type="submit" disabled={isLoading} className="inline-flex justify-center py-2.5 px-5 border border-transparent shadow-sm text-sm font-bold rounded-lg text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50 focus:outline-none focus:ring-4 focus:ring-primary-100 transition-colors">
                    {isLoading ? 'Saving...' : 'Save Changes'}
                </button>
            </div>
        </form>
    );
};

export default EditItemForm;