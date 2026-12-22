import React from 'react';
import { Link, NavLink } from 'react-router';
import { ThemeToggle } from '../ui/ThemeToggle';
import { CountryDropdown } from '../ui/CountryDropdown';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `px-2.5 py-1.5 text-[0.9375rem] ${isActive ? 'text-ink underline decoration-2 underline-offset-8' : 'text-secondary hover:text-ink'}`;

export const Header: React.FC = () => (
  <header className="no-print border-b border-border">
    <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-2 px-4 sm:px-6">
      <Link to="/" className="shrink-0 font-display text-lg font-medium tracking-tight">Real Wage Growth</Link>
      <nav className="flex items-center" aria-label="Main">
        <NavLink to="/" className={state => `hidden sm:block ${navClass(state)}`}>Calculator</NavLink>
        <NavLink to="/about" className={navClass}>About</NavLink>
        <CountryDropdown />
        <ThemeToggle />
      </nav>
    </div>
  </header>
);
