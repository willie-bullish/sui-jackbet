import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  WalletProvider,
  SuiClientProvider,
  createNetworkConfig,
} from "@mysten/dapp-kit";
import { getFullnodeUrl } from "@mysten/sui/client";
import { Toaster } from 'react-hot-toast';
import { lazy, Suspense } from "react";
// import Registration from "./pages/Registration";
// import Dashboard from "./pages/Dashboard";
// import TwitterCallback from "./pages/TwitterCallback";
// import TelegramLogin from './pages/TelegramLogin';
// import Admin from './pages/Admin';
const Registration = lazy(() => import("./pages/Registration"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const TwitterCallback = lazy(() => import("./pages/TwitterCallback"));
const TelegramLogin = lazy(() => import("./pages/TelegramLogin"));
const Admin = lazy(() => import("./pages/Admin"));
import BottomBannerAd from './components/BannerAd';
import AnimatedBackground from './components/AnimatedBackground';
import { useWalletPersistence } from "./hooks/useWalletPersistence";

const queryClient = new QueryClient();
const { networkConfig } = createNetworkConfig({
  devnet: { url: getFullnodeUrl("devnet") },
});

function AppContent() {
  useWalletPersistence();
  
  return (
    <BrowserRouter>
      <div className="flex flex-col min-h-screen bg-betting-darker">
        <AnimatedBackground />
        <div className="flex-grow relative z-10">
          <Suspense fallback={<div>Loading...</div>}>
            <Routes>
              <Route path="/" element={<Registration />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/auth/twitter/callback" element={<TwitterCallback />} />
              <Route path="/telegram-login" element={<TelegramLogin />} />
            </Routes>
          </Suspense>
        </div>
        <BottomBannerAd />
      </div>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SuiClientProvider networks={networkConfig} defaultNetwork="devnet">
        <WalletProvider>
          <AppContent />
          <Toaster 
            position="top-right"
            toastOptions={{
              duration: 3000,
              style: {
                background: '#1A1F2E',
                color: '#fff',
                border: '1px solid #2A3042',
                borderRadius: '12px',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              },
              success: {
                iconTheme: {
                  primary: '#10b981',
                  secondary: '#fff',
                },
              },
              error: {
                iconTheme: {
                  primary: '#ef4444',
                  secondary: '#fff',
                },
              },
            }}
          />
        </WalletProvider>
      </SuiClientProvider>
    </QueryClientProvider>
  );
}
