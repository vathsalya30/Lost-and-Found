import React, { useState, useContext, useEffect, useMemo } from 'react';
import { api } from '../../services/api';
import { Item, Claim } from '../../types';
import { AuthContext, ToastContext } from '../../App';
import { Camera, ArrowRight, ArrowLeft, CheckCircle, Package, MapPin, Palette, Tag, FileText, CreditCard } from 'lucide-react';
import Modal from '../common/Modal';
import BarcodeScanner from '../common/BarcodeScanner';
import { Input, TextArea } from '../common/FormElements';

interface ClaimItemFormProps {
  item: Item;
  onSuccess: (newClaim: Claim) => void;
}

const StepIndicator: React.FC<{ currentStep: number; totalSteps: number }> = ({ currentStep, totalSteps }) => {
    const steps = ['Item Details', 'Proof', 'Review'];
    return (
        <div className="flex items-center justify-center space-x-4 mb-6">
            {steps.map((label, index) => {
                const step = index + 1;
                const isCompleted = step < currentStep;
                const isActive = step === currentStep;
                return (
                    <React.Fragment key={step}>
                        <div className="flex flex-col items-center">
                            <div
                                className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm transition-all duration-300 ${
                                    isCompleted ? 'bg-green-500 text-white' : isActive ? 'bg-primary-600 text-white ring-4 ring-primary-200' : 'bg-gray-200 text-gray-500'
                                }`}
                            >
                                {isCompleted ? <CheckCircle size={16} /> : step}
                            </div>
                            <p className={`mt-2 text-xs font-semibold ${isActive ? 'text-primary-600' : 'text-gray-500'}`}>{label}</p>
                        </div>
                        {step < totalSteps && (
                            <div className={`flex-1 h-0.5 mt-[-1rem] ${step < currentStep ? 'bg-green-500' : 'bg-gray-200'}`} />
                        )}
                    </React.Fragment>
                );
            })}
        </div>
    );
};


const ClaimItemForm: React.FC<ClaimItemFormProps> = ({ item, onSuccess }) => {
  const [step, setStep] = useState(1);
  const [idCardBarcode, setIdCardBarcode] = useState('');
  const [claimedLocation, setClaimedLocation] = useState('');
  const [claimedColor, setClaimedColor] = useState('');
  const [claimedBrand, setClaimedBrand] = useState('');
  const [claimedDescription, setClaimedDescription] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isScannerOpen, setScannerOpen] = useState(false);
  const toast = useContext(ToastContext);
  const auth = useContext(AuthContext);

  const isScannerSupported = useMemo(() => {
    return typeof window !== 'undefined' && 'BarcodeDetector' in window;
  }, []);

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
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleScanSuccess = (value: string) => {
    setIdCardBarcode(value);
    setScannerOpen(false);
    toast?.showToast('Barcode scanned successfully!', 'success');
  };

  const handleNextStep = () => {
    if (step === 1) {
        if (!claimedLocation || !claimedDescription) {
            toast?.showToast('Please fill in all required details for this step.', 'error');
            return;
        }
    }
    if (step === 2) {
        if (!idCardBarcode) {
            toast?.showToast('Please provide your Student ID barcode.', 'error');
            return;
        }
    }
    setStep(s => s + 1);
  };
  
  const handlePrevStep = () => {
    setStep(s => s - 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth?.user) {
      toast?.showToast('You must be logged in to claim an item.', 'error');
      return;
    }

    setIsLoading(true);
    try {
      const claimDetails = {
        location: claimedLocation,
        color: claimedColor,
        brand: claimedBrand,
        description: claimedDescription,
        idCardBarcode: idCardBarcode,
      };
      const newClaim = await api.claimItem(item.id, claimDetails, auth.user, imageFile);
      onSuccess(newClaim);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
      console.error("Claim submission failed:", errorMessage);
      toast?.showToast(errorMessage, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const renderStepContent = () => {
    switch(step) {
        case 1:
            return (
                <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 text-center">Help Us Verify It's Yours</h3>
                    <p className="text-sm text-gray-500 text-center">Provide specific details only the true owner would know.</p>
                    
                    <Input 
                        id="claimedLocation" 
                        label="Location" 
                        value={claimedLocation} 
                        onChange={e => setClaimedLocation(e.target.value)} 
                        icon={<MapPin size={18} />}
                        placeholder="Where do you think you lost it?"
                        required
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input 
                            id="claimedColor" 
                            label="Color" 
                            value={claimedColor} 
                            onChange={e => setClaimedColor(e.target.value)} 
                            icon={<Palette size={18} />}
                            placeholder="e.g., Navy Blue"
                        />
                        <Input 
                            id="claimedBrand" 
                            label="Brand (if any)" 
                            value={claimedBrand} 
                            onChange={e => setClaimedBrand(e.target.value)} 
                            icon={<Tag size={18} />}
                            placeholder="e.g., Apple, Nike"
                        />
                    </div>

                    <TextArea
                        id="claimedDescription"
                        label="Identifying Marks / Description"
                        value={claimedDescription}
                        onChange={e => setClaimedDescription(e.target.value)}
                        icon={<FileText size={18} />}
                        rows={3}
                        placeholder="Describe any unique features, scratches, stickers, etc."
                        required
                    />
                </div>
            );
        case 2:
            return (
                 <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 text-center">Provide Proof of Ownership</h3>
                    <p className="text-sm text-gray-500 text-center">Your Student ID is required for verification.</p>
                    <div>
                        <label htmlFor="idCardBarcode" className="block text-sm font-semibold text-gray-700 mb-1.5">
                            Student ID Barcode
                        </label>
                        <div className="mt-1 flex gap-2">
                            <div className="relative flex-grow group">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400 group-focus-within:text-primary-500 transition-colors">
                                    <CreditCard size={18} />
                                </div>
                                <input 
                                    type="text" 
                                    id="idCardBarcode" 
                                    value={idCardBarcode} 
                                    onChange={e => setIdCardBarcode(e.target.value)} 
                                    required 
                                    className="block w-full pl-10 pr-4 py-2.5 bg-white border border-gray-300 rounded-lg text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-4 focus:ring-primary-100 focus:border-primary-500 transition-all shadow-sm sm:text-sm"
                                    placeholder="Enter or scan your ID barcode" 
                                />
                            </div>
                            {isScannerSupported && (
                                <button type="button" onClick={() => setScannerOpen(true)} className="flex-shrink-0 inline-flex items-center px-4 py-2.5 border border-gray-300 text-sm font-medium rounded-lg text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-4 focus:ring-primary-100 transition-all">
                                    <Camera size={18} className="mr-2" /> Scan
                                </button>
                            )}
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1.5">Upload Photo Proof (Optional)</label>
                        <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-lg hover:bg-gray-50 transition-colors">
                            <div className="space-y-1 text-center">
                                {imagePreview ? ( <img src={imagePreview} alt="Preview" className="mx-auto h-24 w-24 object-cover rounded-md"/> ) : ( <svg className="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 48 48" aria-hidden="true"><path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg> )}
                                <div className="flex text-sm text-gray-600">
                                    <label htmlFor="claim-file-upload" className="relative cursor-pointer bg-transparent rounded-md font-medium text-primary-600 hover:text-primary-500 focus-within:outline-none">
                                        <span>Upload a file</span>
                                        <input id="claim-file-upload" name="claim-file-upload" type="file" className="sr-only" onChange={handleImageChange} accept="image/*"/>
                                    </label>
                                    <p className="pl-1">or drag and drop</p>
                                </div>
                                <p className="text-xs text-gray-500">PNG, JPG up to 10MB</p>
                            </div>
                        </div>
                    </div>
                </div>
            );
        case 3:
            return (
                 <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 text-center">Confirm Your Details</h3>
                    <p className="text-sm text-gray-500 text-center">Please review the information below before submitting.</p>
                    <div className="p-5 bg-gray-50 rounded-xl border border-gray-200 space-y-3">
                        <div className="flex justify-between border-b border-gray-100 pb-2"><p className="font-medium text-gray-600">Location:</p><p className="text-gray-900 font-semibold text-right">{claimedLocation}</p></div>
                        <div className="flex justify-between border-b border-gray-100 pb-2"><p className="font-medium text-gray-600">Color:</p><p className="text-gray-900 font-semibold text-right">{claimedColor || 'N/A'}</p></div>
                        <div className="flex justify-between border-b border-gray-100 pb-2"><p className="font-medium text-gray-600">Brand:</p><p className="text-gray-900 font-semibold text-right">{claimedBrand || 'N/A'}</p></div>
                        <div className="flex justify-between border-b border-gray-100 pb-2"><p className="font-medium text-gray-600">Student ID:</p><p className="text-gray-900 font-semibold text-right">{idCardBarcode}</p></div>
                        <div><p className="font-medium text-gray-600">Description:</p><p className="text-gray-900 mt-1 text-sm bg-white p-2 rounded border border-gray-100">{claimedDescription}</p></div>
                        {imagePreview && (
                            <div className="pt-2">
                                <p className="font-medium text-gray-600 mb-2">Photo Proof:</p>
                                <img src={imagePreview} alt="Proof" className="rounded-lg object-cover w-24 h-24 border border-gray-200" />
                            </div>
                        )}
                    </div>
                 </div>
            );
        default: return null;
    }
  };

  return (
    <>
    <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl border border-gray-200 mb-6">
            <div className="w-16 h-16 flex-shrink-0">
                {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover rounded-lg shadow-sm" />
                ) : (
                    <div className="w-full h-full bg-gray-200 rounded-lg flex items-center justify-center">
                        <Package size={32} className="text-gray-400" />
                    </div>
                )}
            </div>
            <div>
                <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider">You are claiming:</p>
                <p className="font-bold text-lg text-gray-900">{item.name}</p>
            </div>
        </div>

        <StepIndicator currentStep={step} totalSteps={3} />
        
        <div className="min-h-[250px] py-4">
          {renderStepContent()}
        </div>

        <div className="flex justify-between items-center pt-6 border-t mt-2">
            {step > 1 ? (
                <button type="button" onClick={handlePrevStep} className="inline-flex items-center gap-2 justify-center py-2.5 px-5 border border-gray-300 shadow-sm text-sm font-medium rounded-lg text-gray-700 bg-white hover:bg-gray-50 transition-colors">
                    <ArrowLeft size={16} /> Back
                </button>
            ) : <div />}
            {step < 3 ? (
                <button type="button" onClick={handleNextStep} className="inline-flex items-center gap-2 justify-center py-2.5 px-5 border border-transparent shadow-sm text-sm font-bold rounded-lg text-white bg-primary-600 hover:bg-primary-700 transition-colors">
                    Next <ArrowRight size={16} />
                </button>
            ) : (
                <button type="submit" disabled={isLoading} className="inline-flex justify-center py-2.5 px-6 border border-transparent shadow-sm text-sm font-bold rounded-lg text-white bg-green-600 hover:bg-green-700 disabled:opacity-50 transition-colors">
                    {isLoading ? 'Submitting...' : 'Submit Claim'}
                </button>
            )}
        </div>
    </form>
    <Modal isOpen={isScannerOpen} onClose={() => setScannerOpen(false)} title="Scan ID Barcode">
        <div className="w-full h-[40vh]">
          <BarcodeScanner onScan={handleScanSuccess} onClose={() => setScannerOpen(false)} />
        </div>
    </Modal>
    </>
  );
};

export default ClaimItemForm;