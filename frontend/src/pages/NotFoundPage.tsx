import React from 'react';
import { Link } from 'react-router';

export const NotFoundPage: React.FC = () => (
  <article className="prose-page">
    <title>Page not found | Real Wage Growth</title>
    <h1>There’s no page here</h1>
    <p className="mt-4">The link may be old or mistyped. The calculator is still where it was.</p>
    <Link to="/calculator" className="btn-primary mt-6">Go to the calculator</Link>
  </article>
);
