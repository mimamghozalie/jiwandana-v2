import { Metadata } from 'next';
import LatberCatalogClient from './LatberCatalogClient';

export const metadata: Metadata = {
  title: 'Latber Trail Run & PO Jersey | Jiwandana',
  description:
    'Daftar seri Latihan Bersama (Latber) dan Pre-Order Jersey komunitas Jiwandana secara individu atau kolektif via Excel.',
};

export default function LatberCatalogPage() {
  return <LatberCatalogClient />;
}
