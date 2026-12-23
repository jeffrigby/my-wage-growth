import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAppSelector, useAppDispatch } from '../../store';
import { setCountry } from '../../store/slices/wageEntriesSlice';
import { COUNTRIES } from '../../constants';
import { Icon } from './Icon';
import type { Country } from '../../types';

export const CountryDropdown: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const dispatch = useAppDispatch();

  const currentCountry = useAppSelector(state => state.wageEntries.country);
  const countryInfo = COUNTRIES[currentCountry];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (isOpen) e.stopPropagation();
      setIsOpen(false);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setIsOpen(!isOpen);
    }
  };

  const handleCountrySelect = (countryCode: Country) => {
    if (countryCode === currentCountry) {
      setIsOpen(false);
      return;
    }

    const newCountryInfo = COUNTRIES[countryCode];
    dispatch(setCountry({
      country: countryCode,
      currency: newCountryInfo.currency
    }));
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        onKeyDown={handleKeyDown}
        className="flex items-center gap-1.5 px-2 py-1.5 sm:gap-2 sm:px-3 rounded-md hover:bg-subtle transition-colors text-sm"
        aria-label="Select country"
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <span>{countryInfo.flag}</span>
        <span className="font-medium text-secondary max-[359px]:hidden">{countryInfo.currencySymbol}</span>
        <Icon name="chevron" size={14} className={`text-muted transition-transform max-[359px]:hidden ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 mt-1 w-48 max-w-[calc(100vw-2rem)] rounded-md border border-border bg-surface shadow-(--shadow) overflow-hidden z-50"
          >
            <div className="py-1">
              {Object.entries(COUNTRIES).map(([code, country]) => (
                <button
                  key={code}
                  onClick={() => handleCountrySelect(code as Country)}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-subtle transition-colors ${
                    code === currentCountry
                      ? 'text-primary bg-primary-light'
                      : 'text-secondary'
                  }`}
                >
                  <span>{country.flag}</span>
                  <span className="flex-1 text-left">{country.name}</span>
                  <span className="text-muted">{country.currencySymbol}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
