import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
    // Keep source assets separate from the generated deployment directory so
    // Vite never consumes a previous build as its input.
    publicDir: "static",
    plugins: [
        react(),
        tailwindcss(),
    ],
    preview: {
        allowedHosts: true,
    },
    server: {
        host: "0.0.0.0",
        port: 5173,
        allowedHosts: true,
    },
    build: {
        // Repohive is configured to publish `dist` for this repository.
        outDir: "dist",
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
