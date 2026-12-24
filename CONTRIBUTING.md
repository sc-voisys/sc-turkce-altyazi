# Altyazı ekleme

1. Videonun adresindeki 11 karakterlik kimliği bul. Örnek: `youtube.com/watch?v=m_tukTfU-pk` için `m_tukTfU-pk`.
2. Altyazını `subtitles/<videoKimliği>.tr.srt` adıyla, UTF-8 olarak kaydet.
3. Pull request aç. `index.json` dosyasına dokunma, birleştirmeden sonra otomatik güncellenir.

Otomatik denetim dosya adını, kodlamayı ve zaman sırasını kontrol eder. Kendin denemek için Node.js 22 veya üzeriyle:

    npm run validate

## Çeviri ilkeleri
- Star Citizen terimlerini çevirme: Genesis, Starchitect, server meshing, POI, hauling, freight elevator gibi.
- Bir altyazı en fazla iki satır, satırlar yaklaşık 44 karakter olsun.
- Yalnızca kendi yaptığın veya paylaşma iznin olan çevirileri gönder.
- Makine çevirisi kullandıysan göndermeden önce videoyu izleyerek kontrol et.
