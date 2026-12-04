import React, { lazy, Suspense, useEffect, useLayoutEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import MainLayout from "./components/layout/MainLayout";
import { PageLoadingScreen } from "./components/layout/PageLoading";
import ErrorBoundary from "./components/layout/ErrorBoundary";
import Login from "./pages/Login";

// Helper to retry dynamic chunk import on new deployments or transient connection drops
function lazyWithRetry<T extends React.ComponentType<any>>(
    factory: () => Promise<{ default: T }>
) {
    return lazy(async () => {
        try {
            const module = await factory();
            if (typeof window !== "undefined") {
                sessionStorage.removeItem("tcc-chunk-reload-ts");
                sessionStorage.removeItem("tcc-chunk-reload-retry");
                sessionStorage.removeItem("tcc-chunk-reload-occurred");
            }
            return module;
        } catch (error: any) {
            const msg = String(error?.message || "").toLowerCase();
            const isChunkError =
                msg.includes("dynamically imported module") ||
                msg.includes("failed to fetch") ||
                msg.includes("importing a module script failed") ||
                error?.name === "ChunkLoadError";

            if (isChunkError && typeof window !== "undefined") {
                const lastReload = Number(sessionStorage.getItem("tcc-chunk-reload-ts") || "0");
                const now = Date.now();
                if (now - lastReload > 8000) {
                    sessionStorage.setItem("tcc-chunk-reload-ts", String(now));
                    window.location.reload();
                    return new Promise<{ default: T }>(() => {});
                }
            }
            throw error;
        }
    });
}

// Landing page (public, no auth required)
const Landing = lazyWithRetry(() => import("./pages/Landing"));

// Code-split / lazy-loaded authenticated dashboard pages
const Dashboard = lazyWithRetry(() => import("./pages/Dashboard"));
const StudentManagement = lazyWithRetry(() => import("./pages/StudentManagement"));
const ClinicVisits = lazyWithRetry(() => import("./pages/ClinicVisits"));
const Profile = lazyWithRetry(() => import("./pages/Profile"));
const Medicine = lazyWithRetry(() => import("./pages/Medicine"));
const Reports = lazyWithRetry(() => import("./pages/Reports"));
const Settings = lazyWithRetry(() => import("./pages/Settings"));
const Organization = lazyWithRetry(() => import("./pages/Organization"));

const APP_TITLE = "TCC Clinic Management System";

const ROUTE_TITLES: Record<string, string> = {
    "/": APP_TITLE,
    "/landing": APP_TITLE,
    "/login": `Login - ${APP_TITLE}`,
    "/dashboard": `Dashboard - ${APP_TITLE}`,
    "/students": `Patient Management - ${APP_TITLE}`,
    "/clinic-visits": `Clinic Visits - ${APP_TITLE}`,
    "/medicine": `Medicine Inventory - ${APP_TITLE}`,
    "/medicines": `Medicine Inventory - ${APP_TITLE}`,
    "/reports": `Reports - ${APP_TITLE}`,
    "/organization": `Organization - ${APP_TITLE}`,
    "/staff": `Organization - ${APP_TITLE}`,
    "/settings": `Settings - ${APP_TITLE}`,
    "/profile": `Profile - ${APP_TITLE}`,
    "/prescriptions": `Prescriptions - ${APP_TITLE}`,
    "/laboratory": `Laboratory - ${APP_TITLE}`,
    "/medical-records": `Medical Records - ${APP_TITLE}`,
};

function RouteTitleUpdater(): null {
    const { pathname } = useLocation();

    useEffect(() => {
        const normalized = pathname.replace(/\/+$/, "") || "/";
        document.title = ROUTE_TITLES[normalized] || APP_TITLE;
    }, [pathname]);

    return null;
}

function ProtectedRoute({ children }: { children: React.ReactNode }): React.JSX.Element {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) {
        return <Navigate to="/login" replace />;
    }
    return <>{children}</>;
}

function App(): React.JSX.Element {
    useLayoutEffect(() => {
        const isDark = localStorage.getItem("tcc-theme") === "dark";
        document.documentElement.classList.toggle("tcc-dark", isDark);
        document.documentElement.classList.toggle("dark", isDark);
        document.documentElement.classList.toggle(
            "tcc-compact-tables",
            localStorage.getItem("tcc-compact-tables") === "true"
        );
        document.documentElement.classList.toggle(
            "tcc-reduced-motion",
            localStorage.getItem("tcc-reduced-motion") === "true"
        );
    }, []);

    return (
        <ErrorBoundary>
            <BrowserRouter>
                <RouteTitleUpdater />
                <Suspense fallback={<PageLoadingScreen />}>
                    <Routes>
                        {/* Auth & Entry Routes */}
                        <Route path="/" element={<Landing />} />
                        <Route path="/landing" element={<Landing />} />
                        <Route path="/login" element={<Login />} />

                        {/* Main Application Layout Shell (Protected) */}
                        <Route
                            element={
                                <ProtectedRoute>
                                    <MainLayout />
                                </ProtectedRoute>
                            }
                        >
                            <Route path="/dashboard" element={<Dashboard />} />
                            <Route path="/students" element={<StudentManagement />} />
                            <Route path="/clinic-visits" element={<ClinicVisits />} />
                            <Route path="/medicine" element={<Medicine />} />
                            <Route path="/medicines" element={<Navigate to="/medicine" replace />} />
                            <Route path="/reports" element={<Reports />} />
                            <Route path="/settings" element={<Settings />} />
                            <Route path="/organization" element={<Organization />} />
                            <Route path="/staff" element={<Organization />} />
                            <Route path="/profile" element={<Profile />} />

                            {/* Secondary / Under Development Modules */}
                            <Route
                                path="/prescriptions"
                                element={<ComingSoon title="Prescriptions" />}
                            />
                            <Route
                                path="/laboratory"
                                element={<ComingSoon title="Laboratory" />}
                            />
                            <Route
                                path="/medical-records"
                                element={<ComingSoon title="Medical Records" />}
                            />
                        </Route>

                        {/* Fallback Catch-all Route */}
                        <Route path="*" element={<Navigate to="/dashboard" replace />} />
                    </Routes>
                </Suspense>
            </BrowserRouter>
        </ErrorBoundary>
    );
}

function ComingSoon({ title }: { title: string }): React.JSX.Element {
    return (
        <div className="tcc-module-page flex min-h-[70vh] items-center justify-center p-6">
            <div className="w-full max-w-md rounded-2xl border border-[#e8dfd4] bg-white p-8 text-center shadow-sm dark:border-[#382f25] dark:bg-[#251f19] sm:p-10">
                <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#f3ebdf] text-[#8a6f50] dark:bg-[#382f25] dark:text-[#d1b89d]">
                    <span className="text-2xl font-bold">TCC</span>
                </div>

                <h1 className="text-2xl font-bold tracking-tight text-[#3d3329] dark:text-[#f4ecdf]">
                    {title}
                </h1>

                <p className="mt-3 text-sm text-stone-500 dark:text-stone-400">
                    This module is currently under development.
                </p>

                <p className="mt-1 text-xs text-stone-400 dark:text-stone-500">
                    It will be connected to the TCC Clinic Management System.
                </p>
            </div>
        </div>
    );
}

export default App;
