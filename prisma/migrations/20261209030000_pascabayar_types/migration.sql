-- Tambah tipe produk pascabayar untuk kategori biller Digiflazz.
-- Operasi aditif: hanya menambah nilai enum, data lama tidak berubah.
ALTER TYPE "ProductType" ADD VALUE IF NOT EXISTS 'PBB';
ALTER TYPE "ProductType" ADD VALUE IF NOT EXISTS 'GAS';
ALTER TYPE "ProductType" ADD VALUE IF NOT EXISTS 'MULTIFINANCE';
