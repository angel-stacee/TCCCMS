import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
    // `public/` is the hosting document root.  Keep the source assets in
    // `static/` so a build never consumes a previous build as its input.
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
