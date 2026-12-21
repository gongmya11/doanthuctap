import { createBrowserRouter } from 'react-router-dom';
import { SteelPickleballHome } from '@/modules/pickleball/pages/SteelPickleballHome';
import { LoginPage } from '@/modules/auth/pages/LoginPage';
import { RegisterPage } from '@/modules/auth/pages/RegisterPage';
import { CheckoutPage } from '@/modules/store/pages/CheckoutPage';
import { AccountPage } from '@/modules/account/pages/AccountPage';
import { AdminDashboardPage } from '@/modules/admin/pages/AdminDashboardPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <SteelPickleballHome />,
  },
  {
    path: '/courts',
    element: <SteelPickleballHome />,
  },
  {
    path: '/checkout',
    element: <CheckoutPage />,
  },
  {
    path: '/cart',
    element: <CheckoutPage />,
  },
  {
    path: '/account',
    element: <AccountPage />,
  },
  {
    path: '/profile',
    element: <AccountPage />,
  },
  {
    path: '/admin',
    element: <AdminDashboardPage />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/register',
    element: <RegisterPage />,
  },
]);
