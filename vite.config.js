import {defineConfig} from 'vite';
export default defineConfig({
  base:'./',publicDir:false,build:{
    outDir:'assets',emptyOutDir:true,target:'es2020',
    rolldownOptions:{input:'src/index.tsx',output:{entryFileNames:'atlas.js'}}
  }
});
