import { RouterProvider } from "react-router";
import { router } from "./routes";
import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { AIProviderProvider } from "./context/AIProviderContext";
import { AuthProvider } from "./context/AuthContext";
import { HowItWorksProvider } from "./context/HowItWorksContext";
import { OrganizationProvider } from "./context/OrganizationContext";
import { SidebarMenuProvider } from "./context/SidebarMenuContext";
import { ThemeProvider } from "./context/ThemeContext";
import AppearanceDrawer from "./components/settings/AppearanceDrawer";
import { SidebarProvider } from "./context/SidebarContext";
import { ClientFieldsProvider } from "./context/ClientFieldsContext";
import { FieldRegistryProvider } from "./context/FieldRegistryContext";
import { ProcessTemplateProvider } from "./context/ProcessTemplateContext";
import { InvoiceProvider } from "./context/InvoiceContext";
import { Toaster } from "sonner";
import { ErrorBoundary } from "./components/ErrorBoundary";
import LinkPaymentHost from "./components/payments/LinkPaymentDrawer";
import ClaimsBridge from "./components/claims/ClaimsBridge";
import { ensureNavodyaDemoData } from "../lib/navodyaDemoSeed";

ensureNavodyaDemoData();

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <SidebarProvider>
            <OrganizationProvider>
              <SidebarMenuProvider>
                <HowItWorksProvider>
                  <AIProviderProvider>
                    <FieldRegistryProvider>
                      <ProcessTemplateProvider>
                        <ClientFieldsProvider>
                          <InvoiceProvider>
                            <DndProvider backend={HTML5Backend}>
                              <RouterProvider router={router} />
                              <Toaster position="top-right" />
                              <ClaimsBridge />
                              <LinkPaymentHost />
                            </DndProvider>
                          </InvoiceProvider>
                        </ClientFieldsProvider>
                      </ProcessTemplateProvider>
                    </FieldRegistryProvider>
                  </AIProviderProvider>
                </HowItWorksProvider>
              </SidebarMenuProvider>
            </OrganizationProvider>
          </SidebarProvider>
        </AuthProvider>
        <AppearanceDrawer />
      </ThemeProvider>
    </ErrorBoundary>
  );
}