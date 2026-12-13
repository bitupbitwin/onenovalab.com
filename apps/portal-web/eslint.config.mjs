import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

const config = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    // public/tools-static 与 public/learn-modules 是原样托管的独立静态页
    // （含第三方库与第三方作品，如 Leaflet、多帕速算），不按本站规则检查
    ignores: [
      '.next/**',
      'node_modules/**',
      'next-env.d.ts',
      'public/sw.js',
      'public/tools-static/**',
      'public/learn-modules/**',
    ],
  },
];

export default config;
