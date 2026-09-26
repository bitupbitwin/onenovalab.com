import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

const config = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    // public/tools-static 是原样托管的独立静态页及其第三方库（如 Leaflet），不按本站规则检查
    ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts', 'public/tools-static/**'],
  },
];

export default config;
