# TrailExplorer

## Etkileşimli Mekânsal Ses ve Çevrimdışı Rotalama Destekli Kültür Yolu

**Geliştirici:** Ülkü EKER

**Üniversite:** Akdeniz Üniversitesi

**Program:** Veri Analitiği ve Yönetimi Yüksek Lisans Programı

**Ders:** Yeni Nesil Web Teknolojileri

**Yıl:** 2026

---

## 1. Proje Hakkında

TrailExplorer, doğa ve kültür yürüyüşleri için geliştirilen web tabanlı bir rota planlama, navigasyon ve kültürel keşif uygulamasıdır.

Projenin amacı, internet bağlantısının bulunmadığı bölgelerde yürüyüşçülerin önceden indirilen haritaları kullanabilmesini, rota hesaplayabilmesini ve kültürel noktalara ilişkin mekânsal sesli anlatımları dinleyebilmesini sağlamaktır.

Pilot uygulama bölgesi Antalya'nın Kumluca ilçesindeki Korsan Koyu - Gelidonya Feneri güzergâhıdır.

## 2. Temel Özellikler

### Rota Yönetimi

- İnteraktif OpenStreetMap haritası
- Otomatik ve manuel rota planlama
- Alternatif güzergâhların karşılaştırılması
- Başlangıç, bitiş ve ara nokta seçimi
- Topluluk rotaları
- Favori rota yönetimi
- GPX dosyası içe ve dışa aktarma
- Rota detayları ve yükseklik grafikleri
- Rota bağlantısı paylaşımı

### GPS ve Navigasyon

- GPS konum takibi
- Yürüyüş kaydetme
- Duraklatma ve devam ettirme
- Mesafe, süre, hız ve tempo hesaplama
- Rota ilerleme yüzdesi
- Rotadan sapma tespiti
- Türkçe sesli navigasyon
- Dönüş noktalarının belirlenmesi

### Çevrimdışı Kullanım

- Service Worker ile uygulama önbelleği
- Cache API ile vektör harita depolama
- İndirilen rotaların kalıcı saklanması
- Çevrimdışı rota görüntüleme
- A* algoritmasıyla yerel rota hesaplama
- Dijkstra algoritmasıyla karşılaştırma
- Kültürel ses dosyalarının saklanması
- Gelidonya fotoğrafının çevrimdışı desteği

### Kültürel Keşif ve Mekânsal Ses

- Coğrafi kültürel ilgi noktaları
- GPS tabanlı yakınlık algılama
- Otomatik kültürel anlatım
- Web Audio API
- HRTF tabanlı üç boyutlu ses
- DeviceOrientation API
- Coğrafi yön açısı hesaplama
- Manuel ve sensör tabanlı ses yönü
- Navigasyon sesi öncelik mekanizması

## 3. Kullanılan Teknolojiler

| Katman | Teknoloji |
|---|---|
| Frontend | React, Vite |
| Backend | Node.js, Express |
| Veri tabanı | SQLite |
| Harita | Leaflet, React Leaflet |
| Harita verileri | OpenStreetMap, Overpass API |
| Çevrimiçi rotalama | OpenRouteService |
| Çevrimdışı rotalama | A*, Dijkstra |
| Coğrafi veri | GeoJSON |
| Yerel depolama | Cache API |
| Uygulama önbelleği | Service Worker |
| GPS | Geolocation API |
| Mekânsal ses | Web Audio API, HRTF |
| Cihaz yönü | DeviceOrientation API |
| Sesli navigasyon | Speech Synthesis API |
| Grafikler | Recharts |
| Dosya aktarımı | GPX, XML |
| Kod kalitesi | ESLint |
| Tasarım | CSS, Responsive Design |

## 4. Sistem Mimarisi

    TrailExplorer
    |
    +-- React Frontend
    |   +-- Harita ve rota planlama
    |   +-- GPS ve navigasyon
    |   +-- Kültür rehberi
    |
    +-- Node.js / Express Backend
    |   +-- Kullanıcı yönetimi
    |   +-- Rota yönetimi
    |   +-- Favoriler
    |   +-- OpenRouteService
    |   +-- SQLite
    |
    +-- Çevrimdışı Sistem
        +-- Service Worker
        +-- Cache Storage
        +-- GeoJSON haritaları
        +-- A* ve Dijkstra
        +-- HRTF ses motoru

## 5. Proje Klasör Yapısı

    TrailExplorer/
    +-- public/
    |   +-- images/
    |   +-- audio/
    |   +-- offline-maps/
    +-- src/
    |   +-- components/
    |   +-- hooks/
    |   +-- utils/
    |   +-- data/
    |   +-- App.jsx
    |   +-- App.css
    |   +-- main.jsx
    +-- server/
    |   +-- controllers/
    |   +-- database/
    |   +-- routes/
    |   +-- index.js
    +-- scripts/
    +-- package.json
    +-- vite.config.js
    +-- README.md

## 6. Kurulum ve Çalıştırma

Geliştirme ortamı: Node.js 26 ve npm.

Bağımlılıkların kurulması:

    npm install

Proje kök dizininde .env dosyası oluşturulur:

    ORS_API_KEY=YOUR_API_KEY

Gerçek API anahtarı paylaşılmamalıdır.

Backend:

    npx nodemon server/index.js

Adres: http://localhost:3001

Frontend:

    npm run dev

Adres: http://localhost:5173

Production derlemesi:

    npm run build

Production ön izleme:

    npm run preview -- --host localhost --port 5174 --strictPort

Adres: http://localhost:5174

Service Worker production ortamında etkinleştirilir.

5173 ve 5174 farklı origin değerlerine sahip olduğundan tarayıcı önbellekleri ayrı tutulur.

## 7. Çevrimdışı Kullanım

1. Production uygulamasını açın.
2. Gelidonya vektör haritasını indirin.
3. İlgili veri tabanı rotasını indirin.
4. Kültürel ses paketini indirin.
5. Service Worker kurulumunu doğrulayın.
6. İnternet bağlantısını kesin.
7. İndirilen rotayı açın veya çevrimdışı rota hesaplayın.

| Önbellek | İçerik |
|---|---|
| trailexplorer-shell-* | Uygulama ve pilot bölge fotoğrafı |
| trailexplorer-maps-v1 | Vektör haritaları |
| trailexplorer-trails-v1 | İndirilen rotalar |
| trailexplorer-audio-v1 | Kültürel WAV sesleri |

## 8. Çevrimdışı Rotalama Algoritması

OpenStreetMap yol verileri düğüm ve kenarlardan oluşan grafik yapısına dönüştürülür.

Başlangıç ve bitiş noktaları uygun yol segmentlerine eşleştirilir.

A* algoritmasının değerlendirme fonksiyonu:

    f(n) = g(n) + h(n)

- g(n): Başlangıçtan mevcut düğüme maliyet
- h(n): Hedefe tahmini coğrafi mesafe
- f(n): Tahmini toplam rota maliyeti

### Pilot Veri Seti

| Metrik | Değer |
|---|---:|
| Coğrafi nesne | 121 |
| Yol ve patika | 25 |
| Grafik düğümü | 669 |
| Yönlü grafik kenarı | 1352 |

### Algoritma Karşılaştırması

| Algoritma | Mesafe | Ziyaret Edilen Düğüm |
|---|---:|---:|
| Dijkstra | 4,173 km | 354 |
| A* | 4,173 km | 123 |

A* algoritması bu örnekte yaklaşık %65,25 daha az düğüm ziyaret etmiştir.

Bu sonuç tek bir pilot güzergâha aittir ve tüm rotalar için aynı performansı garanti etmez.

## 9. Mekânsal Ses Sistemi

GPS konumu ile kültürel nokta arasındaki coğrafi mesafe hesaplanır.

Belirlenen yakınlık alanına girildiğinde kültürel anlatım tetiklenir.

    relativeAngle = (bearing - heading + 360) % 360

Web Audio API PannerNode bileşeninde HRTF modeli kullanılır.

    x = sin(relativeAngleRadians)
    y = 0
    z = -cos(relativeAngleRadians)

Stereo kulaklık mekânsal ses etkisinin daha iyi algılanması için önerilir.

## 10. Pilot Kültürel Noktalar

- Korsan Koyu - Seyir Noktası
- Likya Yolu - Manzara Noktası
- Likya Yolu - Bilgilendirme Noktası
- Gelidonya Feneri

Dört kültürel noktaya ait Türkçe ses dosyaları yerel ses sentezleme ile oluşturulmuştur.

## 11. Test Sonuçları

| Kontrol | Sonuç |
|---|---|
| ESLint | 0 hata, 0 uyarı |
| Production Build | Başarılı |
| Çevrimdışı uygulama açılışı | Başarılı |
| Vektör harita yükleme | Başarılı |
| A* ve Dijkstra algoritmaları | Başarılı |
| Rota indirme ve saklama | Başarılı |
| Çevrimdışı rota çizimi | Başarılı |
| Rota takip arayüzü | Başarılı |
| HRTF ses oynatma | Başarılı |
| Otomatik kültürel anlatım | Simülasyonda başarılı |
| DeviceOrientation | Tarayıcı simülasyonunda başarılı |
| Ses öncelik algoritması | Birim testleri başarılı |
| Çevrimdışı fotoğraf | Başarılı |
| Responsive tasarım | 430 x 932 px tarayıcı testi başarılı |

## 12. Performans Optimizasyonu

| Metrik | Önce | Sonra |
|---|---:|---:|
| En büyük JS paketi | 979,75 KB | 423,39 KB |
| Toplam JS boyutu | 979,75 KB | 979,14 KB |
| JavaScript paket sayısı | 1 | 5 |
| Paket boyutu uyarısı | 1 | 0 |

Code Splitting ile en büyük JavaScript paketinin boyutu %56,79 azaltılmıştır.

Toplam JavaScript boyutu büyük ölçüde aynı kalmıştır. Gerçek açılış süresindeki değişim ayrıca ölçülmemiştir.

Kod kalitesi kontrolü:

    npm run lint -- --max-warnings 0

## 13. Mevcut Sınırlamalar

- Çevrimdışı harita desteği Gelidonya pilot bölgesiyle sınırlıdır.
- Uygulama akademik bir localhost prototipidir.
- Çevrimdışı rota indirme bölge sınırları içindeki veri tabanı rotalarını destekler.
- Çevrimdışı fotoğraf desteği pilot bölgeyle sınırlıdır.
- Yürüyüşlerin sunucuya kaydedilmesi bağlantı gerektirir.
- Gerçek arazi GPS testi tamamlanmamıştır.
- Fiziksel mobil cihaz pusula doğruluğu henüz doğrulanmamıştır.
- Cihaz yönü kullanıcının baş yönünü doğrudan ölçmez.
- Ses önceliğinin gerçek oynatma sırasında duraklatma ve devam etme testi kesin olarak belgelenmemiştir.
- Diğer mobil ekran boyutlarında kapsamlı test yapılmamıştır.
- Chrome grafik hızlandırma kaynaklı olası görüntüleme sorunu, hızlandırma kapatılarak giderilmiştir.
- Uygulama profesyonel arazi güvenlik sistemlerinin yerine kullanılmamalıdır.

## 14. Veri Kaynakları ve Lisanslar

- OpenStreetMap contributors
- Overpass API
- OpenRouteService

OpenStreetMap verileri ODbL lisansı kapsamındadır.

https://www.openstreetmap.org/copyright

Üçüncü taraf kütüphanelerin kendi lisans koşulları geçerlidir.

## 15. Akademik Amaç

Bu proje, yeni nesil web teknolojilerinin coğrafi bilgi sistemleri, graf algoritmaları, çevrimdışı veri yönetimi ve etkileşimli mekânsal ses alanlarında bütünleşik kullanımını göstermek amacıyla geliştirilmiştir.

---

**TrailExplorer | Ülkü EKER | 2026**