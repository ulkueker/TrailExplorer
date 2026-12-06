import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({

  plugins: [react()],

  build: {

    rolldownOptions: {

      output: {

        codeSplitting: {

          groups: [

            {
              name: 'react-vendor',

              test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,

              priority: 30
            },

            {
              name: 'map-vendor',

              test: /[\\/]node_modules[\\/](leaflet|react-leaflet|@react-leaflet)[\\/]/,

              priority: 20
            },

            {
              name: 'chart-vendor',

              test: /[\\/]node_modules[\\/]recharts[\\/]/,

              priority: 10
            }

          ]

        }

      }

    }

  }

})