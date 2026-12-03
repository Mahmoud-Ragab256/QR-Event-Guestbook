import {defineConfig,loadEnv} from 'vite';import react from '@vitejs/plugin-react';
export default defineConfig(({mode})=>({plugins:[react()],define:{'import.meta.env.VITE_PUBLIC_URL':JSON.stringify(loadEnv(mode,process.cwd(),'').PUBLIC_URL||'')},server:{host:'127.0.0.1',port:5173,strictPort:true,fs:{allow:[process.cwd()]}},preview:{host:'127.0.0.1',strictPort:true}}));
