import React from 'react';
import { WageAnswer } from '../components/calculator/WageAnswer';
import { WageEntriesTable } from '../components/calculator/WageEntriesTable';
import { WageEntryModal } from '../components/calculator/WageEntryModal';

export const CalculatorPage: React.FC = () => (
  <>
    <title>Calculator | Real Wage Growth</title>
    <div className="space-y-14">
      <WageAnswer />
      <WageEntriesTable />
    </div>
    <WageEntryModal />
  </>
);
