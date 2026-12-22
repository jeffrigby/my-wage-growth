import React from 'react';
import { Link } from 'react-router';

// TODO: decode and display the shared data in the URL
export const SharedResultsPage: React.FC = () => (
  <article className="prose-page">
    <title>Shared results | Real Wage Growth</title>
    <h1>Shared results aren’t available yet</h1>
    <p className="mt-4">This link can’t be opened. You can still check your own pay in the calculator.</p>
    <Link to="/" className="btn-primary mt-6">Go to the calculator</Link>
  </article>
);
