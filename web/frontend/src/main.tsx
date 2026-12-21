import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { AuthProvider } from "@/context/AuthContext";
import { PermissionProvider } from "@/context/PermissionContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { AppRoutes } from "@/routes";
import "./index.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
    },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ThemeProvider>
          <AuthProvider>
            <PermissionProvider>
              <AppRoutes />
              <Toaster
                position="top-right"
                offset={{ top: "76px", right: "24px" }}
                richColors
                closeButton
                duration={3000}
                visibleToasts={3}
                toastOptions={{
                  style: {
                    fontFamily: "inherit",
                    borderRadius: "10px",
                    fontSize: "13px",
                    boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.05)",
                    border: "1px solid rgba(226, 232, 240, 0.9)",
                  },
                  classNames: {
                    closeButton: "!left-auto !right-0 !translate-x-[35%] !-translate-y-[35%]",
                  },
                }}
              />
            </PermissionProvider>
          </AuthProvider>
        </ThemeProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>
);
