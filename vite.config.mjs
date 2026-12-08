import { defineConfig } from 'vite';
import editor from '@animatorkit/editor/vite';
export default defineConfig({ plugins: [editor()], server: { host: '127.0.0.1' } });
