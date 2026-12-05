import React, { useState, useContext, useEffect } from 'react';
import { api } from '../../services/api';
import { generateDescriptionFromImage } from '../../services/geminiService';
import { Item, ItemStatus } from '../../types';
import { AuthContext, ToastContext } from '../../App';
import { Sparkles, UploadCloud, MapPin, Calendar, Type, FileText, X } from 'lucide-react';
import { Input, TextArea } from '../common/FormElements';

interface ReportItemFormProps {
  onSuccess: (newItem: Item) => void;
}

const StatusToggle = ({ status, setStatus }: { status: ItemStatus, setStatus: (s: ItemStatus) => void }) => (
    <div className="flex p-1.5 bg-gray-100 rounded-xl mb-8">
        <button
            type="button"
            onClick={() => setStatus(ItemStatus.LOST)}
            className={`flex-1 flex items-center justify-center gap-3 py-4 text-base font-bold rounded-lg transition-all duration-200 ${
                status === ItemStatus.LOST ? 'bg-white text-red-600 shadow-md ring-1 ring-black/5 scale-[1.02]' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
            }`}
        >
            <div className={`w-3 h-3 rounded-full ${status === ItemStatus.LOST ? 'bg-red-500' : 'bg-gray-300'}`} />
            I Lost Something
        </button>
        <button
            type="button"
            onClick={() => setStatus(ItemStatus.FOUND)}
            className={`flex-1 flex items-center justify-center gap-3 py-4 text-base font-bold rounded-lg transition-all duration-200 ${
                status === ItemStatus.FOUND ? 'bg-white text-green-600 shadow-md ring-1 ring-black/5 scale-[1.02]' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
            }`}
        >
            <div className={`w-3 h-3 rounded-full ${status === ItemStatus.FOUND ? 'bg-green-500' : 'bg-gray-300'}`} />
            I Found Something
        </button>
    </div>
);

const ReportItemForm: React.FC<ReportItemFormProps> = ({ onSuccess }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [status, setStatus] = useState<ItemStatus>(ItemStatus.LOST);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const toast = useContext(ToastContext);
  const auth = useContext(AuthContext);

  useEffect(() => {
    return () => {
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 10 * 1024 * 1024) { // 10MB size limit
        toast?.showToast('Image size should be less than 10MB.', 'error');
        return;
      }
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleRemoveImage = () => {
      setImageFile(null);
      setImagePreview(null);
  };

  const handleAnalyzeImage = async () => {
    if (!imageFile) {
      toast?.showToast('Please select an image first.', 'error');
      return;
    }
    setIsAnalyzing(true);
    try {
      const result = await generateDescriptionFromImage(imageFile);
      setName(result.name);
      setDescription(result.description);
      toast?.showToast('Auto-filled details from image!', 'success');
    } catch (error) {
      if (error instanceof Error) {
        toast?.showToast(error.message, 'error');
      } else {
        toast?.showToast('An unknown error occurred during analysis.', 'error');
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth?.user) {
        toast?.showToast('You must be logged in to report an item.', 'error');
        return;
    }
    setIsLoading(true);

    try {
      const newItemData = {
        name,
        description,
        location,
        date,
        status,
      };
      const newItem = await api.reportItem(newItemData, imageFile, auth.user);
      
      if (newItem.status === ItemStatus.FOUND) {
        await api.checkForMatchesAndNotify(newItem);
      }
      
      onSuccess(newItem);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to report item.';
      toast?.showToast(errorMessage, 'error');
      console.error("Failed to report item:", errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <StatusToggle status={status} setStatus={setStatus} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Column for Image */}
          <div className="flex flex-col h-full">
            <div className="flex justify-between items-center mb-2">
                <label className="block text-sm font-semibold text-gray-600">Item Image</label>
                {imageFile && (
                    <button type="button" onClick={handleRemoveImage} className="text-xs text-red-500 hover:text-red-700 font-medium flex items-center gap-1">
                        <X size={14} /> Remove
                    </button>
                )}
            </div>
            
            <div className={`relative group border-2 border-dashed rounded-xl transition-all duration-200 flex-grow flex flex-col min-h-[350px] ${imagePreview ? 'border-primary-300 bg-primary-50' : 'border-gray-300 hover:border-primary-400 hover:bg-gray-50'}`}>
                <input id="file-upload" name="file-upload" type="file" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" onChange={handleImageChange} accept="image/*"/>
                
                <div className="flex flex-col items-center justify-center p-6 flex-grow text-center">
                    {imagePreview ? (
                        <div className="relative w-full h-full flex items-center justify-center">
                            <img src={imagePreview} alt="Preview" className="max-w-full max-h-[300px] object-contain rounded-lg shadow-sm"/>
                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors rounded-lg flex items-center justify-center pointer-events-none">
                                <span className="opacity-0 group-hover:opacity-100 bg-white/90 px-3 py-1 rounded-full text-xs font-medium text-gray-700 shadow-sm transform translate-y-2 group-hover:translate-y-0 transition-all">Click to change</span>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4 group-hover:bg-white group-hover:shadow-md transition-all">
                                <UploadCloud className="h-8 w-8 text-gray-400 group-hover:text-primary-500" />
                            </div>
                            <p className="text-lg font-medium text-gray-900">Upload a photo</p>
                            <p className="text-sm text-gray-500 mt-2">Drag and drop or click to select</p>
                            <p className="text-xs text-gray-400 mt-1">SVG, PNG, JPG (max 10MB)</p>
                        </>
                    )}
                </div>

                {isAnalyzing && (
                    <div className="absolute inset-0 bg-white/90 backdrop-blur-[2px] flex flex-col items-center justify-center rounded-xl z-20">
                        <svg className="animate-spin h-10 w-10 text-primary-600 mb-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                        <p className="text-base font-bold text-primary-700 animate-pulse">Analyzing Image...</p>
                    </div>
                )}
            </div>

            {imageFile && !isAnalyzing && (
                <button
                    type="button"
                    onClick={handleAnalyzeImage}
                    className="mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors text-sm font-semibold shadow-sm"
                >
                    <Sparkles size={18} className="text-indigo-600" />
                    Auto-fill details with AI
                </button>
            )}
            {!imageFile && (
                <div className="mt-4 bg-blue-50 p-3 rounded-lg flex items-start gap-3 text-sm text-blue-800 border border-blue-100">
                    <Sparkles size={18} className="mt-0.5 flex-shrink-0 text-blue-600" />
                    <p><strong>Pro Tip:</strong> Upload an image to let our AI automatically fill in the name and description for you!</p>
                </div>
            )}
          </div>

          {/* Right Column for Details */}
          <div className="space-y-6">
            <Input id="name" label="Item Name" value={name} onChange={e => setName(e.target.value)} icon={<Type size={18} />} placeholder="e.g., Black Leather Wallet" required />
            
            <TextArea
                id="description"
                label="Description"
                value={description}
                onChange={e => setDescription(e.target.value)}
                icon={<FileText size={18} />}
                rows={6}
                placeholder="Provide detailed description. Mention brand, color, scratches, stickers, or unique contents."
                required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <Input id="location" label={`Location ${status === ItemStatus.LOST ? 'Last Seen' : 'Found'}`} value={location} onChange={e => setLocation(e.target.value)} icon={<MapPin size={18} />} placeholder="e.g., Library 2nd Floor" required />
                <Input id="date" label={`Date ${status === ItemStatus.LOST ? 'Lost' : 'Found'}`} value={date} onChange={e => setDate(e.target.value)} icon={<Calendar size={18} />} type="date" required />
            </div>
          </div>
      </div>
      
      <div className="pt-6 border-t flex items-center justify-end gap-3">
        <button 
            type="submit" 
            disabled={isLoading || isAnalyzing} 
            className="inline-flex justify-center items-center gap-2 py-3 px-10 border border-transparent shadow-lg text-base font-bold rounded-xl text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all transform active:scale-95"
        >
          {isLoading ? (
              <>
                 <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                 Processing...
              </>
          ) : 'Submit Report'}
        </button>
      </div>
    </form>
  );
};

export default ReportItemForm;