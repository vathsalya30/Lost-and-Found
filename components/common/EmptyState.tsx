import React from 'react';

// SVG Illustrations
const SearchingIllustration = () => (
    <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M118.5 129.5C128.833 125.667 137.5 116.8 137.5 105C137.5 88.4315 124.069 75 107.5 75C90.9315 75 77.5 88.4315 77.5 105C77.5 121.569 90.9315 135 107.5 135C110.5 135 113.333 134.5 116 133.667" stroke="currentColor" strokeWidth="6" strokeLinecap="round"/>
        <path d="M132.5 140L152.5 160" stroke="currentColor" strokeWidth="6" strokeLinecap="round"/>
        <path d="M94 75C94 62.8443 89.9577 51.5663 82.5 44.5" stroke="currentColor" strokeWidth="6" strokeLinecap="round"/>
        <path d="M62.5 44.5C69.7617 51.5833 74 62.6222 74 75V91.5C74 96.1944 70.1944 100 65.5 100H57.5C52.8056 100 49 96.1944 49 91.5V79C49 71.268 42.732 65 35 65" stroke="currentColor" strokeWidth="6" strokeLinecap="round"/>
    </svg>
);

const NoClaimsIllustration = () => (
    <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="55" y="45" width="90" height="110" rx="8" stroke="currentColor" strokeWidth="6"/>
        <line x1="70" y1="75" x2="130" y2="75" stroke="currentColor" strokeWidth="6" strokeLinecap="round"/>
        <line x1="70" y1="95" x2="130" y2="95" stroke="currentColor" strokeWidth="6" strokeLinecap="round"/>
        <line x1="70" y1="115" x2="100" y2="115" stroke="currentColor" strokeWidth="6" strokeLinecap="round"/>
        <path d="M88 35C88 31.6863 90.6863 29 94 29H106C109.314 29 112 31.6863 112 35V45H88V35Z" stroke="currentColor" strokeWidth="6"/>
        <path d="M115 135C115 126.716 121.716 120 130 120C138.284 120 145 126.716 145 135C145 140.521 141.562 145.293 136.8 147.4L130 160L123.2 147.4C118.438 145.293 115 140.521 115 135Z" fill="currentColor" fillOpacity="0.1"/>
        <path d="M130 148V149" stroke="currentColor" strokeWidth="6" strokeLinecap="round"/>
        <path d="M130 139C132.428 139 135.222 137.403 136 135C135.222 132.597 132.428 131 130 131C127.572 131 124.778 132.597 124 135C124.778 137.403 127.572 139 130 139Z" stroke="currentColor" strokeWidth="6" strokeLinecap="round"/>
    </svg>
);

const NoItemsIllustration = () => (
    <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M40 75L100 105L160 75" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M100 105V155" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M155 134.641V65.359C155 62.4776 153.111 59.9451 150.444 58.8206L105.444 38.8206C102.111 37.4201 97.8888 37.4201 94.5555 38.8206L49.5555 58.8206C46.8888 59.9451 45 62.4776 45 65.359V134.641C45 137.522 46.8888 140.055 49.5555 141.179L94.5555 161.179C97.8888 162.58 102.111 162.58 105.444 161.179L150.444 141.179C153.111 140.055 155 137.522 155 134.641Z" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M160 75L120 55" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M40 75L80 55" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
);

const NoMessagesIllustration = () => (
    <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M155 45L45 85L85 105L105 155L155 45Z" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M85 105L125 65" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
);


export const Illustrations = {
  Searching: SearchingIllustration,
  NoClaims: NoClaimsIllustration,
  NoItems: NoItemsIllustration,
  NoMessages: NoMessagesIllustration,
};

interface EmptyStateProps {
  Illustration: React.FC;
  title: string;
  description: string;
}

const EmptyState: React.FC<EmptyStateProps> = ({ Illustration, title, description }) => {
  return (
    <div className="text-center py-10 text-gray-500">
      <div className="w-48 h-48 mx-auto mb-4 text-gray-300">
        <Illustration />
      </div>
      <h3 className="text-lg font-semibold text-gray-700">{title}</h3>
      <p className="mt-1">{description}</p>
    </div>
  );
};

export default EmptyState;