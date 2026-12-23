import React, { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router';
import { Header } from './Header';
import { Footer } from './Footer';

export const MainLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // The landing page lays out its own full-width sections
  const { pathname } = useLocation();
  const isLanding = pathname === '/';
  const isBackOrForward = useNavigationType() === 'POP';

  // A new page opens at its top. Back and forward return to where the visitor was.
  useEffect(() => {
    if (!isBackOrForward) window.scrollTo(0, 0);
  }, [pathname, isBackOrForward]);

  return (
    <div className="flex min-h-screen flex-col">
      <Header wide={isLanding} />
      <main className={isLanding ? 'flex-1' : 'mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-10'}>{children}</main>
      <Footer wide={isLanding} />
    </div>
  );
};
