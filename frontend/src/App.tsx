import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useLayoutEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import WebPushNotifications from "./components/WebPushNotifications";
import { getRole } from "@/lib/auth";

function ScrollToTop() {
  const { pathname } = useLocation();
  // Prevent the browser from restoring scroll position on refresh/back,
  // which can cause a visible "jump" after first paint.
  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  // Scroll before paint to avoid flicker.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
import Home from "./pages/Home";
import Products from "./pages/Products";
import ProductDetail from "./pages/ProductDetail";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import Account from "./pages/Account";
import SettingsPage from "./pages/Settings";
import CustomerSupport from "./pages/CustomerSupport";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Admin from "./pages/Admin";
import AdminLanderAssets from "./pages/AdminLanderAssets";
import AdminProducts from "./pages/AdminProducts";
import AdminOrders from "./pages/AdminOrders";
import AdminSupport from "./pages/AdminSupport";
import AdminSettings from "./pages/AdminSettings";
import AdminBlogs from "./pages/AdminBlogs";
import AdminAboutUs from "./pages/AdminAboutUs";
import AdminGallery from "./pages/AdminGallery";
import Blog from "./pages/Blog";
import PageView from "./pages/PageView";
import OrderTracking from "./pages/OrderTracking";
import TrackOrder from "./pages/TrackOrder";
import NotFound from "./pages/NotFound";
import AccountDeletion from "./pages/AccountDeletion";

const queryClient = new QueryClient();

const UserOnly = ({ children }: { children: JSX.Element }) => {
  const role = getRole();
  if (role === "admin") {
    return <Navigate to="/admin" replace />;
  }
  return children;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <WebPushNotifications />
      <BrowserRouter>
        <ScrollToTop />
        <Layout>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/products" element={<Products />} />
            <Route path="/product/:id" element={<ProductDetail />} />
            <Route path="/cart" element={<UserOnly><Cart /></UserOnly>} />
            <Route path="/checkout" element={<UserOnly><Checkout /></UserOnly>} />
            <Route path="/account" element={<UserOnly><Account /></UserOnly>} />
            <Route path="/settings" element={<UserOnly><SettingsPage /></UserOnly>} />
            <Route path="/customer-support" element={<CustomerSupport />} />
            <Route path="/wishlist" element={<UserOnly><Navigate to="/account?tab=wishlist" replace /></UserOnly>} />
            <Route path="/orders" element={<UserOnly><Navigate to="/account?tab=orders" replace /></UserOnly>} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/lander-assets" element={<AdminLanderAssets />} />
          <Route path="/admin/products" element={<AdminProducts />} />
          <Route path="/admin/orders" element={<AdminOrders />} />
          <Route path="/admin/support" element={<AdminSupport />} />
          <Route path="/admin/settings" element={<AdminSettings />} />
          <Route path="/admin/blogs" element={<AdminBlogs />} />
          <Route path="/admin/about-us" element={<AdminAboutUs />} />
          <Route path="/admin/gallery" element={<AdminGallery />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/pages/:slug" element={<PageView />} />
          <Route path="/order/:id" element={<OrderTracking />} />
          <Route path="/track-order" element={<TrackOrder />} />
          <Route path="/account-deletion" element={<AccountDeletion />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
