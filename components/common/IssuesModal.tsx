
import React, { useState, useContext } from 'react';
import Modal from './Modal';
import { AlertTriangle, ShieldAlert, ChevronLeft, HelpCircle, Package, Info } from 'lucide-react';
import { Item, IssueType, Claim, ClaimStatus } from '../../types';
import { api } from '../../services/api';
import { AuthContext, ToastContext } from '../../App';
import { TextArea } from './FormElements';

interface IssuesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  item: Item;
  claim: Claim;
}

const IssueOption: React.FC<{ icon: React.ReactNode; title: string; description: string; onClick: () => void; }> = 
({ icon, title, description, onClick }) => (
    <button
        onClick={onClick}
        className="w-full text-left p-4 rounded-lg flex items-start gap-4 transition-colors hover:bg-gray-100"
    >
        <div className="flex-shrink-0 mt-1 text-primary-600">{icon}</div>
        <div>
            <h4 className="font-semibold text-gray-800">{title}</h4>
            <p className="text-sm text-gray-500">{description}</p>
        </div>
    </button>
);

const IssuesModal: React.FC<IssuesModalProps> = ({ isOpen, onClose, item, claim, onSuccess }) => {
    const [view, setView] = useState<'selection' | 'form'>('selection');
    const [selectedIssue, setSelectedIssue] = useState<IssueType | null>(null);
    const [queryText, setQueryText] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const auth = useContext(AuthContext);
    const toast = useContext(ToastContext);

    const handleSelectIssue = (issueType: IssueType) => {
        setSelectedIssue(issueType);
        setView('form');
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!auth?.user || !selectedIssue || !item) {
            toast?.showToast('An error occurred. Please try again.', 'error');
            return;
        }
        if (queryText.trim().length < 10) {
            toast?.showToast('Please provide a more detailed description (min 10 characters).', 'error');
            return;
        }

        setIsLoading(true);
        try {
            await api.submitIssueReport(item, auth.user, selectedIssue, queryText, claim.id);
            onSuccess();
        } catch (error) {
            toast?.showToast('Failed to submit report. Please try again.', 'error');
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleClose = () => {
        // Reset state on close
        setView('selection');
        setSelectedIssue(null);
        setQueryText('');
        onClose();
    }

    const renderSelectionView = () => {
        const isMyClaim = auth.user?.id === claim.claimedById;
        const isRejected = claim.status === ClaimStatus.REJECTED;
        let content;

        if (isMyClaim && isRejected) {
            // SCENARIO 1: My claim was rejected.
            content = (
                <>
                    <p className="text-sm text-gray-600 pb-2">We're sorry your claim for <strong>{item.name}</strong> was rejected. How can we help?</p>
                    <IssueOption
                        icon={<ShieldAlert size={24} />}
                        title="Appeal the decision"
                        description="Request a second review from an admin. Please provide additional proof or details."
                        onClick={() => handleSelectIssue(IssueType.REJECTION_APPEAL)}
                    />
                    <IssueOption
                        icon={<HelpCircle size={24} />}
                        title="Other issue"
                        description="If you have a different concern about this claim or item, please describe it."
                        onClick={() => handleSelectIssue(IssueType.OTHER)}
                    />
                </>
            );
        } else if (isMyClaim) {
            // SCENARIO 2: My claim was approved, but I have an issue (e.g., item damaged upon collection).
            content = (
                 <>
                    <p className="text-sm text-gray-600 pb-2">What issue are you having with your claim for <strong>{item.name}</strong>?</p>
                     <IssueOption
                        icon={<AlertTriangle size={24} />}
                        title="The collected item is damaged"
                        description="Report if the item you picked up was not in the condition described."
                        onClick={() => handleSelectIssue(IssueType.ITEM_DAMAGED)}
                    />
                    <IssueOption
                        icon={<HelpCircle size={24} />}
                        title="Other issue"
                        description="If you have a different concern, please describe it here."
                        onClick={() => handleSelectIssue(IssueType.OTHER)}
                    />
                </>
            );
        } else {
            // SCENARIO 3: I am not the claimer, and I think the claim is wrong.
            content = (
                <>
                    <p className="text-sm text-gray-600 pb-2">What issue are you reporting for the item: <strong>{item.name}</strong>?</p>
                    <IssueOption
                        icon={<ShieldAlert size={24} />}
                        title="This item was wrongly claimed"
                        description="Report if you believe you are the true owner and someone else has incorrectly claimed this item."
                        onClick={() => handleSelectIssue(IssueType.WRONG_CLAIM)}
                    />
                    <IssueOption
                        icon={<HelpCircle size={24} />}
                        title="Other issue"
                        description="If you have a different concern about this item or claim, please describe it."
                        onClick={() => handleSelectIssue(IssueType.OTHER)}
                    />
                </>
            );
        }
        
        return <div className="space-y-2">{content}</div>;
    };


    const renderFormView = () => (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex items-center gap-2 border-b border-gray-100 pb-4">
                <button type="button" onClick={() => setView('selection')} className="p-1 rounded-full hover:bg-gray-100 transition-colors">
                    <ChevronLeft size={20} className="text-gray-600" />
                </button>
                <h3 className="text-lg font-bold text-gray-800">{selectedIssue}</h3>
            </div>

            {/* Context Card */}
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 flex gap-4 items-start">
                <div className="h-16 w-16 flex-shrink-0 bg-white rounded-lg border border-gray-100 overflow-hidden">
                     {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                            <Package size={24} />
                        </div>
                    )}
                </div>
                <div>
                    <p className="font-bold text-gray-900">{item.name}</p>
                    <div className="flex items-center gap-2 mt-1 text-xs">
                        <span className={`px-2 py-0.5 rounded-full font-medium ${
                            claim.status === ClaimStatus.APPROVED ? 'bg-green-100 text-green-700' :
                            claim.status === ClaimStatus.REJECTED ? 'bg-red-100 text-red-700' :
                            'bg-yellow-100 text-yellow-700'
                        }`}>
                            Claim: {claim.status}
                        </span>
                    </div>
                </div>
            </div>

            <div className="space-y-4">
                <div className="bg-blue-50 text-blue-800 p-3 rounded-lg text-sm flex gap-2 items-start">
                    <Info size={16} className="mt-0.5 flex-shrink-0" />
                    <p>Please provide as much detail as possible to help the admin resolve this issue quickly.</p>
                </div>

                <TextArea
                    id="issue-query"
                    label="Description of the Issue"
                    value={queryText}
                    onChange={e => setQueryText(e.target.value)}
                    rows={6}
                    required
                    placeholder="E.g., I have proof that this item belongs to me..."
                    className="text-base"
                />
            </div>

            <div className="flex justify-end pt-2">
                 <button type="submit" disabled={isLoading} className="w-full sm:w-auto inline-flex justify-center py-2.5 px-6 border border-transparent shadow-md text-sm font-bold rounded-xl text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 transition-transform active:scale-95">
                    {isLoading ? 'Submitting Report...' : 'Submit Report'}
                </button>
            </div>
        </form>
    );

    return (
        <Modal isOpen={isOpen} onClose={handleClose} title="Report an Issue" size="lg">
            {view === 'selection' ? renderSelectionView() : renderFormView()}
        </Modal>
    );
};

export default IssuesModal;
