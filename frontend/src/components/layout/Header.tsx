import React from 'react';
import { Link, NavLink } from 'react-router';
import { ThemeToggle } from '../ui/ThemeToggle';
import { CountryDropdown } from '../ui/CountryDropdown';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `px-1.5 py-1.5 sm:px-2.5 text-[0.9375rem] ${isActive ? 'text-ink underline decoration-2 underline-offset-8' : 'text-secondary hover:text-ink'}`;

export const Header: React.FC<{ wide?: boolean }> = ({ wide = false }) => (
  <header className="no-print">
    <div className={`mx-auto flex h-16 items-center justify-between gap-2 px-4 sm:px-6 ${wide ? 'max-w-[90rem] lg:px-10' : 'max-w-4xl'}`}>
      <Link to="/" className="shrink-0 font-display text-base font-bold max-[359px]:text-sm sm:text-lg">Real Wage Growth</Link>
      <nav className="flex items-center" aria-label="Main">
        <NavLink to="/calculator" className={navClass}>Calculator</NavLink>
        <NavLink to="/about" className={state => `hidden sm:block ${navClass(state)}`}>About</NavLink>
        <CountryDropdown />
        <ThemeToggle />
      </nav>
    </div>
  </header>
);
