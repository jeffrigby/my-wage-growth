import React from 'react';
import { Link } from 'react-router';

export const Footer: React.FC<{ wide?: boolean }> = ({ wide = false }) => (
  <footer className={wide ? '' : 'mt-10 border-t border-border'}>
    <p className={`mx-auto px-4 py-6 text-sm text-muted sm:px-6 ${wide ? 'max-w-[90rem] lg:px-10' : 'max-w-4xl'}`}>
      Your pay stays in this browser. Prices come from official statistics. The results are estimates, not financial advice.{' '}
      <Link to="/about" className="underline underline-offset-4 hover:text-ink">How it works</Link>
    </p>
  </footer>
);
