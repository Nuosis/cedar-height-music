import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { defineConfig, version as viteVersion } from 'vite'
import react from '@vitejs/plugin-react'
import { visualizer } from 'rollup-plugin-visualizer'

function getLockedPackageVersion(pkgName, fallback = '') {
  try {
    const lock = JSON.parse(
      readFileSync(new URL('./package-lock.json', import.meta.url), 'utf8'),
    )
    return lock?.packages?.[`node_modules/${pkgName}`]?.version || fallback
  } catch {
    return fallback
  }
}

function getBuildRevision() {
  const envSha = process.env.VERCEL_GIT_COMMIT_SHA?.trim()
  if (envSha) return envSha
  try {
    return execSync('git rev-parse HEAD', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return ''
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'inject-vite-generator-meta',
      transformIndexHtml() {
        const tags = [
          {
            tag: 'meta',
            attrs: {
              name: 'generator',
              content: `Vite ${getLockedPackageVersion('vite', viteVersion)}`,
            },
            injectTo: 'head',
          },
        ]
        const buildRevision = getBuildRevision()
        if (buildRevision) {
          tags.push({
            tag: 'meta',
            attrs: {
              name: 'build-revision',
              content: buildRevision,
            },
            injectTo: 'head',
          })
        }
        return tags
      },
      generateBundle() {
        const buildRevision = getBuildRevision()
        const lockedViteVersion = getLockedPackageVersion('vite', viteVersion)
        const reactRouterVersion = getLockedPackageVersion('react-router')
        this.emitFile({
          type: 'asset',
          fileName: 'version.json',
          source:
            JSON.stringify(
              {
                revision: buildRevision,
                commit: buildRevision,
                git_sha: buildRevision,
                sha: buildRevision,
                build_revision: buildRevision,
                vite: lockedViteVersion,
                react_router: reactRouterVersion,
              },
              null,
              2,
            ) + '\n',
        })
      },
    },
    // Bundle analyzer - only in analyze mode
    process.env.ANALYZE && visualizer({
      filename: 'dist/stats.html',
      open: true,
      gzipSize: true,
      brotliSize: true,
    })
  ].filter(Boolean),
  build: {
    target: ['es2015', 'safari11'], // Add Safari 11+ support
    sourcemap: false, // Disable sourcemaps in production for smaller bundles
    rollupOptions: {
      output: {
        // Optimize chunk splitting for better caching
        manualChunks: {
          // Vendor chunks for better caching
          'react-vendor': ['react', 'react-dom'],
          'query-vendor': ['@tanstack/react-query'],
          'ui-vendor': ['react-slick', 'slick-carousel'],
        },
        // Optimize asset naming for better caching
        chunkFileNames: 'assets/js/[name]-[hash].js',
        entryFileNames: 'assets/js/[name]-[hash].js',
        assetFileNames: 'assets/[ext]/[name]-[hash].[ext]',
      },
      // Remove unused code more aggressively
      treeshake: {
        preset: 'recommended',
        moduleSideEffects: false,
      },
    },
    // Optimize build performance
    minify: 'esbuild',
    cssMinify: true,
  },
  esbuild: {
    target: 'es2015', // Ensure compatibility with older browsers including Safari
    // Remove console.log in production
    drop: process.env.NODE_ENV === 'production' ? ['console', 'debugger'] : [],
  },
})
