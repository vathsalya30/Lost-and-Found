import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  icon?: React.ReactNode;
  error?: string;
  containerClassName?: string;
}

export const Input: React.FC<InputProps> = ({ label, icon, error, className = '', containerClassName = '', ...props }) => (
  <div className={`w-full ${containerClassName}`}>
    {label && <label htmlFor={props.id} className="block text-sm font-semibold text-gray-700 mb-1.5">{label}</label>}
    <div className="relative group">
      {icon && (
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400 group-focus-within:text-primary-500 transition-colors">
          {icon}
        </div>
      )}
      <input
        className={`block w-full ${icon ? 'pl-10' : 'pl-4'} pr-4 py-2.5 bg-white border ${error ? 'border-red-500 focus:ring-red-200' : 'border-gray-300 focus:ring-primary-100'} rounded-lg text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-4 focus:border-primary-500 transition-all shadow-sm sm:text-sm ${className}`}
        {...props}
      />
    </div>
    {error && <p className="mt-1 text-xs text-red-500 animate-fade-in">{error}</p>}
  </div>
);

interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  icon?: React.ReactNode;
  error?: string;
  containerClassName?: string;
}

export const TextArea: React.FC<TextAreaProps> = ({ label, icon, error, className = '', containerClassName = '', ...props }) => (
  <div className={`w-full ${containerClassName}`}>
    {label && <label htmlFor={props.id} className="block text-sm font-semibold text-gray-700 mb-1.5">{label}</label>}
    <div className="relative group">
      {icon && (
        <div className="absolute top-3 left-0 pl-3 flex items-center pointer-events-none text-gray-400 group-focus-within:text-primary-500 transition-colors">
          {icon}
        </div>
      )}
      <textarea
        className={`block w-full ${icon ? 'pl-10' : 'pl-4'} pr-4 py-2.5 bg-white border ${error ? 'border-red-500 focus:ring-red-200' : 'border-gray-300 focus:ring-primary-100'} rounded-lg text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-4 focus:border-primary-500 transition-all shadow-sm sm:text-sm resize-none ${className}`}
        {...props}
      />
    </div>
    {error && <p className="mt-1 text-xs text-red-500 animate-fade-in">{error}</p>}
  </div>
);

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  icon?: React.ReactNode;
  options: { value: string; label: string }[];
  error?: string;
  containerClassName?: string;
}

export const Select: React.FC<SelectProps> = ({ label, icon, options, error, className = '', containerClassName = '', ...props }) => (
  <div className={`w-full ${containerClassName}`}>
    {label && <label htmlFor={props.id} className="block text-sm font-semibold text-gray-700 mb-1.5">{label}</label>}
    <div className="relative group">
      {icon && (
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400 group-focus-within:text-primary-500 transition-colors">
          {icon}
        </div>
      )}
      <select
        className={`block w-full ${icon ? 'pl-10' : 'pl-4'} pr-10 py-2.5 bg-white border ${error ? 'border-red-500 focus:ring-red-200' : 'border-gray-300 focus:ring-primary-100'} rounded-lg text-gray-900 focus:outline-none focus:ring-4 focus:border-primary-500 transition-all shadow-sm sm:text-sm appearance-none ${className}`}
        {...props}
      >
        {options.map(opt => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
       <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-500">
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
      </div>
    </div>
    {error && <p className="mt-1 text-xs text-red-500 animate-fade-in">{error}</p>}
  </div>
);
