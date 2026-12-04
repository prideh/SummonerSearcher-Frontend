import React from 'react';
import type { PasswordRequirements as PasswordRequirementsType } from './usePasswordValidation';

/**
 * Props for the PasswordRequirements component.
 */
interface PasswordRequirementsProps {
  /** An object indicating which password requirements have been met. */
  requirements: PasswordRequirementsType;
  /** Optional additional CSS classes for styling. */
  className?: string;
}

/**
 * A UI component that displays a checklist of password strength requirements.
 * It visually indicates which criteria are met (green) and which are not (red).
 */
const PasswordRequirements: React.FC<PasswordRequirementsProps> = ({ requirements, className }) => {
  return (
    <div className={`p-4 w-full md:w-64 kraken-card-elevated z-10 transition-opacity duration-300 ease-in-out ${className}`}>
      <h4 className="text-xs font-bold uppercase tracking-wider text-kraken-text mb-2.5">Password must contain:</h4>
      <ul className="text-xs space-y-1.5 font-medium">
        <li className={`flex items-center gap-2 ${requirements.minLength ? 'text-kraken-green' : 'text-rose-400'}`}>
          <span>{requirements.minLength ? '✓' : '•'}</span>
          <span>At least 8 characters</span>
        </li>
        <li className={`flex items-center gap-2 ${requirements.hasUpper ? 'text-kraken-green' : 'text-rose-400'}`}>
          <span>{requirements.hasUpper ? '✓' : '•'}</span>
          <span>An uppercase letter</span>
        </li>
        <li className={`flex items-center gap-2 ${requirements.hasLower ? 'text-kraken-green' : 'text-rose-400'}`}>
          <span>{requirements.hasLower ? '✓' : '•'}</span>
          <span>A lowercase letter</span>
        </li>
        <li className={`flex items-center gap-2 ${requirements.hasNumber ? 'text-kraken-green' : 'text-rose-400'}`}>
          <span>{requirements.hasNumber ? '✓' : '•'}</span>
          <span>A number</span>
        </li>
        <li className={`flex items-center gap-2 ${requirements.hasSpecial ? 'text-kraken-green' : 'text-rose-400'}`}>
          <span>{requirements.hasSpecial ? '✓' : '•'}</span>
          <span>A special character (!@#$...)</span>
        </li>
      </ul>
    </div>
  );
};

export default PasswordRequirements;