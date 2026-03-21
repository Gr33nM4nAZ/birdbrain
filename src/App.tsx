import { Toaster } from "@/components/ui/toaster";
import { lazy, Suspense, useEffect } from "react";
import { captureUtmParams } from "@/lib/utmTracker";
import ResearchBirdDirectory from "./pages/public/ResearchBirdDirectory";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "@/hooks/useAuth";
import { FarmProvider } from "@/hooks/useFarm";
import { PermissionProvider } from "@/hooks/usePermissions";
import { SubscriptionProvider } from "@/hooks/useSubscription";
import { UpgradePricingProvider } from "@/hooks/useUpgradePricing";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { SuperAdminRoute } from "@/components/SuperAdminRoute";
import Auth from "./pages/Auth";
import Join from "./pages/Join";
import Landing from "./pages/Landing";
import Dashboard from "./pages/Dashboard";
import Farms from "./pages/Farms";
import FarmTeam from "./pages/FarmTeam";
import Birds from "./pages/Birds";
import AddBird from "./pages/AddBird";
import BulkAddBirds from "./pages/BulkAddBirds";
import EditBird from "./pages/EditBird";
import Breeds from "./pages/Breeds";
import Flocks from "./pages/Flocks";
import Housing from "./pages/Housing";
import NestingBoxes from "./pages/NestingBoxes";
import Cartons from "./pages/Cartons";
import Incubators from "./pages/Incubators";
import IncubationBatches from "./pages/IncubationBatches";
import Brooders from "./pages/Brooders";
import ChickNursery from "./pages/ChickNursery";
import Duties from "./pages/Duties";
import DutyDetail from "./pages/DutyDetail";
import DutyCalendar from "./pages/DutyCalendar";
import DutyTemplates from "./pages/DutyTemplates";
import Expenses from "./pages/Expenses";
import Sales from "./pages/Sales";
import Presales from "./pages/Presales";
import ShareTemplates from "./pages/ShareTemplates";
import Features from "./pages/Features";
import AccountSettings from "./pages/AccountSettings";
import AcceptInvitation from "./pages/AcceptInvitation";
import PublicBirdProfile from "./pages/PublicBirdProfile";
import PublicFlockProfile from "./pages/PublicFlockProfile";
import BreedEncyclopedia from "./pages/public/BreedEncyclopedia";
import BreedDetail from "./pages/public/BreedDetail";
import IndexableBirdProfile from "./pages/public/IndexableBirdProfile";
import TipsDirectory from "./pages/public/TipsDirectory";
import TipDetail from "./pages/public/TipDetail";
import AdminPanel from "./pages/admin/AdminPanel";
import AdminReferrals from "./pages/admin/AdminReferrals";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminBreeds from "./pages/admin/AdminBreeds";
import AdminTips from "./pages/admin/AdminTips";
import AdminApplications from "./pages/admin/AdminApplications";
import AdminPricing from "./pages/admin/AdminPricing";
import AdminAuditLog from "./pages/admin/AdminAuditLog";
import Apply from "./pages/Apply";
import FoundingTesters from "./pages/FoundingTesters";
import Terms from "./pages/Terms";
import Privacy from "./pages/Privacy";
// Credits history hidden for MVP - import preserved for future use
// import CreditsHistory from "./pages/CreditsHistory";
import Notifications from "./pages/Notifications";
import ScanHandler from "./pages/ScanHandler";
import HatchRecord from "./pages/HatchRecord";
import Stations from "./pages/Stations";
// Referrals page hidden for MVP launch - import preserved for future use
// import Referrals from "./pages/Referrals";
import NotFound from "./pages/NotFound";
import { CookieConsent } from "./components/CookieConsent";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      networkMode: 'offlineFirst',
      staleTime: 5 * 60 * 1000, // 5 minutes
    },
    mutations: {
      networkMode: 'offlineFirst',
    },
  },
});

const App = () => {
  useEffect(() => { captureUtmParams(); }, []);
  return (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <TooltipProvider>
        <AuthProvider>
          <FarmProvider>
            <SubscriptionProvider>
              <UpgradePricingProvider>
                <PermissionProvider>
                  <Toaster />
                  <Sonner />
                <BrowserRouter>
                  <Routes>
                    {/* Public Routes */}
                    <Route path="/" element={<Landing />} />
                    <Route path="/encyclopedia" element={<BreedEncyclopedia />} />
                    <Route path="/breeds/:slug" element={<BreedDetail />} />
                    <Route path="/birds/:slug" element={<IndexableBirdProfile />} />
                    <Route path="/research/birds" element={<ResearchBirdDirectory />} />
                    <Route path="/tips" element={<TipsDirectory />} />
                    <Route path="/tips/:slug" element={<TipDetail />} />
                    <Route path="/auth" element={<Auth />} />
                    <Route path="/join" element={<Join />} />
                    <Route path="/apply" element={<Apply />} />
                    <Route path="/founding-testers" element={<FoundingTesters />} />
                    <Route path="/terms" element={<Terms />} />
                    <Route path="/privacy" element={<Privacy />} />
                    <Route path="/scan/:codeData" element={<ScanHandler />} />
                    
                    {/* Protected Routes */}
                    <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                    <Route path="/farms" element={<ProtectedRoute><Farms /></ProtectedRoute>} />
                    <Route path="/farm-team" element={<ProtectedRoute><FarmTeam /></ProtectedRoute>} />
                    <Route path="/birds" element={<ProtectedRoute><Birds /></ProtectedRoute>} />
                    <Route path="/birds/new" element={<ProtectedRoute><AddBird /></ProtectedRoute>} />
                    <Route path="/birds/bulk-add" element={<ProtectedRoute><BulkAddBirds /></ProtectedRoute>} />
                    <Route path="/birds/:id/edit" element={<ProtectedRoute><EditBird /></ProtectedRoute>} />
                    <Route path="/breeds" element={<ProtectedRoute><Breeds /></ProtectedRoute>} />
                    <Route path="/flocks" element={<ProtectedRoute><Flocks /></ProtectedRoute>} />
                    <Route path="/housing" element={<ProtectedRoute><Housing /></ProtectedRoute>} />
                    <Route path="/nesting-boxes" element={<ProtectedRoute><NestingBoxes /></ProtectedRoute>} />
                    <Route path="/cartons" element={<ProtectedRoute><Cartons /></ProtectedRoute>} />
                    <Route path="/incubators" element={<ProtectedRoute><Incubators /></ProtectedRoute>} />
                    <Route path="/incubation-batches" element={<ProtectedRoute><IncubationBatches /></ProtectedRoute>} />
                    <Route path="/hatch-check/:batchId" element={<ProtectedRoute><HatchRecord /></ProtectedRoute>} />
                    <Route path="/brooders" element={<ProtectedRoute><Brooders /></ProtectedRoute>} />
                    <Route path="/chick-nursery" element={<ProtectedRoute><ChickNursery /></ProtectedRoute>} />
                    <Route path="/duties" element={<ProtectedRoute><Duties /></ProtectedRoute>} />
                    <Route path="/duties/:id" element={<ProtectedRoute><DutyDetail /></ProtectedRoute>} />
                    <Route path="/duty-calendar" element={<ProtectedRoute><DutyCalendar /></ProtectedRoute>} />
                    <Route path="/duty-templates" element={<ProtectedRoute><DutyTemplates /></ProtectedRoute>} />
                    <Route path="/expenses" element={<ProtectedRoute><Expenses /></ProtectedRoute>} />
                    <Route path="/stations" element={<ProtectedRoute><Stations /></ProtectedRoute>} />
                    <Route path="/sales" element={<ProtectedRoute><Sales /></ProtectedRoute>} />
                    <Route path="/presales" element={<ProtectedRoute><Presales /></ProtectedRoute>} />
                    <Route path="/share-templates" element={<ProtectedRoute><ShareTemplates /></ProtectedRoute>} />
                    {/* Features page hidden for MVP launch - credit system under legal review */}
                    <Route path="/features" element={<ProtectedRoute><Features /></ProtectedRoute>} />
                    <Route path="/account" element={<ProtectedRoute><AccountSettings /></ProtectedRoute>} />
                    {/* Credits route hidden for MVP - keep tracking active in backend */}
                    {/* <Route path="/credits" element={<ProtectedRoute><CreditsHistory /></ProtectedRoute>} */}
                    <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
                    {/* Referrals route hidden for MVP launch */}
                    {/* <Route path="/referrals" element={<ProtectedRoute><Referrals /></ProtectedRoute>} */}
                    
                    {/* Admin Routes */}
                    <Route path="/admin" element={<SuperAdminRoute><AdminPanel /></SuperAdminRoute>} />
                    <Route path="/admin/referrals" element={<SuperAdminRoute><AdminReferrals /></SuperAdminRoute>} />
                    <Route path="/admin/users" element={<SuperAdminRoute><AdminUsers /></SuperAdminRoute>} />
                    <Route path="/admin/breeds" element={<SuperAdminRoute><AdminBreeds /></SuperAdminRoute>} />
                    <Route path="/admin/tips" element={<SuperAdminRoute><AdminTips /></SuperAdminRoute>} />
                    <Route path="/admin/applications" element={<SuperAdminRoute><AdminApplications /></SuperAdminRoute>} />
                    <Route path="/admin/pricing" element={<SuperAdminRoute><AdminPricing /></SuperAdminRoute>} />
                    <Route path="/admin/audit-log" element={<SuperAdminRoute><AdminAuditLog /></SuperAdminRoute>} />
                    
                    <Route path="/invite/:token" element={<AcceptInvitation />} />
                    <Route path="/share/bird/:token" element={<PublicBirdProfile />} />
                    <Route path="/share/flock/:token" element={<PublicFlockProfile />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                  <CookieConsent />
                </BrowserRouter>
                </PermissionProvider>
              </UpgradePricingProvider>
            </SubscriptionProvider>
          </FarmProvider>
        </AuthProvider>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
  );
};

export default App;
