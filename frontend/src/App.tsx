import { Provider } from 'react-redux';
import { BrowserRouter as Router, Routes, Route } from 'react-router';
import { Toaster } from 'react-hot-toast';
import { store } from './store';
import { ThemeProvider } from './contexts/ThemeContext';
import { CPIDataProvider } from './components/providers/CPIDataProvider';
import { MainLayout } from './components/layout/MainLayout';
import { CalculatorPage } from './pages/CalculatorPage';
import { LandingPage } from './pages/LandingPage';
import { AboutPage } from './pages/AboutPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PreTaxHelpPage } from './pages/PreTaxHelpPage';

function App() {
  return (
    <Provider store={store}>
      <ThemeProvider>
        <CPIDataProvider>
          <Router>
            <MainLayout>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/calculator" element={<CalculatorPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/help/pre-tax" element={<PreTaxHelpPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </MainLayout>
          </Router>
          <Toaster 
            position="top-center"
            toastOptions={{
              duration: 4000,
              style: {
                background: 'var(--surface)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border)',
                borderRadius: '6px',
              },
              success: {
                iconTheme: {
                  primary: 'var(--positive)',
                  secondary: 'var(--surface)',
                },
              },
              error: {
                iconTheme: {
                  primary: 'var(--error)',
                  secondary: 'var(--surface)',
                },
              },
            }}
          />
        </CPIDataProvider>
      </ThemeProvider>
    </Provider>
  );
}

export default App;