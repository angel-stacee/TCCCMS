import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
    base: "/",
    // The hosting control panel publishes the tracked `public/` directory.
    // Source-only files remain in `static/` so a build never consumes itself.
    publicDir: "static",
    plugins: [
        react(),
        tailwindcss(),
    ],
    preview: {
        host: "0.0.0.0",
        allowedHosts: true,
    },
    server: {
        host: "0.0.0.0",
        port: 5173,
        allowedHosts: true,
    },
    build: {
        outDir: "public",
        emptyOutDir: true,
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (id.includes("node_modules/recharts")) {
                        return "charts";
                    }
                    if (id.includes("node_modules/lucide-react")) {
                        return "icons";
                    }
                },
            },
        },
    },
});
