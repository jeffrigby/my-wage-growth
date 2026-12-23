import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { DropdownMenu } from 'radix-ui';
import { useAppSelector, useAppDispatch } from '../../store';
import { setCountry } from '../../store/slices/wageEntriesSlice';
import { COUNTRIES } from '../../constants';
import { Icon } from './Icon';
import type { Country } from '../../types';

export const CountryDropdown: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const dispatch = useAppDispatch();

  const currentCountry = useAppSelector(state => state.wageEntries.country);
  const countryInfo = COUNTRIES[currentCountry];

  const handleCountrySelect = (code: string) => {
    if (code === currentCountry) return;
    const country = code as Country;
    dispatch(setCountry({ country, currency: COUNTRIES[country].currency }));
  };

  return (
    <DropdownMenu.Root open={isOpen} onOpenChange={setIsOpen} modal={false}>
      <DropdownMenu.Trigger
        className="flex items-center gap-1.5 px-2 py-1.5 sm:gap-2 sm:px-3 rounded-md hover:bg-subtle transition-colors text-sm"
        aria-label="Select country"
      >
        <span>{countryInfo.flag}</span>
        <span className="font-medium text-secondary max-[359px]:hidden">{countryInfo.currencySymbol}</span>
        <Icon name="chevron" size={14} className={`text-muted transition-transform max-[359px]:hidden ${isOpen ? 'rotate-180' : ''}`} />
      </DropdownMenu.Trigger>

      <AnimatePresence>
        {isOpen && (
          <DropdownMenu.Portal forceMount>
            <DropdownMenu.Content forceMount asChild align="end" sideOffset={4}>
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
                className="z-50 w-48 max-w-[calc(100vw-2rem)] overflow-hidden rounded-md border border-border bg-surface py-1 shadow-(--shadow) outline-none"
              >
                <DropdownMenu.RadioGroup value={currentCountry} onValueChange={handleCountrySelect}>
                  {Object.entries(COUNTRIES).map(([code, country]) => (
                    <DropdownMenu.RadioItem
                      key={code}
                      value={code}
                      textValue={country.name}
                      className={`flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-sm -outline-offset-2 transition-colors data-highlighted:bg-subtle ${
                        code === currentCountry
                          ? 'text-primary bg-primary-light'
                          : 'text-secondary'
                      }`}
                    >
                      <span>{country.flag}</span>
                      <span className="flex-1 text-left">{country.name}</span>
                      <span className="text-muted">{country.currencySymbol}</span>
                    </DropdownMenu.RadioItem>
                  ))}
                </DropdownMenu.RadioGroup>
              </motion.div>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        )}
      </AnimatePresence>
    </DropdownMenu.Root>
  );
};
