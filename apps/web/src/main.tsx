import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { AdminLayout } from './components/AdminLayout';
import { DialogHost } from './components/ui/Dialog';
import { ErrorNotice } from './components/ui/Status';
import './index.css';
import { BuilderPage } from './pages/BuilderPage';
import { DoctorsPage } from './pages/DoctorsPage';
import { FormsListPage } from './pages/FormsListPage';
import { LoginPage } from './pages/LoginPage';
import { PublicFormPage } from './pages/PublicFormPage';
import { ResponseDetailPage } from './pages/ResponseDetailPage';
import { ResponsesPage } from './pages/ResponsesPage';

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/admin/forms" replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/f/:slug" element={<PublicFormPage />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="forms" replace />} />
            <Route path="forms" element={<FormsListPage />} />
            <Route path="templates" element={<FormsListPage scope="templates" />} />
            <Route path="doctor-forms" element={<FormsListPage scope="doctors" />} />
            <Route path="doctors" element={<DoctorsPage />} />
            <Route path="forms/:id/edit" element={<BuilderPage />} />
            <Route path="forms/:id/responses" element={<ResponsesPage />} />
            <Route path="forms/:id/responses/:sid" element={<ResponseDetailPage />} />
          </Route>
          <Route path="*" element={<main><h1 className="sr-only">Page not found</h1><ErrorNotice error={null}>Page not found.</ErrorNotice></main>} />
        </Routes>
      </BrowserRouter>
      <DialogHost />
    </QueryClientProvider>
  </StrictMode>,
);
